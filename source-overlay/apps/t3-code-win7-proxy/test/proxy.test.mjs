import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { after, before, test } from "node:test";
import { createProxy, loadConfig } from "../proxy.mjs";
import { sseData } from "../stream.mjs";
import { listen, makeMock } from "./mock.mjs";

const mock = makeMock();
let proxy;
let url;
let upstream;
const user = (content) => ({ type: "message", role: "user", content: [{ type: "input_text", text: content }] });
const post = (body, signal) => fetch(url + "/v1/responses", {
  method: "POST", body: JSON.stringify(body), signal,
});
async function events(body) {
  const response = await post(body);
  assert.equal(response.status, 200);
  const result = [];
  for await (const data of sseData(response.body)) result.push(JSON.parse(data));
  assert.deepEqual(result.map(({ sequence_number }) => sequence_number), result.map((_, i) => i));
  return result;
}
before(async () => {
  upstream = await listen(mock.server) + "/v1/chat/completions";
  proxy = createProxy({ upstream, port: 18765, model: "mock-chat" });
  url = await listen(proxy);
});
after(() => {
  for (const server of [proxy, mock.server]) {
    server.closeAllConnections();
    server.close();
  }
});

test("流式中文、网络分片和正常结束", async () => {
  const result = await events({ input: "你好" });
  assert.deepEqual(result.filter(({ type }) => type === "response.output_text.delta").map(({ delta }) => delta), ["中文", "流式"]);
  assert.equal(result.at(-1).type, "response.completed");
  assert.equal(result.at(-1).response.output[0].content[0].text, "中文流式");
});

test("工具参数分片、调用 ID 回传和完整历史续聊", async () => {
  const tools = [{ type: "function", name: "read", parameters: { type: "object" } }];
  const input = [user("PROXY_TOOL")];
  const result = await events({ input, tools });
  const call = result.at(-1).response.output[0];
  assert.equal(call.call_id, "call_fixture");
  assert.deepEqual(JSON.parse(call.arguments), { text: "BRIDGE_TOOL_RESULT" });
  assert.equal(result.filter(({ type }) => type === "response.function_call_arguments.delta").length, 2);
  input.push(call, { type: "function_call_output", call_id: call.call_id, output: "BRIDGE_TOOL_RESULT" });
  const toolResult = await events({ input, tools });
  input.push(toolResult.at(-1).response.output[0], user("PROXY_NEXT"));
  const next = await events({ input, tools });
  assert.equal(next.at(-1).response.output[0].content[0].text, "历史确认，续聊完成");
});

test("交错的并行工具参数、命名空间和自由格式工具", async () => {
  const tools = [
    { type: "namespace", name: "ns", tools: [{ type: "function", name: "read" }] },
    { type: "custom", name: "patch" },
  ];
  const result = await events({ input: "PROXY_PARALLEL", tools });
  const [first, second] = result.at(-1).response.output;
  assert.deepEqual([first.namespace, first.name, JSON.parse(first.arguments).text], ["ns", "read", "第一项"]);
  assert.deepEqual([second.type, second.name, second.input], ["custom_tool_call", "patch", "第二项"]);
});

test("Codex HTTP 历史内的 additional_tools 会合并到工具表", async () => {
  const tool = { type: "function", name: "read" };
  const result = await events({ input: [user("PROXY_TOOL"), { type: "additional_tools", tools: [tool] }], tools: [tool] });
  assert.deepEqual(mock.evidence.at(-1).toolNames, ["read"]);
  assert.equal(result.at(-1).response.output[0].name, "read");
});

for (const mode of ["TRUNCATED", "RESET", "SSE_ERROR"]) {
  test(`异常流 ${mode} 发出失败事件`, async () => {
    const result = await events({ input: `PROXY_${mode}`, tools: [{ type: "function", name: "read" }] });
    assert.equal(result.at(-1).type, "response.failed");
    assert.equal(result.some(({ type }) => type === "response.completed"), false);
    assert.equal(result.some(({ item }) => item?.type === "function_call"), false);
  });
}

test("长度截断发出 incomplete", async () => {
  const result = await events({ input: "PROXY_INCOMPLETE" });
  assert.equal(result.at(-1).type, "response.incomplete");
  assert.equal(result.at(-1).response.incomplete_details.reason, "max_output_tokens");
});

test("保留上游 HTTP 错误", async () => {
  const res = await post({ input: "PROXY_HTTP_ERROR" });
  assert.equal(res.status, 429);
  assert.equal((await res.json()).error.code, "rate_limit_exceeded");
});

test("下游停止后取消上游", async () => {
  const abort = new AbortController();
  const res = await post({ input: "PROXY_CANCEL" }, abort.signal);
  for await (const data of sseData(res.body)) {
    if (JSON.parse(data).type === "response.output_text.delta") {
      break;
    }
  }
  abort.abort();
  for (let i = 0; i < 50 && !mock.evidence.at(-1).cancelled; i++) await delay(20);
  assert.equal(mock.evidence.at(-1).cancelled, true);
});

test("拒绝非本地上游、增量历史和孤立工具结果", async () => {
  assert.throws(() => loadConfig({ port: 18765, upstream: upstream.replace("127.0.0.1", "example.test"), model: "mock-chat" }));
  const incremental = await post({ input: "hello", previous_response_id: "resp_a" });
  assert.equal(incremental.status, 400);
  assert.match((await incremental.json()).error.message, /full input history/);
  const orphan = await post({ input: [{ type: "function_call_output", call_id: "oops", output: "oops" }] });
  assert.equal(orphan.status, 400);
});
