# T3 Code Win 7 本地模型协议代理

T3 Code 通过现有的 `codex app-server` 发出 Responses 请求。本代理在 `127.0.0.1` 接收 `POST /v1/responses`，发给本机模型服务的 `POST /v1/chat/completions`，再将 Chat SSE 转回 Codex 使用的 Responses SSE。使用现有 Win 7 Node 24，运行时无需安装 npm 包。

## 独立启动

1. 把这个目录复制到 Win 7。启动本地 Chat Completions 服务，确认其支持 SSE 和工具调用。
2. 把 `config.example.json` 复制为 `config.json`。填写代理端口、模型服务的回环 HTTP 地址和上游模型 ID。
3. 在此目录打开 CMD，用现有 Win 7 Node 启动。

```bat
"C:\path\to\win7-node\node.exe" proxy.mjs config.json
```

4. 在另一个 CMD 中选择试验用的本地与漫游目录。现有 T3 Win 7 的 `Launch.cmd` 会从 `LOCALAPPDATA` 派生独立的 `CODEX_HOME`。把示例配置复制到该目录并核对 `base_url` 的端口。保持 `supports_websockets = false`，让 Codex 每轮通过 HTTP SSE 发送完整历史。

```bat
set "PROXY_PROJECT=C:\path\to\t3-code-win7-proxy"
set "LOCALAPPDATA=%USERPROFILE%\t3-proxy-test\local"
set "APPDATA=%USERPROFILE%\t3-proxy-test\roaming"
set "CODEX_APP_SERVER_DISABLE_MANAGED_CONFIG=1"
set "T3CODE_TELEMETRY_ENABLED=false"
mkdir "%LOCALAPPDATA%\T3 Code Win7\codex"
mkdir "%LOCALAPPDATA%\T3 Code Win7\t3\userdata"
mkdir "%APPDATA%"
type nul > "%LOCALAPPDATA%\T3 Code Win7\t3\userdata\cli-command-first-launch"
copy "%PROXY_PROJECT%\codex.example.toml" "%LOCALAPPDATA%\T3 Code Win7\codex\config.toml"
notepad "%LOCALAPPDATA%\T3 Code Win7\codex\config.toml"
call "C:\path\to\T3 Code Win7\Launch.cmd"
```

代理以 `config.json` 的 `model` 为实际推理模型。T3 的模型选择器可能仍显示 Codex 模型目录中的名字。用 Ctrl+C 停止独立代理。

## 转换范围和源码来源

- 文本输入、流式文本、函数工具和自由格式工具。工具参数按上游索引拼接，校验调用 ID、工具名和完整 JSON 后才生成完成的工具项。Codex 回传的工具结果通过同一个 `call_id` 进入 Chat 历史。
- 本仓库 Win 7 Codex 的实际 HTTP 请求会携带完整 `input`，并可能在历史中放置 `additional_tools`。代理逐次重建 Chat 历史，不存会话。请求中包含 `previous_response_id` 时返回错误。
- 无结束信号的上游 EOF 或中断发出 `response.failed`。显式长度截断发出 `response.incomplete`。T3 停止导致 Codex 关闭下游时，代理取消上游请求。
- 首版范围为文本与本地工具的 HTTP 流式接口。图片、推理内容回放、远程上下文压缩、服务端托管工具和需要 API 密钥的上游未接入。

OpenCodex 源码固定为 `lidge-jun/opencodex@f3a47c67597ee4dfde47405fde21cbbe008ed91d`，MIT 许可证见 [LICENSE.OpenCodex](LICENSE.OpenCodex)。

| OpenCodex 源文件 | 本项目中的抽取与适配 |
| --- | --- |
| `src/responses/parser.ts`、`src/adapters/openai-chat/messages.ts`、`src/adapters/openai-chat/tool-schema.ts` | `request.mjs` 保留消息与工具历史的映射、`additional_tools` 合并及自由格式工具包装，直接生成 Chat 请求。 |
| `src/adapters/openai-chat.ts`、`src/lib/sse-decoder.ts` | `stream.mjs` 复用 SSE 字段解析并适配 UTF-8 分片，沿用工具分片缓冲及结束信号校验。 |
| `src/bridge/sse.ts` | `stream.mjs` 保留文本与工具项的事件顺序，以 Node HTTP 回包，按下游消费速度写入。 |

运行入口用 Node 的 `http` 和取消信号承接转发。OpenCodex 的模型路由、账户管理和持久化在这条链路之外。抽取的转换逻辑已用 Win 7 Node 执行，无需切换至 CC Switch 的 Rust 转换层。

## 复测

```bat
"C:\path\to\win7-node\node.exe" --test test\proxy.test.mjs
```

如需用 T3 界面复测模拟链路，先运行 `node test\serve-mock.mjs chat-evidence.json`，然后将代理的上游端口设为 `18766`、上游模型设为 `mock-chat`。在新会话依次输入包含 `PROXY_TOOL` 和 `PROXY_NEXT` 的两条消息。第二轮应看到「历史确认，续聊完成」。

真实模型验证使用社区移植版 `cloudwithax/llama-cpp-win7` 的 `b10333` AVX2 发布包。包内 `llama-server.exe` 报告 `10335 (74ce15741)`。模型为 `ggml-org/Qwen3-1.7B-GGUF` 的 `Qwen3-1.7B-Q4_K_M.gguf`，SHA-256 为 `d2387ca2dbfee2ffabce7120d3770dadca0b293052bc2f0e138fdc940d9bc7b5`。

```bat
llama-server.exe --host 127.0.0.1 --port 18767 --model "C:\models\Qwen3-1.7B-Q4_K_M.gguf" --alias qwen-local --ctx-size 16384 --threads 2 --parallel 1 --jinja --reasoning off
```

将代理的上游 URL 设为 `http://127.0.0.1:18767/v1/chat/completions`，模型设为 `qwen-local`。Codex 初始化会发送工具定义和客户端提示词。测试机上的一个默认请求达到了 14,662 tokens，超过 12,288 tokens 的服务上下文。CPU 首次处理长提示也可能耗时数分钟，可以在隔离的 Codex provider 中按本机情况调整 `stream_idle_timeout_ms`。

## 实际验证结果

2026 年 11 月 21 日，Windows 7 SP1 x64（6.1.7601）、T3 Code v0.1.10、本仓库 Win 7 Codex 0.171 和 Win 7 Node v24.21.0。

| 路径 | 结果 |
| --- | --- |
| 真实代理 + 模拟 Chat 上游 | 开发机和 Win 7 各 11 项通过，覆盖拆分的 UTF-8 文本、交错工具参数、历史回放、取消、HTTP 错误和异常断流。未完成的工具参数不会产生工具执行项。 |
| Win 7 T3 界面 → Codex → 代理 → 模拟模型 | 通过。Codex 执行无副作用的本地输出工具，模拟上游收到 `call_fixture` 和实际输出 `BRIDGE_TOOL_RESULT`。下一轮发送同一工具历史，界面先显示「历史确认」，随后显示「历史确认，续聊完成」。 |
| 断网 Win 7 Responses 客户端 → 代理 → llama.cpp + Qwen | 通过。移除虚拟机 IPv4 默认路由并确认无 IPv6 默认路由，外网连接探测返回 `ENETUNREACH`。三个回环请求依次验证真实模型的工具参数分片、按模型生成的调用 ID 回传工具结果，以及下一轮从历史中复述结果。 |
| 断网 Win 7 T3 界面 → Codex → 代理 → llama.cpp + Qwen | 待完成。默认提示超出初始模型上下文。将上下文增至 16,384、在隔离配置中缩短模型基础提示、将 Codex SSE 空闲超时提高到 600 秒后，4 GiB 双核虚拟机的预填充仍未在该请求超时前完成。重试进入队列后手动停止。 |

验收证据在仓库的 `build/t3-code-win7-proxy/`。关键文件为 `node-tests-win7.log`、`mock-final-chat.json`、`win7-final-mock-stream.json`、`direct-real-bridge-offline.log`、`offline-probe.log` 和 `llama-v2.log`。
