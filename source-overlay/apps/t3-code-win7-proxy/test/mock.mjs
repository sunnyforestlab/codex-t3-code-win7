import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { setTimeout as delay } from "node:timers/promises";

export async function listen(server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return `http://127.0.0.1:${server.address().port}`;
}

export function makeMock() {
  const evidence = [];
  const server = createServer(async (req, res) => {
    try {
      assert.equal(req.url, "/v1/chat/completions");
      const chunks = [];
      for await (const bytes of req) chunks.push(bytes);
      const body = JSON.parse(Buffer.concat(chunks));
      assert.equal(body.model, "mock-chat");
      assert.equal(body.stream, true);
      const users = body.messages.filter(({ role }) => role === "user");
      const input = users.at(-1)?.content ?? "";
      const history = body.messages.find(({ role }) => role === "tool");
      const record = {
        input: input.match(/PROXY_(?:TOOL|NEXT|TRUNCATED|RESET|HTTP_ERROR|SSE_ERROR|CANCEL|INCOMPLETE|PARALLEL)/)?.[0],
        roles: body.messages.map(({ role }) => role),
        toolNames: body.tools?.map(({ function: fn }) => fn.name),
        toolResult: history ? { id: history.tool_call_id, text: history.content.slice(-200) } : undefined,
      };
      evidence.push(record);
      if (input.includes("PROXY_HTTP_ERROR")) {
        res.writeHead(429, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: { code: "rate_limit_exceeded", message: "mock limit" } }));
        return;
      }
      res.writeHead(200, { "content-type": "text/event-stream" });
      res.flushHeaders();
      const data = (payload) => `data:${JSON.stringify(payload)}\r\n\r\n`;
      const frame = (delta, finish_reason = null) => res.write(data({ choices: [{ delta, finish_reason }] }));
      const finish = (reason) => {
        frame({}, reason);
        res.end("data: [DONE]\r\n\r\n");
      };
      if (input.includes("PROXY_SSE_ERROR")) {
        res.end(data({ error: { message: "mock SSE error" } }));
        return;
      }
      if (input.includes("PROXY_CANCEL")) {
        frame({ content: "等待取消" });
        res.on("close", () => { record.cancelled = !res.writableEnded; });
        return;
      }
      if (/PROXY_(TRUNCATED|RESET|INCOMPLETE)/.test(input)) {
        frame({ content: "部分输出" });
        if (input.includes("TRUNCATED")) {
          frame({ tool_calls: [{ index: 0, id: "call_partial", function: { name: "read", arguments: '{"text":' } }] });
        }
        if (input.includes("INCOMPLETE")) finish("length");
        else if (input.includes("RESET")) {
          await delay(30);
          res.destroy();
        } else res.end();
        return;
      }
      if (input.includes("PROXY_NEXT")) {
        assert.ok(users.some(({ content }) => content.includes("PROXY_TOOL")));
        assert.ok(history?.content.includes("BRIDGE_TOOL_RESULT"));
        assert.ok(body.messages.some(({ content }) => content === "工具结果已收到"));
        frame({ content: "历史确认" });
        await delay(1200);
        frame({ content: "，续聊完成" });
        finish("stop");
        return;
      }
      if (history) {
        const assistant = body.messages[body.messages.indexOf(history) - 1];
        assert.equal(assistant.role, "assistant");
        assert.equal(assistant.tool_calls[0].id, history.tool_call_id);
        assert.ok(history.content.includes("BRIDGE_TOOL_RESULT"));
        frame({ content: "工具结果" });
        await delay(150);
        frame({ content: "已收到" });
        finish("stop");
        return;
      }
      if (input.includes("PROXY_PARALLEL")) {
        frame({ tool_calls: [{ index: 1, id: "call_two", function: { name: "patch", arguments: '{"input":"第' } }] });
        frame({ tool_calls: [{ index: 0, id: "call_one", function: { name: "ns__read", arguments: '{"text":"第' } }] });
        frame({ tool_calls: [{ index: 1, function: { arguments: '二项"}' } }, { index: 0, function: { arguments: '一项"}' } }] });
        finish("tool_calls");
        return;
      }
      if (input.includes("PROXY_TOOL")) {
        const tools = body.tools ?? [];
        const name = ["functions__exec", "exec_command", "shell_command", "shell", "read"].find((candidate) =>
          tools.some(({ function: fn }) => fn.name === candidate));
        assert.ok(name, `Missing command or fixture tool: ${record.toolNames}`);
        const args = name === "functions__exec"
          ? { input: 'text("BRIDGE_TOOL_RESULT");' }
          : name === "read" ? { text: "BRIDGE_TOOL_RESULT" }
          : name === "shell" ? { command: ["cmd.exe", "/d", "/c", "echo BRIDGE_TOOL_RESULT"] }
          : name === "shell_command" ? { command: "cmd.exe /d /c echo BRIDGE_TOOL_RESULT" }
          : { cmd: "cmd.exe /d /c echo BRIDGE_TOOL_RESULT" };
        const json = JSON.stringify(args);
        frame({ tool_calls: [{ index: 0, id: "call_fixture", type: "function", function: { name, arguments: json.slice(0, 13) } }] });
        frame({ tool_calls: [{ index: 0, function: { arguments: json.slice(13) } }] });
        finish("tool_calls");
        return;
      }
      const bytes = Buffer.from(data({ choices: [{ delta: { content: "中文" }, finish_reason: null }] }));
      const split = bytes.indexOf(Buffer.from("中")) + 1;
      res.write(bytes.subarray(0, split));
      await delay(20);
      res.write(bytes.subarray(split));
      frame({ content: "流式" });
      finish("stop");
    } catch (error) {
      evidence.push({ error: error.message });
      if (res.headersSent) res.destroy(error);
      else {
        res.writeHead(500, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: { message: error.message } }));
      }
    }
  });
  return { server, evidence };
}
