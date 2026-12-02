# Codex + T3 Code 桌面端

[English](README.md) · [简体中文](README.zh-CN.md) · [Español](README.es.md) · [Português (Brasil)](README.pt-BR.md) · [日本語](README.ja.md)

**面向 Windows 7 SP1 x64 至 Windows 11 x64 的一体式 AI 编程工作台。** 社区维护的 `codex-t3-desktop` 将 T3 Code 0.1.10 桌面端与服务端、Codex CLI 0.171.0、本地模型代理和经典提权沙箱打包在一起。打开项目、选好模型，就能在同一条 Codex 会话里执行命令、编辑文件和审查改动。

**[下载 v0.1.0-rc.7：Windows x64 安装包、便携 ZIP 与 SHA-256 校验文件](https://github.com/sunnyforestlab/codex-t3-desktop/releases/tag/v0.1.0-rc.7)**

同一份 rc.7 安装包已在 Windows 7 SP1 x64 通过全新安装和覆盖升级。独立解包比对的 1,428 个产品文件与便携 ZIP 逐字节一致。Windows 10 和 Windows 11 x64 也在项目目标范围内，这两个系统的桌面安装和沙箱专项仍待同等范围的验证。

## Windows 7 实机截图

| 展开输入框旁的「＋」菜单 | 暂停正在运行的 Codex 目标 |
| --- | --- |
| ![T3 Code 输入区的「＋」菜单已展开](docs/screenshots/composer-plus-menu-win7.png) | ![Codex 正在执行目标并显示暂停选项](docs/screenshots/codex-goal-win7.png) |

| 审批 PowerShell 命令 | Codex 点击测试页面上的按钮 |
| --- | --- |
| ![PowerShell 命令等待用户审批](docs/screenshots/powershell-approval-win7.png) | ![内置浏览器显示已点击的按钮，Codex 显示点击回执](docs/screenshots/codex-browser-win7.png) |

## 连接模型

打开 **设置 → 模型提供商（Model providers）**。在 **Official** 中选择 ChatGPT 登录或 OpenAI API Key。在 **Third-party providers** 中填写供应商的接口地址、模型名称，以及该服务要求的 API Key。内置代理负责本地路由，桌面端和随包 Codex CLI 可以直接使用配置好的供应商，无需另行部署中转工具。

- **按供应商路由。** HTTP 和 HTTPS 均支持域名、局域网或公网 IPv4 地址、IPv6 地址。设置界面和运行时共用校验规则。两个供应商使用同一个模型名称时，仍可分别请求各自的端点。
- **双协议流式转发。** 代理可直接透传 Responses，也可将请求转为 Chat Completions，再把流式回复和工具调用转回 Codex 使用的格式。
- **连接其他后端。** 另行安装的 DeepSeek Harness 可以复用本地代理。对于运行在已连接远端 T3 环境中的 Claude Code，可在同一面板配置兼容 Anthropic Messages 的上游。[模型供应商说明](source-overlay/apps/t3-code-win7/README.md#模型供应商)

## 从输入框开始工作

回形针旁的 **「＋」菜单**可以切换项目、开启计划模式、管理 Codex 会话目标，或对当前 Git 工作树发起审查。也可以打开浏览器标签页、画草图或标注截图、预览并引用历史消息，或把选中的代码和终端输出加入当前草稿。引用内容可继续编辑，代码会保留文件名和可用行号。

- **五项办公工具。** 可读取 DOCX、XLSX 和 PPTX，替换文字并保存为副本。还可以将本地 HTML 导出为 PDF，或用多组字段值从同一份 Office 模板生成多个文件。
- **简体中文交互。** 常用页面、设置和会话操作提供中文文案，设置和快捷键支持中英文检索。使用中文输入法时，命令面板会等候选词确认上屏再执行命令。
- **会话续接与代码审查。** T3 可接续 Codex CLI 创建的同一条会话，重连后可恢复待处理审批。在所选 Git 工作树中审查未提交改动或与目标分支比较，可从审查结果跳至对应文件和行，再生成待确认的修复草稿。
- **文本会话交接。** 用 `T3.cmd thread export` 导出已结束的文本会话，再用 `T3.cmd thread import` 在另一台电脑或不同项目中导入续聊，保留标题、消息和顺序。

## Windows 兼容与提权沙箱

**据我们所知，这是有记录的、最早在 Windows 7 SP1 x64 上通过 Codex 经典提权沙箱（`elevated`）运行时验证的社区移植。** 下列八项检查在 Win7 虚拟机中通过。历史 r05 候选的沙箱运行文件与实测版本逐字节一致，沿用了这组结果。

| 检查项目 | Windows 7 SP1 x64 实测结果 |
| --- | --- |
| 安装与初始化 | 经典提权沙箱成功安装并初始化。 |
| 工作区内执行 | 专用受限账户可执行命令，并写入允许的工作区文件。 |
| 工作区边界 | 对工作区外测试目录的写入被拒绝。 |
| 交互式终端 | 通过 WinPTY 完成中文输入和输出。 |
| 网络策略 | 验证了禁止联网、仅走代理和允许本地绑定。 |
| 取消命令 | 命令取消后清理了其子进程树。 |
| 命令超时 | 命令超时后清理了其子进程树。 |
| 卸载与重装 | 沙箱卸载后可重新安装并初始化。 |

桌面端还适配了 Electron 资源加载、集成终端的 PowerShell 与 WinPTY、Git 工作树切换、工作区搜索、浏览器及 HTML 预览，以及诊断页的进程资源采样。[Codex 与 T3 Code 功能和验证范围](CAPABILITIES.zh-CN.md)

## 本地隐私

T3 已关闭内置使用遥测和 T3 Connect 追踪导出。删除会话会清除本地 T3 数据库中的消息、搜索索引和关联记录，升级后也会清理旧版删除操作留下的内容。rc.6 以合成会话实测，停服和重启后，活动 SQLite 主库及其预写日志（WAL）中均未检出已删除的标记，相邻会话保留。Codex CLI 原生会话历史由 CLI 独立管理。

## 安装与首次使用

1. **安装或解压。** 运行 EXE，在 Windows 提示时授予管理员权限。安装程序会部署组件、注册沙箱服务并创建开始菜单快捷方式。使用便携版时，将整个 ZIP 解压到同一个目录。
2. **启动桌面。** rc.7 的开始菜单快捷方式名为 **Codex T3 Win 7**。便携版可从解压目录运行 `Launch.cmd`。
3. **开始会话。** 配置供应商后打开项目，从聊天里的模型选择器按来源选好模型。首次使用提权沙箱时，按 Codex 的提示完成初始化。

## 构建、许可与致谢

在现代 Windows 构建机上，可按构建说明获取固定版本的上游源码，应用 `patches` 和 `source-overlay`。rc.7 的部分构建输入仍待公开，当前仓库快照尚不足以完整复现发行包。[构建说明](BUILD.md)

本仓库采用 Apache-2.0 许可。感谢 T3 Code、Codex CLI 和随包第三方组件的原作者，各组件保留各自的版权和许可声明。[开源许可](LICENSE) · [版权声明](NOTICE) · [第三方组件说明](THIRD_PARTY.md)
