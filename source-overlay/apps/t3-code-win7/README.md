# T3 Code Win 7

这是面向 Windows 7 SP1 x64 的便携验证版。沿用 T3 Code v0.1.10 的原版发布产物、界面、服务端和 Codex provider。T3 源码提交固定为 `7d32075e3757ded707914e2450c3e392a9665765`。

2026 年 11 月 20 日已确定作为本项目的 GUI。它与根目录的 Rust 后端共用构建和打包入口，不另建一份 Codex 源码，不向远程推送。T3 版本、提交及安装器摘要统一固定在 `baseline.json`；Codex 上游基线继续由 `scripts/win7/baseline.json` 管理，两者独立对齐更新。

## 组装测试包

在现代 Windows 的本仓库根目录执行。使用 Node 24、pnpm、PowerShell 7 和 7-Zip。将 [T3 Code v0.1.10 Windows x64 安装包](https://github.com/pingdotgg/t3code/releases/tag/v0.1.10) 放入 `build/t3-code-win7/`。脚本从安装包提取应用文件并验证发布摘要。

```powershell
$tool = 'build/t3-code-win7/asar-tool'
New-Item -ItemType Directory -Path $tool -Force | Out-Null
if (-not (Test-Path "$tool/package.json")) {
    '{"name":"t3-asar-tool","private":true}' | Set-Content "$tool/package.json"
}
pnpm --dir $tool --ignore-workspace add --ignore-scripts --save-exact '@electron/asar@4.0.1'

./scripts/win7/package.ps1 -Jobs 8 -Zip
```

统一入口先构建 Backend 和默认模型工具需要的 CodeMode host，再组装 GUI；已有产物时可加 `-SkipBuild`。省略 `-Zip` 只生成便携目录，供开发验证。用 `-DshBaseline`、`-DshImportPatch` 和 `-SevenZip` 覆盖本机路径。每次组装生成独立目录，`inputs.json` 记录 T3、随包 Codex 和 FFF 搜索库的输入摘要。解压测试 ZIP 后用 `Launch.cmd` 打开，数据写入 `%LOCALAPPDATA%\T3 Code Win7`。一键打包入口会检查 ZIP 完整性。

需要图形安装器时，用 NSIS 3.04 和已生成的便携 ZIP 构建。**Codex T3 Win 7** 由 [sunnyforestlab](https://github.com/sunnyforestlab) 打包维护。安装目录默认为 `%ProgramFiles%\Codex T3 Win 7`，可从「浏览」选用 Program Files 下的新子目录。沙箱服务在受保护的程序目录中运行。

安装器创建桌面和开始菜单快捷方式，打开时后台设置随包 Codex 的运行环境。首次启动直接进入主界面。内置 Codex 使用独立的 `%LOCALAPPDATA%\T3 Code Win7\codex`，可在「设置 → 模型供应商 → 官方」连接官方服务。

检测到旧版时，安装器询问是否先卸载。覆盖安装或卸载遇到正在运行的应用或随包工具时，选择确认会终止这些进程，再继续操作。应用数据会保留。

```powershell
./apps/t3-code-win7/Build-Installer.ps1 -PortableZip $zip -MakeNsis $makensis -OutputDirectory $output
```

`$zip` 指向同目录含 `inputs.json` 的便携 ZIP，`$makensis` 指向 `makensis.exe`，`$output` 指向新的输出目录。

测试 Win 7 服务端浏览器标签和 HTML 截图时，为 `package.ps1` 传入 `-Win7ChromiumArchive`。本轮使用 `build/win7/t3-headless-preview-v1/chromium160/result-20261122-chromium160/browser-tree.zip`。组装脚本校验 `baseline.json` 中固定的 SHA-256，并将完整的 Chromium 160 树解压到发布目录。Win 7 上需要这份运行时来启动服务端浏览器。

后端清单统一在 `scripts/win7/backend-files.json`，包括 CLI、app-server、Code Mode host、exec-server、command-runner、sandbox-setup 和 winpty 文件。`Copy-Backend.ps1` 在写入前检查全套输入，复制后逐个核对 SHA-256，并生成 `resources/runtime/bin/codex-win7-files.json`。实测结果另见虚拟机报告。仅检查 GUI 时可单独调用 `Prepare.ps1` 并省略 `-CodexBin`。

Win7 采用传统提权沙箱。在 `%LOCALAPPDATA%\T3 Code Win7\codex\config.toml` 的 `[windows]` 节中设置 `sandbox = "elevated"`，并按 Codex 提示完成首次设置。独立 CLI 使用当前 `CODEX_HOME` 中的 `config.toml`。首次设置使用随包 `codex-windows-sandbox-setup.exe`，命令在专用受限账户中由 `codex-command-runner.exe` 执行。

## 兼容改动

- 从冻结 DSH 基线复制 Electron 44.2.0、PowerShell 7.2.24 和 ripgrep 15.0.0，按归档清单逐件校验。T3 服务端由 Electron 内置 Node 24.20.0 启动。
- T3 的 `ffi-rs` 在 Win 7 缺少 `WaitOnAddress`、`WakeByAddress*` 和 `ProcessPrng`。在两份 Windows x64 模块上复用 DSH 导入修补工具，并把 `dshw7.dll` 放在各模块旁。原有注册表与系统策略读取继续使用同一个 `ffi-rs` 接口。
- 工作区搜索沿用 FFF 0.11.0 的 C 接口。打包时使用 `scripts/win7/build.ps1 -Action Install` 准备的 Rust 工具链，以 FFF 的默认 ripgrep 特性构建 Win7 DLL，并让 `ffi-rs` 从 ASAR 外置目录加载。
- 定制 Electron 的 ASAR `stat({ bigint: true })` 仍返回普通数值，T3 静态资源读取把它判为失败。通过只修改打包产物中桌面协议的读文件分支恢复资源加载。保留原有路径检查、内容安全策略和渲染设置。
- 启动器使用隔离的 `T3CODE_HOME` 和 `CODEX_HOME`，优先发现随包工具，并避免上游首次启动自动添加用户 PATH。测试包关闭自动更新。

## 后台服务

在解压目录运行随包的 `T3.cmd`。服务使用便携目录内的 T3 和 Codex 运行时，资料默认位于 `%LOCALAPPDATA%\T3 Code Win7`。

```powershell
.\T3.cmd service install
.\T3.cmd service status
.\T3.cmd service restart
.\T3.cmd service uninstall
```

上述四个命令均已在 Win7 SP1 x64 的独立中文资料目录实测。重启后保留同一个服务环境，卸载后 Windows 任务与监听端口均已移除，并通过资料保留检查。[虚拟机验收记录](../../docs/win7-porting.md#t3-后台服务安装重启和卸载)

## 会话文件交接

在源服务运行时导出一个已结束的文本会话。目标服务运行后，选择已配置默认模型的项目导入。使用 `T3.cmd project list` 查找项目 ID。

```powershell
.\T3.cmd thread export --base-dir 'C:\T3-源资料' $threadId 'C:\交接\会话.json'
.\T3.cmd thread import --base-dir 'C:\T3-目标资料' --project $projectId 'C:\交接\会话.json'
```

文件保留会话标题、用户和助手消息及其顺序。导入后创建独立会话，可用目标项目的模型续聊。JSON 正文上限为 4 MiB。请导出到 NTFS 目录，目标文件名须未被占用。导出完成后可将交接文件复制到另一台机器。会话含附件、分支、子代理、工作流或上下文重置时，CLI 会提示该会话超出支持范围。省略 `--base-dir` 时使用默认资料目录。

## 模型供应商

打开 **设置 → 模型供应商**。「官方」可以使用 ChatGPT 账号或 OpenAI API Key，两种方式选一。「第三方供应商」用于添加自定义接口。聊天中的 Codex 模型按来源显示，同名模型也可以分别选择。现有第三方会话保留原来源。切换官方认证方式后，后续官方请求使用新凭据。其他 Agent 可从「Agent 实例」管理。

填写供应商名称、上游协议和以 `/v1` 结尾的 API 地址。应用会补全 `/chat/completions` 或 `/responses`，也兼容已保存的完整地址。可「获取模型列表」并勾选，也可「手动添加」模型 ID。保存后从聊天模型选择器选用。「管理与测速」请求 `/models` 并显示响应耗时。上游须提供流式响应，从 rc.5 起，局域网 IPv4、公网 IPv4、IPv6 和域名均支持 HTTP 或 HTTPS。API 密钥默认隐藏，点击眼睛图标可切换显隐。编辑本机供应商时，同地址、同协议留空会保留密钥，勾选「清除已保存的 API 密钥」会移除它。

桌面主进程在启动时恢复供应商并启动回环代理。供应商使用所选 Agent。选择 DeepSeek Harness 时需先安装 Win7 兼容版本。已配置旧版 Harness 的供应商可重新保存以更新启动路径。代理向原生 Responses 上游转发请求和事件流，向 Chat Completions 上游执行[协议转换](../t3-code-win7-proxy/README.md)。旧供应商默认继续使用 Chat Completions。API 密钥经 Windows 系统凭据加密保存在 `%LOCALAPPDATA%\T3 Code Win7\t3\model-config\providers.json`。删除供应商会停止其后续代理请求，并保留原 Codex 会话文件。

设置字段参考 [Cherry Studio 的供应商设置](https://github.com/CherryHQ/cherry-studio/tree/main/src/renderer/pages/settings/ProviderSettings) 和 [OpenCode 的自定义供应商](https://opencode.ai/docs/providers/#custom-provider)。T3 的自动会话标题仍按独立的文本生成模型设置发送，可能使用另一个已配置的供应商。

2026 年 11 月 21 日，Win7 SP1 x64 虚拟机从全新的应用数据目录保存了两家模拟供应商，完整退出并重启后恢复三项模型。三次聊天均显示中文流式回复，上游收到预期的模型 ID 和对应测试密钥，两次 T3 进程均退出 0。测试先解压旧候选，再替换最终 ZIP 里唯一变更的模型配置模块。已核对虚拟机上的模块和两份 ASAR 与最终 ZIP 的 SHA-256。报告见 `build/t3-model-config-vm/v2/verified-candidate.json` 和同目录的 `request-evidence.ndjson`。HTTPS 第三方服务未在该虚拟机上复测。

同日，Win7 SP1 x64 上用新候选 `stage-20261121-223625-089` 验证了两种上游协议和语言切换。虚拟机空间有限，因此在先前解压目录替换四个变更文件，并在启动前核对候选的全部 1,153 个文件。通过原版语言设置由英文切到简体中文，保存两个模拟供应商，正常退出并重启。重启保留中文和三个模型，切回英文后发起三次聊天，均收到预期的中文流式回复。Chat Completions 收到预期密钥，原生 Responses 的空密钥请求没有 `Authorization` 请求头。报告见 `build/t3-model-config-vm/v3/v7/vm-result.json`、`restart-milestones.json` 和 `request-evidence.ndjson`。

## 验证范围

2026 年 11 月 20 日，构建机及 Windows 7 SP1 x64 虚拟机均显示 T3 欢迎页。虚拟机上的 T3 服务端完成启动，原版 provider 发现本机移植的 Codex，界面返回 `Not authenticated`。已核对虚拟机所用的 `codex.exe` 与测试 ZIP 的输入摘要一致。随包的 PowerShell 7.2.24、ripgrep 15.0.0 和 Codex 0.170.0 均通过版本启动检查。

- 测试 ZIP 位于 `build/t3-code-win7/stage-20261120-023337-066/T3-Code-0.1.10-Win7-x64-test.zip`。
- Win 7 界面截图、渲染结果和启动日志位于 `build/t3-code-win7/stage-20261120-020945-182/`。

上述首包仅用于保留启动验证证据，尚未带齐后来接入的 CodeMode host 和 winpty；不能用它的欢迎页证明新后端或默认工具可用。后续包必须使用统一入口重新组装并单独记录验收结果。默认 V8 的 Win 7 兼容实测记录见 `docs/win7-porting.md`。

本轮完整后端集成包为 `build/t3-code-win7/stage-20261120-070505-071/T3-Code-0.1.10-Win7-x64-test.zip`。随包 10 项与构建输入逐字节摘要一致，ZIP 完整性通过。该组 CodeMode host 已通过 Win 7 默认模型工具调用：内置模型目录 → V8 Code Mode → 受限 PTY → 中文输入 → 拒绝越权写入 → 退出 17；会话可读取及列举，Server 正常退出。随后已将同一个 ZIP 传入 Win 7，另行完成下列实际 GUI 验收，没有拿后端专项代替界面测试。

### 同一整包的 GUI 端到端验证

Win 7 SP1 x64 虚拟机上解压上述 ZIP，先核对 ZIP SHA-256 与解压后的全部 10 项后端摘要，再由 `Launch.cmd` 进入交互桌面。测试仅借用主机模型的一次性代理，真实上游密钥未进入虚拟机，原模型目录未修改。

| 场景 | 实际界面与执行结果 |
| --- | --- |
| 原版 provider 就绪、模型选择、中文对话 | 显示 Ready；选择 GPT-6.2-Sol 并收到准确中文回复 |
| 中文带空格工作区 | 从界面添加 `工作区 测试`，会话与文件路径保持正确 |
| 命令单次批准 | Supervised 模式点击 Approve；原始协议为 `accept`，随包 PowerShell 执行 echo，退出 0 |
| 命令拒绝 | 点击 Decline；协议为 `decline`，命令状态 declined，无进程 ID、退出码或执行输出 |
| 中文文件变更审批 | 界面批准 apply_patch，新建 `GUI验证结果.txt`，从 VM 取回实际字节核对两行中文与标记 |
| 增量显示与停止 | 停止前观察到至少两次不同的中文文本更新；点击停止后 native turn 为 interrupted，界面显示 Stopped by user |
| 恢复及完整重启 | 页面重载后续聊通过；正常关闭应用、退出 0，再重新启动，从侧栏打开同一会话并正确回忆首条回复 |
| 清理 | 第二次正常退出 0；专用目录无残留进程，一次性令牌及调试监听均已清除 |

原始 provider 协议、Codex rollout、截图、文件内容和摘要报告位于同一 stage 的 `vm-*` 文件中，汇总为 `vm-gui-result.json`。可在构建机重验：

```powershell
python scripts/win7/tests/verify-t3-gui.py build/t3-code-win7/stage-20261120-070505-071
```

VM 生命周期脚本为 `scripts/win7/vm-t3-gui.ps1`，支持 Prepare、Verify、Start、Stop、Report。只操作标记过的专用目录，首次解压拒绝覆盖旧应用目录；运行后 Verify 不重写配置或工作区。测试使用系统 Windows PowerShell 2，脚本按 UTF-8 BOM 传入，内嵌报告器明确使用 C# 3，避免 PS2 的默认编译器和 PSObject JSON 包装问题。调试连接只用于该次测试，不写入便携包启动器。

后续另在 Win7 完成独立 TUI 的中文按键输入、中文工作区、真实模型回复及 `/quit` 正常退出 0 专项，结果为 `build/win7/tui-v3/vm-tui-result.json`。该项修复了后端 TUI 强制要求新版 console VT 模式的问题，没有增加 T3 产品补丁。**这组新本地后端尚未替换上述已验收 ZIP**；后续重新打包须单独核对新摘要并回归 GUI，不能挪用旧包的结果。此专项也不等于 TUI 的全部审批、恢复及中断功能验收完成，详见 `docs/win7-porting.md`。

**尚未覆盖真实 ChatGPT 浏览器/OAuth 登录**；此次认证覆盖的是用户允许的临时模型代理，不能冒充 OAuth 登录通过。虚拟机仍有 DSH 运行时的 GPU/Media Foundation 警告，界面以现有回退路径正常运行，未据此声称图形/音视频所有能力通过。Codex 和 T3 Code 各自的验收目标为 95% 以上，争取 100%。当前范围与通过率见 [首版计划](../../docs/t3-code-win7-plan.md)、[Codex 清单](../../docs/win7-codex-acceptance.md)和 [T3 清单](../../docs/win7-t3-acceptance.md)。T-129 桌面安装器是首版必需项，须在 Win 7 验证安装、首次运行和卸载。桌面自动更新在首版关闭。发布前还需补齐 DSH 定制 Chromium 的第三方 credits 文件，并核对整包许可证。

### 后续后端提权兼容进度（不改写旧 ZIP 验收）

Win7 专用 `CodexSandboxOffline` 账户现已完成真实 provisioning、版本化 runner、受限 winpty 终端及原生非 TTY 中文管道验证。Win7 缺少的安全目录标志和账户防火墙 COM 接口分别以逐级句柄检查和账户级 WFP 兼容，保留隔离，失败即中止。`build/win7/elevated-pty-v7/vm-winpty-result.json` 绑定同组摘要：真实账户终端及 IPv4/IPv6 本地网络三种策略、relay/legacy/ordinary 回归均通过；目录/文件安全既有测试也在该组重跑通过。

v8 同组又完成真实专用账户提权终端的取消、超时及正常后台生命周期：收到取消/超时 Exit 时后代已经退出，正常根退出 17 后后台仍能完成授权写入；摘要及全组回归经 `--lifecycle` 核验通过。它们尚不是新整包的 GUI 验收结果。

包含后端提权修复并完成 GUI 回归的测试包为 `build/t3-code-win7/stage-20261120-144142-851/T3-Code-0.1.10-Win7-x64-test.zip`，763,227,699 字节，SHA-256 `6bfc6f322ac146dace9d2e11829cf29397d733651219f4b5a127af78f372ed6e`。它包含完整 Backend / CodeMode、后续 TUI 与提权兼容修复。当前最新包见下节。

新 ZIP 在 Win7 SP1 x64 全新目录解压后，由 `Launch.cmd` 再次完成原界面的中文工作区、真实模型对话、单次批准、拒绝不执行、中文文件变更及实际字节、文本增量和停止、页面重载及完整退出重启续聊。默认 Code Mode 没有覆盖为专用模型目录。停止前观察到 70 次不同文本更新；两次应用均正常退出 0。产品实际 helper / setup 另由 v9 组完成 32 项真实隔离/终端/目录回归，不能拿旧测试特性组合的摘要代替。

新 GUI 汇总为 `build/t3-code-win7/stage-20261120-144142-851/vm-gui-result.json`，对应截图、原始 provider 协议、native rollout、文件字节及清理报告同目录保留。测试结束 VM 进程 0，主机及 VM 一次性令牌、临时模型桥和调试监听均清理，未改变长期代理设置；测试密钥不进入便携包。复验入口：

```powershell
python scripts/win7/tests/verify-t3-gui.py build/t3-code-win7/stage-20261120-144142-851
python scripts/win7/tests/verify-winpty-relay.py build/win7/elevated-pty-v9 --lifecycle
```

WinRT 注册包服务仍未解决，网络入站及外部 IPv6 等未全面覆盖。系统 PowerShell 2 非 TTY 读空的问题仍保留；原生 fixture 通过不能当作该旧 Shell 问题已修复。完整证据、失败组及复验入口见 `docs/win7-porting.md` 最新节。没有增加新的 T3 产品补丁或扩大首版功能范围。

### 后续独立 TUI 与安全文件兼容

独立 CLI 已在 Win7 SP1 x64 通过中文输入、默认屏幕/窄窗口、命令单次批准和取消、中文文件审批与实际字节、Esc 流式中断、两次正常退出 0 及完整新进程恢复同一会话。6 轮原生权限均保持只读、按需审批，模型实际回忆初始中文口令，测试令牌与临时桥已清理。证据为 `build/win7/tui-workflow-v3/vm-tui-workflow-result.json`。

过程中修复了 exec-server 不跟随链接的文件打开在 Win7 返回错误 87 的问题，仍逐级拒绝 junction/reparse point，不以跟随链接代替安全检查。安全文件专项在 VM 为 8 通过、0 失败、1 个需要 exFAT 卷的忽略项，见 `build/win7/filesystem-v2/vm-filesystem-result.json`。

Codex 0.170.0 的 GUI 回归 ZIP 为 `build/t3-code-win7/stage-20261120-161227-935/T3-Code-0.1.10-Win7-x64-test.zip`，763,256,470 字节，SHA-256 `b88453bbc4e003c91dbd888281cce4b0e6106bf1d6b0a093b371a7d31e1cc951`。压缩包完整性和与真实 TUI 测试产物的一致性已核验。同一 ZIP 在 Win7 上通过了中文工作区、真实模型对话、命令批准和拒绝、中文文件变更、流式中断、页面重载与应用重启续聊，两次正常退出均为 0。各项证据见同目录 `vm-gui-result.json`。

### Codex 0.171.0 候选包

候选包为 `build/t3-code-win7/stage-20261121-085622-441/T3-Code-0.1.10-Win7-x64-test.zip`，SHA-256 `b96548e75d2851fcd93c1693e3991270cce3378d9495a2f5fc10d8c0621ee5f5`。原测试机通过中文工作区、临时模型桥真实对话、批准与拒绝、流式停止及重启续聊，第二次正常退出仍待复验。纯净 Win7 SP1 x64 验证包摘要、首次启动和欢迎页渲染，登录后操作及真实 OAuth 待测。各虚拟机结果见 [Win7 移植记录](../../docs/win7-porting.md#01710-虚拟机实测2026-11-21)。

包含桌面目录 winpty 加载修复的后续候选包为 `build/t3-code-win7/stage-20261121-105527-587/T3-Code-0.1.10-Win7-x64-test.zip`，SHA-256 `542c1322112508dcfc226da9b8af175c5c98079983c71cc658eb4b0309833042`。纯净 Win7 SP1 x64 已通过中文工作区、临时模型桥对话、页面重载与完整重启续聊、命令批准和拒绝、实际文件变更、流式停止及正常退出。验证记录见 [Win7 移植记录](../../docs/win7-porting.md#修复包在纯净机的-t3-审批与流式停止)。

同一 ZIP 已复验解压、无账号进入主界面和打开本地项目。按用户要求，跳过真实 ChatGPT 登录，用 Chrome 109 x64 对局域网测试站点的表单、重定向和会话保留进行验证。Chrome 独立运行，便携 ZIP 与默认浏览器设置保持原样。

内置终端已在纯净 Win7 SP1 x64 上通过随包 PowerShell、系统 PowerShell、系统 CMD 和显式 CMD 路径启动。T3 图形界面通过中文项目下的终端打开、缩放、输入、命令输出、文件写入、子进程监测和正常退出。该候选包为 `build/t3-code-win7/stage-20261121-182601-084/T3-Code-0.1.10-Win7-x64-test.zip`。证据与剩余范围见 [T3 终端的系统 Shell 回退与中文交互](../../docs/win7-porting.md#t3-终端的系统-shell-回退与中文交互)。
