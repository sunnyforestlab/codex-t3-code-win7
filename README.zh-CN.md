# 在 Windows 7 上使用 T3 Code 和 Codex CLI

[English](README.md) · [简体中文](README.zh-CN.md) · [Español](README.es.md) · [Português (Brasil)](README.pt-BR.md) · [日本語](README.ja.md)

[下载 Windows 7 SP1 x64 版 v0.1.0-rc.2](https://github.com/sunnyforestlab/codex-t3-code-win7/releases/tag/v0.1.0-rc.2)

本项目将 **T3 Code 0.1.10 桌面端和 Codex CLI 0.171.0 后端**一同移植到 **Windows 7 SP1 x64**。你可以在 T3 的「模型配置」面板添加自己的模型供应商，选择模型，再让 Codex 在沙箱里运行命令、修改项目文件。桌面端内置的本机代理支持两种流式接口：直接转发 Responses，或将请求转换为 Chat Completions，再把回复和工具调用转回 Codex 使用的格式。

**据我们所知，这是目前有记录的、最早在 Windows 7 SP1 x64 上实测通过 Codex 传统提权沙箱（`elevated`）的移植。** 全部 8 项专项验收均在虚拟机中通过。Codex 使用专用受限账户成功写入工作区，向工作区外测试目录的写入被阻止。验收还覆盖中文交互终端、网络策略、取消与超时后的子进程清理，以及沙箱的安装、卸载和重装。历史 r05 候选的沙箱运行文件与已验证版本一致，因此沿用这 8 项结果。

## 本项目的主要改动

- **按运行环境配置模型。** 在 T3 的 **设置 → 提供方 → 模型配置** 中填写上游地址、模型 ID 和可选 API 密钥。随包 Codex 和另行安装的 DeepSeek Harness 可配置本机代理，使用 Responses 直通或 Chat Completions 转换。对于已连接且运行 Claude Code 的远端 T3 环境，可在同一面板配置兼容 Anthropic Messages 的上游。[模型配置说明](source-overlay/apps/t3-code-win7/README.md#模型配置)
- **文本会话交接。** 用 `T3.cmd thread export` 将已结束的文本会话导出为 JSON，再用 `T3.cmd thread import` 在另一台机器或目标项目中导入并续聊。交接保留会话标题、消息和顺序。
- **Win7 桌面、服务和工具兼容。** 适配 Electron 的资源加载、集成终端的 WinPTY 和 PowerShell 路径、Git 工作树切换、工作区文件搜索，以及浏览器和 HTML 预览所需的运行时。修复桌面诊断页的资源采样。
- **Codex 后端与安装。** 适配独立 CLI、经典控制台 TUI 和后台控制通道。为 Win7 接入 Codex 沙箱服务，提供 NSIS 安装版和便携版的构建入口。

## 安装与首次使用

**T3 Code 和 Codex CLI 一次安装。** 本项目为 Windows 7 SP1 x64 制作了一体化安装程序（EXE），内含移植后的 T3 桌面与服务端、Codex CLI、沙箱服务，以及适配 Win7 的 Electron、PowerShell 和搜索工具。安装包的公开发布进度见下方「安装包状态」。

1. **安装。** 运行本项目的 EXE，按 Windows 提示授予管理员权限。安装程序会部署随包组件、注册 Codex 沙箱服务，并创建开始菜单快捷方式。
2. **启动。** 从开始菜单打开 **Codex T3 Win 7**，桌面直接进入主界面，后台运行时无需打开单独的命令行窗口。
3. **连接模型。** 打开 **设置 → 模型供应商**。「官方」支持 ChatGPT 登录或 OpenAI API Key，「第三方供应商」用于自定义接口。聊天中从同一个 Codex 入口按来源选择模型。

## 获取源码

自行构建时，在现代 Windows 上还原固定版本的上游源码并应用 Win7 改动。构建说明中列出的上游 T3 安装包仅用于在构建机上提取桌面和服务端文件，成品已包含这些文件。构建工具、固定运行时和各项输入的版本见[构建说明](BUILD.md)。

## 历史 r05 验证范围

2026 年 11 月 26 日，W7-A07 r05 候选在既定范围内通过以下检查。按当前源码重新构建的发行包将单独报告验证结果。

| 产品 | r05 直接验证 | 运行路径相同，沿用既有验证 | 合计 |
| --- | ---: | ---: | ---: |
| Codex CLI | 1 | 88 | 89/89 |
| T3 Code | 2 | 122 | 124/124 |

三个直接验证项为标准用户启动及停止 Codex 后台、便携 ZIP 的 1,412 个文件校验、从标准账户发起图形安装并通过开始菜单首启和卸载。原验收范围排除了 Codex 的 4 项和 T3 Code 的 30 项。诊断页有一处已知显示问题：进程路径含空格时，名称可能显示为 `Program`。

## 安装包状态

`v0.1.0-rc.1` 安装候选在两台 Windows 7 SP1 x64 虚拟机上通过了定向验收，覆盖安装目录选择、当前用户和所有用户快捷方式、首启、卸载、API Key 显隐，以及 Responses 转发和受控上游错误提示。安装包见[预发行版 `v0.1.0-rc.1`](https://github.com/sunnyforestlab/codex-t3-code-win7/releases/tag/v0.1.0-rc.1)。发布页附有校验清单和独立 Chromium 声明，并说明 Electron 声明与构建源码的核对状态。DeepSeek Harness 需另行安装，其 Win7 ACP 转发仍待单独验收。
