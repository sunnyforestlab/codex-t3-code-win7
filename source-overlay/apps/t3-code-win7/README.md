# T3 Code Win7

在固定 T3 Code v0.1.10 上组装 Windows 7 SP1 x64 桌面应用及安装包。应用内的 Codex 0.171.0 来自同一源码工作树。

- `Prepare.ps1` 验证输入、提取 T3，并接入 Win7 运行时、后端、工作区搜索和资源监视器。
- `Build-Installer.ps1` 将便携 ZIP 编译为 NSIS 安装包。
- `Stage-R05.ps1` 从锁定 r04 基线和两个 r05 替换件重放最终组装，并比对 ZIP 及安装器文件。
- 解压后用 `Launch.cmd` 启动。应用数据默认位于 `%LOCALAPPDATA%\T3 Code Win7`。

## 模型配置

从 `Launch.cmd` 启动，打开 **设置 → 提供方 → 模型配置**（英文界面为 **Settings → Providers → Model configuration**）。根据运行环境选择目标代理。

| 目标 | 配置方式 |
| --- | --- |
| 本机 Codex | 选择 Responses 或 Chat Completions，填写对应的完整接口地址。 |
| 本机 DeepSeek Harness | 先单独安装 Win7 版 DeepSeek Harness，使用默认安装目录。选择 Responses 或 Chat Completions，填写对应的完整接口地址。 |
| 已连接的远端 T3 环境中的 Claude Code | 先在该环境安装 Claude Code。填写该环境中的 Claude Code 程序路径及 Anthropic Messages 上游地址。 |

保存供应商、模型 ID 和可选 API 密钥后，在聊天模型选择器中选用。上游需要提供流式响应。接口地址使用 HTTPS，回环地址可使用 HTTP。Codex 与 DeepSeek Harness 的本地转发由桌面进程启动，密钥通过 Electron 的系统凭据加密接口保存。[独立协议代理的运行方式和转换范围](../t3-code-win7-proxy/README.md)
