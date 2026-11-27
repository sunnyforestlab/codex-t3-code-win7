import { createHash } from "node:crypto";

export const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

function textContent(content) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) throw new Error("Expected text content");
  return content.map((part) => {
    if (!["input_text", "output_text", "text"].includes(part?.type) || typeof part.text !== "string") {
      throw new Error("Only text content is supported");
    }
    return part.text;
  }).join("\n");
}

function toolAlias(name, namespace) {
  if (typeof name !== "string" || !name) throw new Error("Tool name is required");
  const qualified = namespace ? `${namespace}__${name}` : name;
  if (/^[A-Za-z0-9_-]{1,64}$/.test(qualified)) return qualified;
  const prefix = qualified.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 47);
  const suffix = createHash("sha256").update(qualified).digest("hex").slice(0, 16);
  return `${prefix}_${suffix}`;
}

function registerTools(declarations, registry, wireTools, namespace) {
  for (const tool of declarations) {
    if (tool?.type === "namespace") {
      if (typeof tool.name !== "string" || !tool.name || !Array.isArray(tool.tools)) {
        throw new Error("Invalid tool namespace");
      }
      registerTools(tool.tools, registry, wireTools, tool.name);
      continue;
    }
    // Chat 上游仅接收 Codex 本地可执行的工具，内置联网工具不会下发。
    if (!["function", "custom"].includes(tool?.type)) continue;
    const alias = toolAlias(tool.name, namespace);
    const custom = tool.type === "custom";
    const prior = registry.get(alias);
    if (prior) {
      if (prior.name === tool.name && prior.namespace === namespace && prior.custom === custom) continue;
      throw new Error(`Duplicate Chat tool name: ${alias}`);
    }
    registry.set(alias, { name: tool.name, namespace, custom });
    wireTools.push({
      type: "function",
      function: {
        name: alias,
        description: tool.description,
        // 沿用 OpenCodex 的自由格式工具包装，供 Codex 的 apply_patch 等工具使用。
        parameters: custom
          ? { type: "object", properties: { input: { type: "string" } }, required: ["input"], additionalProperties: false }
          : tool.parameters ?? { type: "object", properties: {} },
      },
    });
  }
}

export function toChatRequest(body, model) {
  if (!isObject(body) || (body.input === undefined && body.instructions === undefined)) {
    throw new Error("A Responses request with input or instructions is required");
  }
  if (body.stream === false) throw new Error("Only streaming Responses requests are supported");
  if (body.previous_response_id != null) throw new Error("Send the full input history using HTTP SSE");

  const input = typeof body.input === "string"
    ? [{ type: "message", role: "user", content: body.input }]
    : body.input ?? [];
  if (!Array.isArray(input) || (body.tools !== undefined && !Array.isArray(body.tools))) {
    throw new Error("Invalid input or tools");
  }
  const messages = [];
  const tools = [];
  const registry = new Map();
  registerTools(body.tools ?? [], registry, tools);
  if (typeof body.instructions === "string" && body.instructions) {
    messages.push({ role: "system", content: body.instructions });
  }
  const pending = new Set();
  const seenIds = new Set();

  for (const item of input) {
    if (!isObject(item)) throw new Error("Invalid input item");
    const previous = messages.at(-1);
    // HTTP 下 Codex 在每次请求重放完整历史。连续的调用必须归并到同一条 assistant 消息。
    switch (item.type ?? "message") {
      case "message": {
        if (pending.size) throw new Error("Tool results are missing before the next message");
        const role = item.role === "developer" ? "system" : item.role;
        if (!["system", "user", "assistant"].includes(role)) throw new Error("Unsupported message role");
        const content = textContent(item.content);
        if (role === "system" && previous?.role === "system") previous.content += `\n\n${content}`;
        else messages.push({ role, content });
        break;
      }
      case "function_call":
      case "custom_tool_call": {
        if (typeof item.call_id !== "string" || !item.call_id || seenIds.has(item.call_id)) {
          throw new Error("Missing or duplicate history call_id");
        }
        const args = item.type === "custom_tool_call" ? JSON.stringify({ input: item.input }) : item.arguments;
        if (typeof args !== "string") throw new Error("Tool arguments must be a string");
        const assistant = previous?.role === "assistant" ? previous : { role: "assistant", content: null };
        if (pending.size && assistant !== previous) throw new Error("Tool results interrupted a group of calls");
        if (assistant !== previous) messages.push(assistant);
        (assistant.tool_calls ??= []).push({
          id: item.call_id,
          type: "function",
          function: { name: toolAlias(item.name, item.namespace), arguments: args },
        });
        pending.add(item.call_id);
        seenIds.add(item.call_id);
        break;
      }
      case "function_call_output":
      case "custom_tool_call_output":
        if (!pending.delete(item.call_id)) throw new Error(`Tool result has no matching call_id: ${item.call_id}`);
        messages.push({ role: "tool", tool_call_id: item.call_id, content: textContent(item.output) });
        break;
      case "reasoning":
      case "configuration_update":
        break;
      case "additional_tools":
        // 实测 Codex HTTP 请求也会把工具声明放进历史；沿用 OpenCodex 的合并方式。
        if (!Array.isArray(item.tools)) throw new Error("Invalid additional_tools");
        registerTools(item.tools, registry, tools);
        break;
      default:
        throw new Error(`Unsupported Responses input item: ${item.type}`);
    }
  }
  if (pending.size) throw new Error("Missing results for tool calls");

  const request = { model, messages, stream: true };
  if (tools.length) {
    request.tools = tools;
    if (typeof body.parallel_tool_calls === "boolean") request.parallel_tool_calls = body.parallel_tool_calls;
    if (["auto", "none", "required"].includes(body.tool_choice)) request.tool_choice = body.tool_choice;
    if (["function", "custom"].includes(body.tool_choice?.type)) {
      const name = toolAlias(body.tool_choice.name, body.tool_choice.namespace);
      if (!registry.has(name)) throw new Error("tool_choice refers to an undeclared tool");
      request.tool_choice = { type: "function", function: { name } };
    }
  }
  if (Number.isSafeInteger(body.max_output_tokens) && body.max_output_tokens > 0) {
    request.max_tokens = body.max_output_tokens;
  }
  return { request, registry, seenIds };
}
