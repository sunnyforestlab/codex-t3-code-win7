import { randomUUID } from "node:crypto";
import { isObject } from "./request.mjs";

// 来自 OpenCodex src/lib/sse-decoder.ts。SSE 冒号后最多跳过一个空格。
function sseFieldValue(line, field) {
  if (!line.startsWith(field)) return null;
  const rest = line.slice(field.length);
  if (rest.length === 0) return "";
  if (!rest.startsWith(":")) return null;
  return rest.startsWith(": ") ? rest.slice(2) : rest.slice(1);
}

export async function* sseData(stream) {
  const decoder = new TextDecoder();
  let buffer = "";
  let lines = [];
  let size = 0;
  for await (const bytes of stream) {
    // UTF-8 字符、CRLF 和整条 SSE 记录都可能跨网络分片。
    buffer += decoder.decode(bytes, { stream: true });
    let end;
    while ((end = buffer.search(/[\r\n]/)) >= 0) {
      if (buffer[end] === "\r" && end === buffer.length - 1) break;
      const line = buffer.slice(0, end);
      buffer = buffer.slice(end + (buffer.slice(end, end + 2) === "\r\n" ? 2 : 1));
      if (line === "") {
        if (lines.length) yield lines.join("\n");
        lines = [];
        size = 0;
        continue;
      }
      const value = sseFieldValue(line, "data");
      if (value !== null) {
        size += value.length + 1;
        if (size > 4 * 1024 * 1024) throw new Error("Upstream SSE record is too large");
        lines.push(value);
      }
    }
    if (buffer.length > 4 * 1024 * 1024) throw new Error("Upstream SSE line is too large");
  }
  // SSE 必须以空行结束。只有末尾 CR 本身能构成已完成的空行。
  if (buffer === "\r" && lines.length) yield lines.join("\n");
}

const sseEvent = (name, data) => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
const nextId = (prefix) => `${prefix}_${randomUUID().replaceAll("-", "")}`;
const statusOf = (reason) => ({ length: "max_output_tokens", content_filter: "content_filter" })[reason];

export async function relayChat(stream, context, write) {
  const response = {
    id: nextId("resp"),
    object: "response",
    created_at: Math.floor(Date.now() / 1000),
    model: context.model,
    status: "in_progress",
    error: null,
    incomplete_details: null,
    output: [],
    usage: null,
  };
  let sequence = 0;
  let message;
  let part;
  let finishReason;
  let usage;
  const calls = new Map();
  const emit = (type, fields) => write(sseEvent(type, { type, sequence_number: sequence++, ...fields }));
  const terminal = (status, fields) => emit(`response.${status}`, { response: { ...response, status, ...fields } });
  await terminal("created", { status: "in_progress" });
  await terminal("in_progress");

  try {
    for await (const data of sseData(stream)) {
      if (data.trim() === "[DONE]") break;
      const chunk = JSON.parse(data);
      if (chunk.error) throw new Error(chunk.error.message || "Upstream stream error");
      if (chunk.usage) usage = chunk.usage;
      const choice = chunk.choices?.[0];
      if (!choice) {
        if (Array.isArray(chunk.choices) && !chunk.choices.length) continue;
        throw new Error("Invalid Chat Completions chunk");
      }
      const delta = choice.delta ?? {};
      if (!isObject(delta)) throw new Error("Invalid Chat delta");
      if (choice.finish_reason != null) {
        if (!["stop", "tool_calls", "length", "content_filter"].includes(choice.finish_reason)) {
          throw new Error(`Unsupported upstream finish_reason: ${choice.finish_reason}`);
        }
        if (finishReason && finishReason !== choice.finish_reason) throw new Error("Conflicting finish_reason");
        finishReason = choice.finish_reason;
      }
      if (typeof delta.content === "string" && delta.content) {
        if (!message) {
          message = { type: "message", id: nextId("msg"), role: "assistant", status: "in_progress", content: [] };
          response.output.push(message);
          await emit("response.output_item.added", { output_index: 0, item: message });
          part = { type: "output_text", text: "", annotations: [] };
          message.content.push(part);
          await emit("response.content_part.added", { output_index: 0, content_index: 0, item_id: message.id, part });
        }
        part.text += delta.content;
        await emit("response.output_text.delta", {
          output_index: 0, content_index: 0, item_id: message.id, delta: delta.content,
        });
      }
      // 按 OpenCodex Chat adapter 的做法按 index 缓存工具参数，确认终止后再交付可执行项。
      for (const fragment of delta.tool_calls ?? []) {
        const { index, id, function: fn } = fragment;
        if (!Number.isSafeInteger(index) || index < 0) throw new Error("Invalid tool call index");
        const call = calls.get(index) ?? { arguments: [] };
        if (id) {
          if (typeof id !== "string" || (call.id && call.id !== id)) throw new Error("Conflicting tool call ID");
          call.id = id;
        }
        if (fn?.name) {
          if (typeof fn.name !== "string" || (call.name && call.name !== fn.name)) throw new Error("Conflicting tool name");
          call.name = fn.name;
        }
        if (fn?.arguments != null) {
          if (typeof fn.arguments !== "string") throw new Error("Invalid tool arguments fragment");
          call.arguments.push(fn.arguments);
        }
        calls.set(index, call);
      }
    }
    // 单独的 [DONE] 或 TCP EOF 不能证明上游完成了本轮。
    if (!finishReason) throw new Error("Upstream stream ended before finish_reason");
    const incomplete = statusOf(finishReason);
    const toolItems = [];
    if (!incomplete) {
      if (finishReason === "tool_calls" && !calls.size) throw new Error("Upstream returned no tool calls");
      const ids = new Set(context.seenIds);
      for (const [, call] of [...calls].sort(([a], [b]) => a - b)) {
        const tool = context.registry.get(call.name);
        if (!call.id || ids.has(call.id) || !tool) throw new Error("Invalid or undeclared tool call");
        ids.add(call.id);
        const args = call.arguments.join("");
        const parsed = JSON.parse(args);
        if (!isObject(parsed)) throw new Error("Tool arguments must decode to an object");
        if (tool.custom && typeof parsed.input !== "string") throw new Error("Custom tool requires a text input");
        const item = {
          type: tool.custom ? "custom_tool_call" : "function_call",
          id: nextId(tool.custom ? "ctc" : "fc"),
          call_id: call.id,
          name: tool.name,
          ...(tool.namespace ? { namespace: tool.namespace } : {}),
          status: "completed",
          ...(tool.custom ? { input: parsed.input } : { arguments: args }),
        };
        toolItems.push({ item, fragments: tool.custom ? [parsed.input] : call.arguments });
      }
    }
    if (message) {
      const fields = { output_index: 0, content_index: 0, item_id: message.id };
      message.status = incomplete ? "incomplete" : "completed";
      await emit("response.output_text.done", { ...fields, text: part.text });
      await emit("response.content_part.done", { ...fields, part });
      await emit("response.output_item.done", { output_index: 0, item: message });
    }
    // OpenCodex 的 Responses bridge 把工具开始、参数分片及完成项依次发出。
    for (const { item, fragments } of toolItems) {
      const output_index = response.output.length;
      response.output.push(item);
      const custom = item.type === "custom_tool_call";
      const key = custom ? "input" : "arguments";
      const event = custom ? "response.custom_tool_call_input" : "response.function_call_arguments";
      await emit("response.output_item.added", { output_index, item: { ...item, status: "in_progress", [key]: "" } });
      for (const delta of fragments) await emit(`${event}.delta`, { output_index, item_id: item.id, delta });
      await emit(`${event}.done`, { output_index, item_id: item.id, [key]: item[key] });
      await emit("response.output_item.done", { output_index, item });
    }
    if (Number.isSafeInteger(usage?.prompt_tokens) && Number.isSafeInteger(usage.completion_tokens)) {
      response.usage = {
        input_tokens: usage.prompt_tokens,
        output_tokens: usage.completion_tokens,
        total_tokens: usage.total_tokens ?? usage.prompt_tokens + usage.completion_tokens,
        input_tokens_details: { cached_tokens: usage.prompt_tokens_details?.cached_tokens ?? 0 },
        output_tokens_details: { reasoning_tokens: usage.completion_tokens_details?.reasoning_tokens ?? 0 },
      };
    }
    if (incomplete) await terminal("incomplete", { incomplete_details: { reason: incomplete } });
    else await terminal("completed");
  } catch (error) {
    const message = context.redact ? context.redact(error.message) : error.message;
    await terminal("failed", { error: { code: "upstream_stream_error", message } });
  }
}
