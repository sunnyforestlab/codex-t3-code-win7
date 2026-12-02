# 在 Windows 7 上使用 T3 Code 和 Codex CLI

[English](README.md) · [简体中文](README.zh-CN.md) · [Español](README.es.md) · [Português (Brasil)](README.pt-BR.md) · [日本語](README.ja.md)

[下载 Windows 7 SP1 x64 版 v0.1.0-rc.7](https://github.com/sunnyforestlab/codex-t3-win7/releases/tag/v0.1.0-rc.7)

本项目将 **T3 Code 0.1.10 桌面端和 Codex CLI 0.171.0 后端**一同移植到 **Windows 7 SP1 x64**。你可以在 T3 的「模型配置」面板添加自己的模型供应商，选择模型，再让 Codex 在沙箱里运行命令、修改项目文件。桌面端内置的本机代理支持两种流式接口：直接转发 Responses，或将请求转换为 Chat Completions，再把回复和工具调用转回 Codex 使用的格式。

**据我们所知，这是目前有记录的、最早在 Windows 7 SP1 x64 上实测通过 Codex 传统提权沙箱（`elevated`）的移植。**

## Windows 7 实机截图

| 展开输入框旁的「＋」菜单 | 暂停正在运行的 Codex 目标 |
| --- | --- |
| ![T3 Code 输入区的「＋」菜单已展开](docs/screenshots/composer-plus-menu-win7.png) | ![Codex 正在执行目标并显示暂停选项](docs/screenshots/codex-goal-win7.png) |

| 审批 PowerShell 命令 | Codex 点击测试页面上的按钮 |
| --- | --- |
| ![PowerShell 命令等待用户审批](docs/screenshots/powershell-approval-win7.png) | ![内置浏览器显示已点击的按钮，Codex 显示点击回执](docs/screenshots/codex-browser-win7.png) |

## 沙箱通过的验收项目

历史 r04/r05 候选在 Windows 7 SP1 x64 上通过了以下八项验收。

1. 安装并初始化传统提权沙箱。
2. 使用专用受限账户执行命令，允许写入工作区。
3. 阻止写入工作区外的测试目录。
4. 通过 WinPTY 在交互终端完成中文输入和输出。
5. 执行禁止联网、仅代理和允许本地绑定三种网络策略。
6. 取消命令后清理子进程。
7. 命令超时后清理子进程。
8. 卸载并重新安装沙箱。

r05 的沙箱运行文件与已验证版本逐字节一致，沿用了这八项结果。各功能的支持情况和验证范围见 [Codex 与 T3 Code 功能对照表](CAPABILITIES.zh-CN.md)。

## 本项目的主要改动

- **加强简体中文支持。** 补齐常用页面、设置和会话操作的中文文案。设置和快捷键支持中英文搜索，命令面板会等中文输入法确认候选，再执行所选命令。
- **增强 T3 Code 与 Codex 的兼容性。** T3 可以接续 Codex CLI 创建的同一个会话，重连后可回读审批。差异面板支持在所选 Git 工作树发起 Codex 审查、跳到对应代码行，并把单条问题带进待确认发送的修复草稿。
- **rc.5 放宽第三方模型地址。** 局域网 IPv4、公网 IPv4、IPv6 和域名均可使用 HTTP 或 HTTPS，设置界面与运行时采用相同的地址校验。
- **T3 Code 隐私修复（v0.1.0-rc.4）。** 移除 T3 Code 内置使用遥测，关闭 T3 Connect 内置追踪上报。删除会话时会清理 T3 本地数据库中的消息、搜索索引和相关记录，并自动补清旧版已删除的会话。Codex CLI 的原生会话历史由 CLI 单独管理。
- **按运行环境配置模型。** 在 **设置 → 模型供应商** 管理连接。随包 Codex 和另行安装的 DeepSeek Harness 可配置本机代理，使用 Responses 直通或 Chat Completions 转换。对于已连接且运行 Claude Code 的远端 T3 环境，可在同一页面配置兼容 Anthropic Messages 的上游。[模型供应商说明](source-overlay/apps/t3-code-win7/README.md#模型供应商)
- **文本会话交接。** 用 `T3.cmd thread export` 将已结束的文本会话导出为 JSON，再用 `T3.cmd thread import` 在另一台机器或目标项目中导入并续聊。交接保留会话标题、消息和顺序。
- **Win7 桌面、服务和工具兼容。** 适配 Electron 的资源加载、集成终端的 WinPTY 和 PowerShell 路径、Git 工作树切换、工作区文件搜索，以及浏览器和 HTML 预览所需的运行时。修复桌面诊断页的资源采样。
- **Codex 后端与安装。** 适配独立 CLI、经典控制台 TUI 和后台控制通道。为 Win7 接入 Codex 沙箱服务，提供 NSIS 安装版和便携版的构建入口。

## 安装与首次使用

**T3 Code 和 Codex CLI 一次安装。** 本项目为 Windows 7 SP1 x64 制作了一体化安装程序（EXE），内含移植后的 T3 桌面与服务端、Codex CLI、沙箱服务，以及适配 Win7 的 Electron、PowerShell 和搜索工具。安装包的公开发布进度见下方「安装包状态」。

1. **安装。** 运行本项目的 EXE，按 Windows 提示授予管理员权限。安装程序会部署随包组件、注册 Codex 沙箱服务，并创建开始菜单快捷方式。
2. **启动。** 从开始菜单打开 **Codex T3 Win 7**，桌面直接进入主界面，后台运行时无需打开单独的命令行窗口。
3. **连接模型。** 打开 **设置 → 模型供应商**。「官方」支持 ChatGPT 登录或 OpenAI API Key，「第三方供应商」用于自定义接口。聊天中从同一个 Codex 入口按来源选择模型。

## 获取源码

源码已包含 2026 年 11 月 29 日的差异审查本地候选。在现有差异面板，可对所选工作树审查未提交改动或与目标分支比较。带有效位置的问题可以跳到对应代码行，也可以生成一条待确认发送的修复草稿。[构建说明](BUILD.md#差异审查候选的源码与构建核对)记录了构建输入和核对结果。

自行构建时，在现代 Windows 上还原固定版本的上游源码并应用 Win7 改动。构建说明中列出的上游 T3 安装包仅用于在构建机上提取桌面和服务端文件，成品已包含这些文件。构建工具、固定运行时和各项输入的版本见[构建说明](BUILD.md)。

## 历史 r05 验证范围

2026 年 11 月 26 日，W7-A07 r05 候选在既定范围内通过以下检查。按当前源码重新构建的发行包将单独报告验证结果。

| 产品 | r05 直接验证 | 运行路径相同，沿用既有验证 | 合计 |
| --- | ---: | ---: | ---: |
| Codex CLI | 1 | 88 | 89/89 |
| T3 Code | 2 | 122 | 124/124 |

三个直接验证项为标准用户启动及停止 Codex 后台、便携 ZIP 的 1,412 个文件校验、从标准账户发起图形安装并通过开始菜单首启和卸载。原验收范围排除了 Codex 的 4 项和 T3 Code 的 30 项。诊断页有一处已知显示问题：进程路径含空格时，名称可能显示为 `Program`。

## 安装包状态

rc.7 提供 Windows 7 SP1 x64 安装包和便携 ZIP。同一份 EXE 已通过全新安装和覆盖安装。输入框的 **「＋」菜单**支持项目切换、计划模式、Codex 会话目标、办公工具、浏览器、草图、引用历史和选区，以及 Git 审查。

[预发行版 v0.1.0-rc.4](https://github.com/sunnyforestlab/codex-t3-win7/releases/tag/v0.1.0-rc.4) 包含两项隐私修复。随包运行时在 Windows 7 SP1 x64 上向受控遥测接收器发送 0 条事件，并通过新会话删除、旧删除记录补清和重启验证。

[预发行版 v0.1.0-rc.2](https://github.com/sunnyforestlab/codex-t3-win7/releases/tag/v0.1.0-rc.2) 在两台 Windows 7 SP1 x64 虚拟机上通过覆盖升级和全新安装。验收覆盖旧供应商迁移、同名模型分别路由到两个受控端点、原生文件夹选择和卸载。官方认证使用受控凭据测试。发布页附更新说明、校验清单和独立 Chromium 声明。
