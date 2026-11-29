import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { createServer, request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { isObject, toChatRequest } from "./request.mjs";
import { relayChat } from "./stream.mjs";

export function loadConfig(config) {
  if (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535) {
    throw new Error("port must be an integer from 1 to 65535");
  }
  if (typeof config.model !== "string" || !config.model.trim()) throw new Error("model must be non-empty");
  const upstream = new URL(config.upstream);
  if (upstream.protocol !== "http:" || upstream.hostname !== "127.0.0.1" ||
      upstream.username || upstream.password || upstream.search || upstream.hash ||
      upstream.pathname !== "/v1/chat/completions") {
    throw new Error("upstream must be a loopback HTTP URL ending in /v1/chat/completions");
  }
  if (Number(upstream.port || 80) === config.port) throw new Error("Upstream and proxy ports must differ");
  return { port: config.port, model: config.model, upstream };
}

class BodyTooLarge extends Error {}

async function readJson(stream, maxBytes) {
  let size = 0;
  const chunks = [];
  for await (const chunk of stream) {
    size += chunk.length;
    if (size > maxBytes) throw new BodyTooLarge("JSON payload is too large");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks, size).toString("utf8"));
}

function sendError(res, status, code, message) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify({ error: { code, message, type: status < 500 ? "invalid_request_error" : "server_error" } }));
}

function requestUpstream(upstream, body, signal, apiKey) {
  const payload = JSON.stringify(body);
  return new Promise((resolve, reject) => {
    // 不跟随重定向，凭据只会发送给资料中保存的上游地址。
    const transport = upstream.protocol === "https:" ? httpsRequest : httpRequest;
    const request = transport(upstream, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "content-length": Buffer.byteLength(payload),
        accept: "text/event-stream",
        ...(apiKey ? { authorization: `Bearer ${apiKey}` } : {}),
      },
      signal,
    }, resolve);
    request.once("error", reject);
    request.end(payload);
  });
}

export function createResponsesHandler(resolveRoute) {
  return async (req, res) => {
    const route = req.method === "POST" ? resolveRoute(req.url) : undefined;
    if (!route) {
      sendError(res, 404, "unknown_endpoint", "Only POST /v1/responses is supported");
      return;
    }
    // Codex 因用户停止而关闭下游连接时，立即取消上游请求及其响应体。
    const abort = new AbortController();
    res.once("close", () => abort.abort());
    const redact = (value) => route.apiKey ? value.split(route.apiKey).join("[redacted]") : value;
    const native = route.protocol === "responses";
    const upstreamName = native ? "Responses" : "Chat";
    try {
      let converted;
      let body;
      let model;
      try {
        body = await readJson(req.iterator({ destroyOnReturn: false }), 16 * 1024 * 1024);
        if (!isObject(body)) throw new Error("A Responses request object is required");
        model = route.model ?? body?.model;
        if (route.models && !route.models.includes(model)) {
          sendError(res, 400, "model_not_found", "The selected model is not configured for this provider");
          return;
        }
        if (native && body.stream !== undefined && body.stream !== true) {
          throw new Error("Only streaming Responses requests are supported");
        }
        let effort;
        if (route.configuredCodex) {
          const reasoning = route.modelReasoning && Object.hasOwn(route.modelReasoning, model)
            ? route.modelReasoning[model] : undefined;
          const selected = body.reasoning?.effort;
          if (reasoning) {
            if (selected === 't3-win7-ultra') effort = 'ultra';
            else if (selected !== 't3-win7-auto') effort = selected ?? reasoning.defaultEffort ?? undefined;
            if (effort !== undefined && !reasoning.efforts.includes(effort)) {
              throw new Error('The reasoning effort is not configured for the selected model');
            }
            if (native && effort !== undefined) body.reasoning = { ...body.reasoning, effort };
          }
          if (native && effort === undefined && isObject(body.reasoning) &&
              (reasoning || selected === 't3-win7-auto' || selected === 't3-win7-ultra')) {
            delete body.reasoning.effort;
            if (Object.keys(body.reasoning).length === 0) delete body.reasoning;
          }
        }
        if (!native) {
          converted = toChatRequest(body, model);
          if (effort !== undefined) converted.request.reasoning_effort = effort;
        }
      } catch (error) {
        if (!abort.signal.aborted) {
          if (error instanceof BodyTooLarge) res.setHeader("connection", "close");
          sendError(res, error instanceof BodyTooLarge ? 413 : 400, "invalid_request", error.message);
        }
        return;
      }
      // 某些兼容 Responses 的路由会因 Codex 的可选缓存提示拒绝请求。
      // 自定义 Codex 供应商仍转发会话历史、工具和其他请求字段。
      if (native) {
        if (body.stream === undefined) body.stream = true;
        if (route.omitPromptCacheKey) delete body.prompt_cache_key;
      }
      const response = await requestUpstream(route.upstream, converted?.request ?? body, abort.signal, route.apiKey);
      const status = response.statusCode;
      const requestId = response.headers["x-request-id"] ?? response.headers["x-oai-request-id"];
      if (typeof requestId === "string" && /^[\w.-]{1,128}$/.test(requestId)) {
        res.setHeader("x-request-id", redact(requestId));
      }
      if (status < 200 || status >= 300) {
        const payload = await readJson(response, 64 * 1024).catch(() => null);
        if (abort.signal.aborted) return;
        const code = typeof payload?.error?.code === "string" ? payload.error.code : "upstream_http_error";
        const message = typeof payload?.error?.message === "string"
          ? payload.error.message : `${upstreamName} upstream returned HTTP ${status}`;
        sendError(res, status >= 400 ? status : 502, redact(code), redact(message));
        return;
      }
      if (!response.headers["content-type"]?.toLowerCase().startsWith("text/event-stream")) {
        response.destroy();
        sendError(res, 502, "upstream_format_error", `${upstreamName} upstream must return text/event-stream`);
        return;
      }
      const headers = { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-cache" };
      // 保留上游原生流的字节及编码，避免重写工具事件、事件 ID 或 UTF-8 网络分片。
      if (native && response.headers["content-encoding"]) headers["content-encoding"] = response.headers["content-encoding"];
      res.writeHead(native ? status : 200, headers);
      res.flushHeaders();
      const write = async (frame) => {
        abort.signal.throwIfAborted();
        if (!res.write(frame)) await once(res, "drain", { signal: abort.signal });
      };
      if (native) {
        for await (const chunk of response) await write(chunk);
      } else {
        await relayChat(response, {
          model: body.model ?? model, registry: converted.registry, seenIds: converted.seenIds, redact,
        }, write);
      }
      res.end();
    } catch (error) {
      if (abort.signal.aborted) return;
      if (res.headersSent) res.destroy();
      else sendError(res, 502, "upstream_connection_error", redact(`Cannot reach ${upstreamName} upstream: ${error.cause?.code ?? error.message}`));
    } finally {
      abort.abort();
    }
  };
}

export function createProxy(config) {
  const route = loadConfig(config);
  return createServer(createResponsesHandler((path) => path === "/v1/responses" ? route : undefined));
}

async function main() {
  if (process.argv.length !== 3) throw new Error("Usage: node proxy.mjs <config.json>");
  const config = JSON.parse((await readFile(process.argv[2], "utf8")).replace(/^\uFEFF/, ""));
  const { port } = loadConfig(config);
  const server = createProxy(config);
  server.listen(port, "127.0.0.1");
  await once(server, "listening");
  console.log(`Responses proxy listening on http://127.0.0.1:${port}/v1/responses`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
