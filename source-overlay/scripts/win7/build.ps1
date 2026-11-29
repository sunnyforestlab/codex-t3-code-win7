[CmdletBinding()]
param(
    [ValidateSet('Install', 'Check', 'Probe', 'Backend', 'PtyTest', 'TuiTest', 'ComTest', 'SandboxTest', 'ProcessTest', 'TokenTest', 'WinptyTest', 'FileSystemTest', 'UdsTest', 'V8Test', 'CodeMode', 'CodeModeTest')]
    [string] $Action = 'Check',
    [string] $Proxy = '',
    [ValidateRange(1, 64)]
    [int] $Jobs = 2
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$outputRoot = Join-Path $projectRoot 'build\win7'
$baseline = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'baseline.json') -Raw | ConvertFrom-Json
$originalEnvironment = @{}
Get-ChildItem Env: | ForEach-Object { $originalEnvironment[$_.Name] = $_.Value }
$temporaryDrive = $null

function Invoke-Checked {
    param([string] $Program, [string[]] $Arguments)
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program 执行失败，退出码：$LASTEXITCODE" }
}

function Import-MsvcEnvironment {
    $vswhere = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio\Installer\vswhere.exe'
    if (-not (Test-Path -LiteralPath $vswhere)) { throw '缺少 Visual Studio Installer。' }
    $installation = & $vswhere -latest -products '*' -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
    if ($LASTEXITCODE -ne 0 -or -not $installation) { throw '缺少 MSVC x64 C++ 构建工具。' }
    $developerScript = Join-Path $installation 'Common7\Tools\VsDevCmd.bat'
    # 只向当前进程导入构建环境，不修改系统 PATH 或 Visual Studio 配置。
    $developerEnvironment = & $env:ComSpec /d /s /c "`"`"$developerScript`" -arch=x64 -host_arch=x64 >nul && set`""
    if ($LASTEXITCODE -ne 0) { throw '初始化 MSVC 编译环境失败。' }
    foreach ($entry in $developerEnvironment) {
        if ($entry -match '^([^=]+)=(.*)$') {
            [Environment]::SetEnvironmentVariable($Matches[1], $Matches[2], 'Process')
        }
    }
    foreach ($tool in @('cl.exe', 'link.exe', 'dumpbin.exe', 'rc.exe')) {
        if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { throw "缺少构建工具：$tool" }
    }
    Write-Host "MSVC: $installation"
}

function Copy-WinptyRuntime {
    $manifestPath = Join-Path $outputRoot 'logs\winpty-build-result.json'
    $vendorRoot = Join-Path $PSScriptRoot 'vendor\winpty'
    $winptyBaseline = Get-Content -LiteralPath (Join-Path $vendorRoot 'baseline.json') -Raw | ConvertFrom-Json
    $patchHash = (Get-FileHash -LiteralPath (Join-Path $vendorRoot 'restricted-pipes.patch') -Algorithm SHA256).Hash
    $agentPatchHash = (Get-FileHash -LiteralPath (Join-Path $vendorRoot 'agent-job.patch') -Algorithm SHA256).Hash
    $targetPatchHash = (Get-FileHash -LiteralPath (Join-Path $vendorRoot 'target-suspended.patch') -Algorithm SHA256).Hash
    $buildScriptHash = (Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'build-winpty.ps1') -Algorithm SHA256).Hash
    $valid = $false
    if (Test-Path -LiteralPath $manifestPath) {
        $manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
        $valid = $manifest.sourceCommit -eq $winptyBaseline.commit -and
            $manifest.patchSha256 -ieq $patchHash -and $manifest.agentPatchSha256 -ieq $agentPatchHash -and
            $manifest.targetPatchSha256 -ieq $targetPatchHash -and $manifest.buildScriptSha256 -ieq $buildScriptHash -and $manifest.artifacts.Count -eq 2
        foreach ($artifact in $manifest.artifacts) {
            if (-not (Test-Path -LiteralPath $artifact.file) -or (Get-FileHash -LiteralPath $artifact.file -Algorithm SHA256).Hash -ine $artifact.sha256) { $valid = $false }
        }
    }
    if (-not $valid) {
        # 缺少或过期的依赖按锁定源码重建；不静默使用未经修补的旧 DLL。
        & (Join-Path $PSScriptRoot 'build-winpty.ps1') -Proxy $Proxy
        $manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
    }
    $destination = Join-Path $env:CARGO_TARGET_DIR "$($baseline.rustTarget)\debug\winpty"
    New-Item -ItemType Directory -Force -Path $destination | Out-Null
    foreach ($name in @('winpty.dll', 'winpty-agent.exe')) {
        $artifact = @($manifest.artifacts | Where-Object { [IO.Path]::GetFileName($_.file) -eq $name })
        if ($artifact.Count -ne 1) { throw "winpty 构建报告缺少唯一的 $name。" }
        Copy-Item -LiteralPath $artifact[0].file -Destination (Join-Path $destination $name)
        if ((Get-FileHash -LiteralPath (Join-Path $destination $name) -Algorithm SHA256).Hash -ine $artifact[0].sha256) { throw "$name 复制后摘要不一致。" }
    }
    Copy-Item -LiteralPath (Join-Path $outputRoot "winpty\source\winpty-$($winptyBaseline.commit)\LICENSE") -Destination (Join-Path $destination 'LICENSE.winpty')
    Write-Host "已配置 Win7 PTY 运行依赖：$destination"
}

try {
    # 缓存和产物放在项目内，不修改 DSH 的原始基线。
    $env:RUSTUP_HOME = Join-Path $outputRoot 'rustup'
    $env:CARGO_HOME = Join-Path $outputRoot 'cargo'
    # protoc 在中文用户目录下无法打开临时描述文件；只改本次构建的临时目录。
    $temporaryRoot = Join-Path $outputRoot 'temp'
    New-Item -ItemType Directory -Force -Path $temporaryRoot | Out-Null
    $env:TEMP = $temporaryRoot
    $env:TMP = $temporaryRoot
    if ($Action -in @('Backend', 'PtyTest', 'TuiTest', 'ComTest', 'SandboxTest', 'ProcessTest', 'TokenTest', 'WinptyTest', 'FileSystemTest', 'UdsTest', 'V8Test', 'CodeMode', 'CodeModeTest')) {
        # Cargo 重建子模块会丢弃局部 longpaths 配置；临时盘符缩短 libc++ 测试路径。
        $occupiedDrives = @([Environment]::GetLogicalDrives() | ForEach-Object { $_.Substring(0, 2) })
        $temporaryDrive = @('R:', 'S:', 'T:', 'U:', 'V:', 'W:', 'X:', 'Y:', 'Z:') |
            Where-Object { $_ -notin $occupiedDrives } | Select-Object -First 1
        if (-not $temporaryDrive) { throw '没有可用于缩短构建路径的空闲盘符。' }
        & subst.exe $temporaryDrive $env:CARGO_HOME
        if ($LASTEXITCODE -ne 0) { $temporaryDrive = $null; throw '创建临时构建路径失败。' }
        $env:CARGO_HOME = "$temporaryDrive\"
        Write-Host "临时 Cargo 缓存路径: $env:CARGO_HOME"
    }
    $env:PATH = "$(Join-Path $env:CARGO_HOME 'bin');$env:PATH"
    # libgit2 浅取 Chromium 子模块会出现 invalid packet line，交由系统 Git 处理。
    $env:CARGO_NET_GIT_FETCH_WITH_CLI = 'true'
    # 本机直连的 HTTP/2 批量请求会长时间无响应；使用独立连接并限制单次等待。
    $env:CARGO_HTTP_MULTIPLEXING = 'false'
    $env:CARGO_HTTP_TIMEOUT = '60'
    if ($Proxy) {
        $env:HTTP_PROXY = $Proxy
        $env:HTTPS_PROXY = $Proxy
        $env:CARGO_HTTP_PROXY = $Proxy
    }
    if ($Action -eq 'Install') {
        $downloadRoot = Join-Path $outputRoot 'downloads'
        New-Item -ItemType Directory -Force -Path $downloadRoot | Out-Null
        $installer = Join-Path $downloadRoot 'rustup-init.exe'
        if (-not (Test-Path -LiteralPath $installer)) {
            $downloadArguments = @('--fail', '--location', '--connect-timeout', '20', '--max-time', '180', '--output', $installer)
            if ($Proxy) { $downloadArguments += @('--proxy', $Proxy) }
            $downloadArguments += 'https://static.rust-lang.org/rustup/dist/x86_64-pc-windows-msvc/rustup-init.exe'
            Invoke-Checked 'curl.exe' $downloadArguments
        }
        if ((Get-FileHash -LiteralPath $installer -Algorithm SHA256).Hash -ine $baseline.rustupInstallerSha256) {
            throw 'Rust 安装器与锁定的 SHA-256 不符，请核对来源。'
        }
        $env:RUSTUP_INIT_SKIP_PATH_CHECK = 'yes'
        Invoke-Checked $installer @('-y', '--no-modify-path', '--profile', 'minimal', '--default-host', 'x86_64-pc-windows-msvc', '--default-toolchain', $baseline.rustToolchain, '--component', 'rust-src')
        return
    }
    $currentCommit = & git -C $projectRoot rev-parse HEAD
    if ($LASTEXITCODE -ne 0 -or $currentCommit -ne $baseline.upstreamCommit) {
        throw "当前源码不在已锁定的 $($baseline.upstreamTag) 基线上，请先核对基线。"
    }
    $rustup = Join-Path $env:CARGO_HOME 'bin\rustup.exe'
    if (-not (Test-Path -LiteralPath $rustup)) { throw '请先执行 -Action Install 安装项目工具链。' }
    Invoke-Checked $rustup @('run', $baseline.rustToolchain, 'rustc', '--version', '--verbose')
    $targets = & $rustup run $baseline.rustToolchain rustc --print target-list
    if ($LASTEXITCODE -ne 0 -or $baseline.rustTarget -notin $targets) { throw '工具链没有提供 Win7 target。' }
    $sysroot = & $rustup run $baseline.rustToolchain rustc --print sysroot
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath (Join-Path $sysroot 'lib\rustlib\src\rust\library\std\Cargo.toml'))) {
        throw '缺少 rust-src，不能构建 Win7 标准库。'
    }
    Import-MsvcEnvironment
    if ($Action -eq 'TuiTest') {
        # 此处是构建机的纯逻辑测试，不冒充 Win7 console 或完整 TUI 实机验证。
        $logRoot = Join-Path $outputRoot 'logs'
        New-Item -ItemType Directory -Force -Path $logRoot | Out-Null
        $testExecutable = Join-Path $logRoot 'tui-console-mode-tests.exe'
        Invoke-Checked $rustup @('run', $baseline.rustToolchain, 'rustc', '--edition=2024', '--test',
            (Join-Path $PSScriptRoot 'tests\tui_console.rs'), '-o', $testExecutable)
        & $testExecutable --test-threads=1 2>&1 | Tee-Object -FilePath (Join-Path $logRoot 'tui-console-mode-tests.txt')
        if ($LASTEXITCODE -ne 0) { throw '终端模式纯逻辑测试失败。' }
        return
    }
    # windows_x86_64_msvc 0.48.5 的 build.rs 只认 pc/uwp，Win7 使用相同的 x64 MSVC 导入库。
    # 目录由 Cargo 解包生成；补充链接器搜索路径，不替换锁定依赖或修改缓存源码。
    $legacyWindowsLibrary = Join-Path $env:CARGO_HOME 'registry\src\index.crates.io-1949cf8c6b5b557f\windows_x86_64_msvc-0.48.5\lib'
    $env:LIB = "$legacyWindowsLibrary;$env:LIB"
    Write-Host "源码基线: $currentCommit"
    Write-Host "编译目标: $($baseline.rustTarget)"
    if ($Action -eq 'Check') { return }

    # Win7 没有预编译标准库，沿用 DSH 的固定工具链 + build-std 路线。
    $env:RUSTC_BOOTSTRAP = '1'
    $env:RUSTFLAGS = '-C target-feature=+crt-static -C link-arg=/STACK:8388608 -C link-arg=/SUBSYSTEM:CONSOLE,6.01'
    $env:CFLAGS_x86_64_win7_windows_msvc = "-DCURL_ENABLE_NTLM /experimental:deterministic /pathmap:$projectRoot=/src/codex"
    $env:CARGO_PROFILE_DEV_DEBUG = '0'
    $env:CARGO_PROFILE_RELEASE_DEBUG = '0'
    $env:CARGO_TARGET_DIR = Join-Path $outputRoot 'target'
    $rustFlags = $env:RUSTFLAGS.Split(' ')
    $pathMappings = [ordered]@{}
    $pathMappings[$projectRoot] = '/src/codex'
    $pathMappings[$sysroot] = '/src/rust'
    $pathMappings[$env:CARGO_HOME.TrimEnd('\', '/')] = '/src/cargo'
    $pathMappings[$env:CARGO_TARGET_DIR] = '/build/codex'
    foreach ($entry in $pathMappings.GetEnumerator()) {
        $rustFlags += "--remap-path-prefix=$($entry.Key)=$($entry.Value)"
        $rustFlags += "--remap-path-prefix=$($entry.Key.Replace('\', '/'))=$($entry.Value)"
    }
    $env:CARGO_ENCODED_RUSTFLAGS = $rustFlags -join [char]31
    if ($Action -in @('V8Test', 'CodeMode', 'CodeModeTest')) {
        # 校验上游沙箱版库及匹配绑定，仅替换 Win7 缺失的强随机数对象；实机结果另行记录。
        $v8Json = & python.exe (Join-Path $PSScriptRoot 'prepare-v8.py')
        if ($LASTEXITCODE -ne 0) { throw '准备上游 V8 沙箱依赖失败。' }
        $v8 = $v8Json | ConvertFrom-Json
        $env:RUSTY_V8_ARCHIVE = $v8.archive.path
        $env:RUSTY_V8_ARCHIVE_SHA256 = $v8.archive.sha256
        $env:RUSTY_V8_SRC_BINDING_PATH = $v8.binding.path
        $env:V8_FROM_SOURCE = 'false'
        New-Item -ItemType Directory -Force -Path (Join-Path $outputRoot 'logs') | Out-Null
        $v8Json | Set-Content -LiteralPath (Join-Path $outputRoot 'logs\v8-input-artifacts.json')
    }
    # 依赖只取锁定 commit，避免为 V8/Chromium 下载完整历史；不影响上游仓库历史。
    $cargoCommand = if ($Action -in @('PtyTest', 'ComTest', 'SandboxTest', 'ProcessTest', 'TokenTest', 'WinptyTest', 'FileSystemTest', 'UdsTest', 'V8Test', 'CodeModeTest')) { 'test' } else { 'build' }
    $cargoArguments = @($cargoCommand, '--target', $baseline.rustTarget, '-Z', 'build-std=std,panic_abort', '-Z', 'git=shallow-deps', '--jobs', "$Jobs")
    # In the debug-profile deliverable, embed age's translations instead of resolving the build machine's source directory at run time.
    $cargoArguments += @('--config', 'profile.dev.package.age.debug-assertions=false',
        '--config', 'profile.dev.package.rust-embed.debug-assertions=false')
    if ($Action -eq 'Probe') {
        $cargoArguments += @('--manifest-path', (Join-Path $PSScriptRoot 'probe\Cargo.toml'))
    } elseif ($Action -eq 'ComTest') {
        $cargoArguments += @('--manifest-path', (Join-Path $PSScriptRoot 'vendor\windows-link\Cargo.toml'),
            '--tests', '--', '--test-threads=1')
    } elseif ($Action -eq 'SandboxTest') {
        $cargoArguments += @('--locked', '--manifest-path', (Join-Path $projectRoot 'codex-rs\Cargo.toml'),
            '-p', 'codex-windows-sandbox', '--lib', 'package_api::tests', '--', '--test-threads=1')
    } elseif ($Action -eq 'ProcessTest') {
        # 只验证进程创建、句柄继承和失败回收，不运行安装、账户和服务测试。
        $cargoArguments += @('--locked', '--manifest-path', (Join-Path $projectRoot 'codex-rs\Cargo.toml'),
            '-p', 'codex-windows-sandbox', '--lib', 'process::win7::tests', '--', '--test-threads=1')
    } elseif ($Action -eq 'TokenTest') {
        # 验证 SID 与跨登录对象权限，不触发账户或服务安装。
        $cargoArguments += @('--locked', '--manifest-path', (Join-Path $projectRoot 'codex-rs\Cargo.toml'),
            '-p', 'codex-windows-sandbox', '--lib', 'token::tests', '--', '--test-threads=1')
    } elseif ($Action -eq 'WinptyTest') {
        # 只运行 winpty 单元项；真实隔离/交互测试必须显式指定 VM 目录并 --ignored。
        $cargoArguments += @('--locked', '--manifest-path', (Join-Path $projectRoot 'codex-rs\Cargo.toml'),
            '-p', 'codex-utils-pty', '-p', 'codex-windows-sandbox', '--lib', 'winpty', '--', '--test-threads=1')
    } elseif ($Action -eq 'FileSystemTest') {
        # 只跑安全文件打开测试；同一测试库随后在 Win7 实机验证，不能改成跟随链接。
        $cargoArguments += @('--locked', '--manifest-path', (Join-Path $projectRoot 'codex-rs\Cargo.toml'),
            '-p', 'codex-exec-server', '--lib', 'no_follow::', '--', '--test-threads=1')
    } elseif ($Action -eq 'PtyTest') {
        # 仅运行动态入口与旧系统错误路径的单元测试，不扩展到完整终端集成测试。
        $cargoArguments += @('--locked', '--manifest-path', (Join-Path $projectRoot 'codex-rs\Cargo.toml'),
            '-p', 'codex-utils-pty', '--lib', 'win::psuedocon::tests', '--', '--test-threads=1')
    } elseif ($Action -eq 'UdsTest') {
        # 主机运行现有套接字与新管道测试，生成的测试程序可在 Win7 复跑。
        # ACL 断言启动 Windows PowerShell，给它使用自己的内置模块路径。
        $env:PSModulePath = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\Modules'
        $cargoArguments += @('--locked', '--manifest-path', (Join-Path $projectRoot 'codex-rs\Cargo.toml'),
            '-p', 'codex-uds', '--lib', '--', '--test-threads=1')
    } elseif ($Action -eq 'V8Test') {
        # 先运行上游已有的沙箱、绑定布局、GC 与 JS 验证；随后另在 VM 运行同一测试库。
        $cargoArguments += @('--locked', '--manifest-path', (Join-Path $projectRoot 'codex-rs\Cargo.toml'),
            '-p', 'codex-v8-poc', '--features', 'sandbox', '--lib', '--', '--test-threads=1')
    } elseif ($Action -eq 'CodeModeTest') {
        $cargoArguments += @('--locked', '--manifest-path', (Join-Path $projectRoot 'codex-rs\Cargo.toml'),
            '-p', 'codex-code-mode-runtime', '--lib', '--no-run')
    } elseif ($Action -eq 'CodeMode') {
        $cargoArguments += @('--locked', '--manifest-path', (Join-Path $projectRoot 'codex-rs\Cargo.toml'),
            '-p', 'codex-code-mode-host', '--bin', 'codex-code-mode-host')
    } else {
        # 发布独立执行器的正式 CLI。app-server 的 exec-server 二进制只用于集成测试。
        # 安装包需要 SCM 服务、受限 runner 和现有沙箱配置工具。
        $cargoArguments += @('--locked', '--manifest-path', (Join-Path $projectRoot 'codex-rs\Cargo.toml'),
            '-p', 'codex-cli', '--bin', 'codex',
            '-p', 'codex-app-server', '--bin', 'codex-app-server',
            '-p', 'codex-exec-server-cli', '--bin', 'codex-exec-server',
            '-p', 'codex-windows-sandbox-service', '--bin', 'codex-windows-sandbox-service',
            '-p', 'codex-windows-sandbox', '--bin', 'codex-command-runner', '--bin', 'codex-windows-sandbox-setup')
    }
    $logRoot = Join-Path $outputRoot 'logs'
    New-Item -ItemType Directory -Force -Path $logRoot | Out-Null
    $logPath = Join-Path $logRoot "$($Action.ToLowerInvariant())-$(Get-Date -Format 'yyyyMMdd-HHmmss').log"
    Push-Location (Join-Path $projectRoot 'codex-rs')
    try {
        & $rustup run $baseline.rustToolchain cargo @cargoArguments 2>&1 | Tee-Object -FilePath $logPath
        if ($LASTEXITCODE -ne 0) { throw "编译失败，日志：$logPath" }
        if ($Action -eq 'WinptyTest') {
            # 测试使用相同源码重建的实际辅助程序，不能混用上一次构建的 helper。
            $helperArguments = @('build', '--target', $baseline.rustTarget, '-Z', 'build-std=std,panic_abort', '-Z', 'git=shallow-deps', '--jobs', "$Jobs", '--locked', '-p', 'codex-windows-sandbox', '--bin', 'codex-command-runner', '--bin', 'codex-windows-sandbox-setup')
            & $rustup run $baseline.rustToolchain cargo @helperArguments 2>&1 | Tee-Object -FilePath $logPath -Append
            if ($LASTEXITCODE -ne 0) { throw "PTY helper 编译失败，日志：$logPath" }
        }
    } finally { Pop-Location }
    if ($Action -in @('Backend', 'WinptyTest')) { Copy-WinptyRuntime }
    if ($Action -eq 'Probe') {
        $probe = Join-Path $env:CARGO_TARGET_DIR "$($baseline.rustTarget)\debug\codex-win7-probe.exe"
        $probeOutput = & $probe 2>&1
        $probeExitCode = $LASTEXITCODE
        $probeOutput | ForEach-Object { Write-Host $_ }
        # 静态导入与运行记录分开保存；没有 Win7 导出表时不能声称导入检查全部通过。
        $importsPath = Join-Path $logRoot 'probe-imports.txt'
        $headersPath = Join-Path $logRoot 'probe-headers.txt'
        & dumpbin.exe /nologo /imports $probe | Set-Content -LiteralPath $importsPath
        if ($LASTEXITCODE -ne 0) { throw '探针导入表读取失败。' }
        & dumpbin.exe /nologo /headers $probe | Set-Content -LiteralPath $headersPath
        if ($LASTEXITCODE -ne 0) { throw '探针 PE 头读取失败。' }
        [ordered]@{
            upstreamCommit = $currentCommit
            rustToolchain = $baseline.rustToolchain
            rustTarget = $baseline.rustTarget
            executable = $probe
            sha256 = (Get-FileHash -LiteralPath $probe -Algorithm SHA256).Hash.ToLowerInvariant()
            checkedAt = [DateTimeOffset]::Now.ToString('o')
            hostWindowsVersion = [Environment]::OSVersion.Version.ToString()
            hostExitCode = $probeExitCode
            hostOutput = @($probeOutput | ForEach-Object { "$_" })
            win7RuntimeVerified = $false
            importsReport = $importsPath
            headersReport = $headersPath
            buildLog = $logPath
        } | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $logRoot 'probe-result.json')
        if ($probeExitCode -ne 0) { throw "探针运行失败，退出码：$probeExitCode" }
        Write-Host '以上仅是构建主机上的启动检查，Win7 实机结果必须另外记录。'
    }
} finally {
    if ($temporaryDrive) {
        & subst.exe $temporaryDrive /D
        if ($LASTEXITCODE -ne 0) { Write-Warning "未能撤销临时盘符 $temporaryDrive，请手动检查。" }
    }
    # 恢复调用方环境，避免 target、代理或编译参数影响其他项目。
    foreach ($entry in @(Get-ChildItem Env:)) {
        if (-not $originalEnvironment.ContainsKey($entry.Name)) {
            # 新版 .NET 可能把 null 留成空字符串，Cargo 会尝试解析这个空值。
            Remove-Item -LiteralPath ('Env:' + $entry.Name)
        }
    }
    foreach ($name in $originalEnvironment.Keys) {
        [Environment]::SetEnvironmentVariable($name, $originalEnvironment[$name], 'Process')
    }
}
