# Windows 7 SP1 x64 构建

Codex CLI 0.171.0 的上游基线为 `rust-v0.171.0`（`ccf9be8cc458bd6b8336fe84d68d8893f2691a5e`）。T3 Code v0.1.10 的源码提交为 `7d32075e3757ded707914e2450c3e392a9665765`。具体下载摘要、工具链和依赖锁文件随源码覆盖层提供。

## 还原 Codex 工作树

在现代 Windows x64 主机使用 PowerShell 7、Git、Visual Studio C++ x64 工具及 Windows SDK。WinPTY 的独立构建还需要 VS 2019 / MSVC 14.29。Code Mode 和包校验需要 Python 3.11 或更新版本，桌面组装需要 Node.js 24、pnpm、7-Zip，构建安装包还需要 NSIS。

从本发布仓库的根目录运行以下命令。构建脚本会校验上游 HEAD，所以在构建用工作树保留分离的固定提交。

```powershell
$release = (Get-Location).Path
$upstream = 'ccf9be8cc458bd6b8336fe84d68d8893f2691a5e'
$work = Join-Path (Split-Path -Parent $release) 'codex-win7-work'
git clone --config core.autocrlf=true --config core.longpaths=true https://github.com/openai/codex.git $work
if ($LASTEXITCODE) { throw '获取上游源码失败。' }
Set-Location -LiteralPath $work
git checkout --detach $upstream
if ($LASTEXITCODE) { throw '切换到固定上游提交失败。' }
$patch = Join-Path $release 'patches/codex-win7-rc2.patch'
git apply --check --whitespace=error-all $patch
if ($LASTEXITCODE) { throw '源码补丁检查失败。' }
git apply $patch
if ($LASTEXITCODE) { throw '源码补丁应用失败。' }
Get-ChildItem -LiteralPath (Join-Path $release 'source-overlay') |
    Copy-Item -Destination (Get-Location).Path -Recurse -Force

.\scripts\win7\build.ps1 -Action Install
.\scripts\win7\build.ps1 -Action Check
.\scripts\win7\build.ps1 -Action Backend -Jobs 8
.\scripts\win7\build.ps1 -Action CodeMode -Jobs 8
```

Rust 1.99.1 通过 `rust-src` 构建目标 `x86_64-win7-windows-msvc` 的标准库。脚本按 `Cargo.lock` 构建，将 WinPTY 固定源码和补丁、Code Mode 固定 V8 构建输入及产物保存在 `build/win7`。后端产物目录为 `build/win7/target/x86_64-win7-windows-msvc/debug`。

## 从固定 T3 输入组装便携包

准备以下输入并在命令中传入路径。

| 参数 | 输入 |
| --- | --- |
| `Installer` | T3 Code v0.1.10 的 Windows x64 发布安装包。固定摘要在 `apps/t3-code-win7/baseline.json`。 |
| `DshBaseline` | DSH Win7 `0.2.2-rc.1-win7.1` 冻结基线。目录须有 `sha256_manifest.json`（各条目含 `path`、`copy_sha256`）和 `DeepSeek Harness` 文件树。组装逐件核对清单，使用 Electron 44.2.0、PowerShell 7.2.24 及 ripgrep 15.0.0。 |
| `DshImportPatch` | 同版 DSH 源码中的 `scripts/patch-imports.ps1`，SHA-256 `5b8d291f0207eb25490ca8b587574f2168f5f59669b7a8fcc5c11cea4e0d8b43`，保留与脚本相邻的上一级 `LICENSE`。 |
| `Win7ChromiumArchive` | Chromium 160.0.8166.0 的 Win7 `browser-tree.zip`。包含服务端浏览器功能时传入，固定摘要见 `apps/t3-code-win7/baseline.json`。 |
| `SevenZip` | 构建机的 `7z.exe`。 |
| `Net35WindowsDirectory` | 含 .NET Framework 2.0/3.5 引用程序集的 Windows 目录。默认用当前系统的 Windows 目录，须启用 .NET Framework 3.5。桌面操作助手用这些程序集构建，目标保留 Win7 兼容性。 |

组装时会构建固定版 T3 资源监视器和 FFF 0.11.0 工作区搜索库。上游 T3 和 DSH 输入见 [T3 v0.1.10 发布页](https://github.com/pingdotgg/t3code/releases/tag/v0.1.10)和 [DSH 0.2.2-rc.1-win7.1 发布页](https://github.com/factfinding/dsh-win7/releases/tag/dsh-v0.2.2-rc.1-win7.1)。

原始浏览器输入为社区发布的 `mini_installer_x64.exe`，SHA-256 为 `f4a69218f4272c756f0624a86f667cdf65c5e944d9369717b3a2da232bbebd35`。`browser-tree.zip` 是从该资产解包得到的完整 `Chrome-bin` 文件树归档，其摘要与原始安装器不同。见 [Chromium for Windows 7 160.0.8166.0 发布页](https://github.com/e3kskoy7wqk/Chromium-for-windows-7-REWORK/releases/tag/160.0.8166.0)。

```powershell
$asarTool = 'build/t3-code-win7/asar-tool'
New-Item -ItemType Directory -Path $asarTool -Force | Out-Null
if (-not (Test-Path "$asarTool/package.json")) {
    '{"name":"t3-asar-tool","private":true}' | Set-Content "$asarTool/package.json"
}
pnpm --dir $asarTool --ignore-workspace add --ignore-scripts --save-exact '@electron/asar@4.0.1'

.\scripts\win7\package.ps1 -SkipBuild -Zip -Installer $t3Installer -DshBaseline $dshBaseline `
    -DshImportPatch $dshImportPatch -SevenZip $sevenZip -Win7ChromiumArchive $win7Chromium `
    -Net35WindowsDirectory $net35WindowsDirectory

.\apps\t3-code-win7\Build-Installer.ps1 -PortableZip $portableZip -MakeNsis $makeNsis `
    -SevenZip $sevenZip -OutputDirectory $setupOutput
```

`package.ps1` 将每次组装写入 `build/t3-code-win7/stage-*`。安装器入口从便携 ZIP 的同级目录读取 `inputs.json`，输出目录必须是新目录。Windows 7 解压后从 `Launch.cmd` 启动。

从源码构建全套依赖与按历史候选重组的输入不同。目前发布源码未附 DSH 冻结文件树及其清单、固定 Chromium 浏览器树、历史 r04 ZIP 或其组装输入。需要这些匹配摘要的外部文件才能复现相应流程。成品字节还受压缩工具版本、归档时间戳及编译环境影响。

## 差异审查候选的源码与构建核对

2026 年 11 月 29 日验收的本地审查候选使用上述 T3 0.1.10 和 Codex 0.171.0 基线。`source-overlay/apps/t3-code-win7/PatchServerTerminal.mjs` 对原版 `server.asar` 应用补丁，`PatchCodexReview.mjs` 接入差异面板和随包 `review/start`。审查执行、工作树验证和修复草稿由同目录的 `CodexReview*.js`、`CodexReviewRuntime.mjs` 提供。`scripts/win7/package.ps1` 统一构建同一组补丁和桌面、服务端所需运行时。

旧的本地审查候选通过替换 `T3Win7CodexReviewPanel.js` 修复跳转代码行，再重打包 ASAR 和安装器。当前补丁从原版归档生成修复后的界面。验证时从固定输入独立重建了 `app.asar`，摘要与已验收载荷一致。独立重建的 `server.asar` 中的全部内置成员与已验收载荷一致，另外核对了组装阶段替换的两个外置搜索和 FFI 模块。没有验证从全新工具链重编 Rust 后生成的完整安装器字节完全一致。

| 已验收本地候选 | SHA-256 |
| --- | --- |
| 安装器 | `43eff9df47b2fb5e1a7c02258368fcd21d77922aa7a40b7bf6fab4fe0eabd3fd` |
| 便携 ZIP | `3a79882a305e379bc04aa9f1f0f6b912bd3eb59b0c2fc48d9388baa4c6997aac` |
| `app.asar` | `d95743ac7d210e55a881f79c568625d6b1d8ab12e55bfa33c1227b6d8f59a40a` |
| `server.asar` | `2aa94b1b9c6c32330e37d79b0eeb5c5484f65d7cf1cf8f0f5305a8f05cada233` |
| `codex.exe` | `b691dea6b40e804c20f91b3363a95a64c95f9ff7b547e49957af1e7665bd3215` |

在 Windows 7 SP1 x64 上使用随包运行时和受控模型，服务层验证了两种审查范围、两个关联工作树、拒绝跨工作树定位、审查期间保持工作区内容、四种审查结果及单项修复。1366×768、125% 缩放下验证了键盘打开审查、未提交改动中的跳行和单项修复。使用上表的同一 EXE 卸载后重新安装，退出码为 0，安装载荷摘要和沙箱服务状态均通过核对。随后从该安装在第二工作树中用界面与目标分支比较，打开该工作树的文件第 2 行，两棵工作树均保持原内容。

## v0.1.0-rc.2 发行包的组装

rc.2 沿用 rc.1 的原生二进制和兼容性运行时。在 rc.1 载荷上从固定原版 T3 归档重建 `app.asar` 和 `server.asar`，并复制更新后的 `ModelConfigRuntime.mjs` 和随包 Codex 模型目录。模型目录取自固定上游的 `codex-rs/models-manager/models.json`。用本标签的 `Installer.nsi`、按载荷文件清单生成的卸载宏和 NSIS 3.04 打包。

| 组件 | SHA-256 |
| --- | --- |
| `app.asar` | `8daa6e20464c548f9c5263532c255579b494a96d02ad40cc9254dcdb7e4f8556` |
| `server.asar` | `d4f4c73fded5021800efc1b65de19f09211a42e7677b5dbf61fe4078d491294e` |
| `ModelConfigRuntime.mjs` | `60396c298fa8128be8f0e666ef52d2d514e5044367e8fac5ee46c958119f5318` |
| `codex-models.json` | `7af9679c23092de5f681d25ab4049a348dc1df2051d6e9c1337f866500530df8` |

本标签包含这次更新的桌面、服务端和安装器源码，以及固定上游上的 Win7 Rust 改动。公开构建流程可从固定输入组装新包，尚未验证它与增量组装的发行 EXE 字节完全相同。

## 用锁定的 r04 和替换件重组 r05

下面的入口用于重放历史 r05 的最终组装。它沿用 r04 中的模型配置模块和服务端 ASAR。当前公开源码中的 DeepSeek Harness 安装识别和界面名称由上面的便携包组装流程生成。它校验 r04 ZIP、配套 MakeNSIS、资源监视器和 ASAR 的 SHA-256，核对只有三项便携载荷变化，再逐文件核对安装包和便携 ZIP 的产品载荷。所有中间文件和校验报告落在新指定的输出目录。

```powershell
.\apps\t3-code-win7\Stage-R05.ps1 -BaseZip $r04Zip -BaseInputs $r04InputsJson `
    -ResourceMonitor $win7ResourceMonitor -DesktopAsar $r05DesktopAsar `
    -MakeNsis $makeNsis -SevenZip $sevenZip -OutputRoot $outputDirectory
```

| 文件 | 固定 SHA-256 |
| --- | --- |
| r04 便携 ZIP | `260292f544826a983f783fe5b0a51b81acf4cf04a921eeaeeaac67c10c0d31af` |
| r05 `t3-resource-monitor.exe` | `516f19bf8b5cd28cd49789fbfe86b88226589c4753a62938734e4ce906c42c0b` |
| r05 `app.asar` | `d3d1fcbbd2c91f36eb1aaee08d9e78d8df14337ea267d1b67dcbfa841c1fa387` |
| NSIS 3.04 MakeNSIS（与其配套文件一同使用） | `f2b2b7726ac0d4e720dff52bfca11a5518d550fc75ed34a48dc47921527293f0` |

`BuildResourceMonitor.ps1` 和 `PatchDesktopAssets.mjs` 分别负责构建并接入这两个替换件。用于公开发行的包应使用前面的便携包组装流程，核对归档内容、构建路径和调试符号，补齐定制 Chromium 第三方声明，并在 Win7 上验证最终载荷。[第三方声明](THIRD_PARTY.md)

以固定本地输入重放时，便携 ZIP 和 NSIS 安装器均复现原候选 SHA-256，安装器的 1,412 项产品载荷与便携 ZIP 逐项一致。

| 原候选 | SHA-256 |
| --- | --- |
| `T3-Code-0.1.10-Win7-x64-r05-portable.zip` | `ac645a414854f39020d14129d5ec8ae16d690be3804f24d7cf48434c49965b16` |
| `T3-Code-0.1.10-Win7-x64-setup-test.exe` | `3e198e63cfebfe1f4071ad180219d4476a5008d309236c24dcafe4b86eba74fb` |
