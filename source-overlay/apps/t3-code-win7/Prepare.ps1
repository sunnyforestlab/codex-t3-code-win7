[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$DshBaseline,
    [string]$Installer,
    [string]$SevenZip = 'C:\Program Files\7-Zip\7z.exe',
    [string]$AsarModule,
    [Parameter(Mandatory)][string]$DshImportPatch,
    [string]$CodexBin,
    [string]$Win7ChromiumArchive,
    [string]$Net35WindowsDirectory = $env:WINDIR,
    [switch]$Zip
)

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$cache = Join-Path $root 'build/t3-code-win7'
$baseline = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'baseline.json') -Raw | ConvertFrom-Json
$version = $baseline.upstreamTag -replace '^v', ''
$commit = $baseline.upstreamCommit
$installerSha = $baseline.installerSha256
# 在提取大体积 GUI 之前核对后端组件，缺件时不生成看似可交付的半包。
if ($CodexBin) {
    $null = & (Join-Path $root 'scripts/win7/Copy-Backend.ps1') -Source $CodexBin -VerifyOnly
}
if ($Win7ChromiumArchive) {
    if (!$CodexBin) { throw '随包 Chromium 需要启用 T3 服务端兼容补丁，请指定 -CodexBin。' }
    $Win7ChromiumArchive = (Resolve-Path -LiteralPath $Win7ChromiumArchive).Path
    if ((Get-FileHash -LiteralPath $Win7ChromiumArchive).Hash -ine $baseline.win7Chromium.archiveSha256) {
        throw 'Win7 Chromium 归档与锁定的摘要不符。'
    }
}
if (-not $Installer) { $Installer = Join-Path $cache "T3-Code-$version-x64.exe" }
if (-not $AsarModule) { $AsarModule = Join-Path $cache 'asar-tool/node_modules/@electron/asar/lib/asar.js' }
$AsarModule = (Resolve-Path -LiteralPath $AsarModule).Path

if ((Get-FileHash -LiteralPath $Installer -Algorithm SHA256).Hash -ne $installerSha) {
    throw 'T3 Code 安装包与锁定的发布摘要不符。'
}
$resourceMonitor = & (Join-Path $PSScriptRoot 'BuildResourceMonitor.ps1')

# 从官方安装包提取应用负载。采用新工作目录，失败时保留证据供排查。
$run = Join-Path $cache ('stage-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff'))
$nsis = Join-Path $run 'nsis'
$app = Join-Path $run 'T3 Code Win7'
$resources = Join-Path $app 'resources'
New-Item -ItemType Directory -Path $app, $resources | Out-Null
& $SevenZip x $Installer '-i!$PLUGINSDIR\app-64.7z' "-o$nsis" -bso0
if ($LASTEXITCODE -ne 0) { throw "提取 T3 安装包失败，7-Zip 返回 $LASTEXITCODE。" }

# 保留上游桌面和服务端归档以及对应的外置依赖，首版无需更新器和 WSL 载荷。
$payload = Join-Path $nsis '$PLUGINSDIR/app-64.7z'
& $SevenZip x $payload '-i!resources/*' '-x!resources/app-update.yml' '-x!resources/elevate.exe' '-x!resources/wsl-runtime.tar.gz*' "-o$app" -bso0
if ($LASTEXITCODE -ne 0) { throw "解压 T3 应用负载失败，7-Zip 返回 $LASTEXITCODE。" }
foreach ($name in @('app.asar', 'server.asar')) {
    if (-not (Test-Path -LiteralPath (Join-Path $resources $name) -PathType Leaf)) { throw "T3 应用负载缺少 $name。" }
}
# 重打桌面归档时保留原包所有外置文件条目，修复 Win 7 Electron 读取静态资源的方式。
$desktopAsar = Join-Path $resources 'app.asar'
$patchedAsar = Join-Path $run 'patched/app.asar'
& node (Join-Path $PSScriptRoot 'PatchDesktopAssets.mjs') $AsarModule $desktopAsar (Join-Path $run 'desktop-extracted') $patchedAsar $resourceMonitor.file
if ($LASTEXITCODE -ne 0) { throw 'T3 桌面资源兼容补丁失败。' }
Copy-Item -LiteralPath $patchedAsar -Destination $desktopAsar -Force
$externalMonitor = 'app.asar.unpacked/apps/desktop/prod-resources/resource-monitor/t3-resource-monitor.exe'
$externalDestination = Join-Path $resources $externalMonitor
$standaloneDestination = Join-Path $resources 'resource-monitor/t3-resource-monitor.exe'
Copy-Item -LiteralPath (Join-Path (Split-Path -Parent $patchedAsar) $externalMonitor) -Destination $externalDestination -Force
Copy-Item -LiteralPath $resourceMonitor.file -Destination $standaloneDestination -Force
foreach ($destination in @($externalDestination, $standaloneDestination)) {
    if ((Get-FileHash -LiteralPath $destination).Hash -ne $resourceMonitor.sha256) {
        throw "Win7 资源监视器复制后摘要不符：$destination。"
    }
}

# 从不可变归档复制完整运行时，逐个对照 DSH 清单，避免混入普通 Electron 同版本文件。
$dsh = Join-Path $DshBaseline 'DeepSeek Harness'
$manifest = @{}
foreach ($entry in (Get-Content -LiteralPath (Join-Path $DshBaseline 'sha256_manifest.json') -Raw | ConvertFrom-Json).files) {
    $manifest[$entry.path] = $entry.copy_sha256
}

function Copy-DshFile([string]$RelativePath, [string]$Destination) {
    $source = Join-Path $dsh $RelativePath
    $expected = $manifest["DeepSeek Harness/$RelativePath"]
    if (-not $expected -or (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash -ne $expected) {
        throw "DSH 归档摘要不符或缺少清单记录：$RelativePath"
    }
    New-Item -ItemType Directory -Path (Split-Path -Parent $Destination) -Force | Out-Null
    Copy-Item -LiteralPath $source -Destination $Destination
}

$electronFiles = (Get-ChildItem -LiteralPath $dsh -File | Where-Object {
    $_.Name -match '\.(dll|pak|dat|bin)$' -or $_.Name -in @('version', 'vk_swiftshader_icd.json', 'LICENSE.electron.txt', 'LICENSES.chromium.html')
}).Name
foreach ($name in $electronFiles) { Copy-DshFile $name (Join-Path $app $name) }
Copy-DshFile 'DeepSeek Harness.exe' (Join-Path $app 'T3 Code Win7.exe')
$appIcon = Join-Path $PSScriptRoot 'assets/t3-code-win7.ico'
& (Join-Path $PSScriptRoot 'Set-ApplicationIcon.ps1') -Executable (Join-Path $app 'T3 Code Win7.exe') -Icon $appIcon
foreach ($locale in Get-ChildItem -LiteralPath (Join-Path $dsh 'locales') -File) {
    Copy-DshFile "locales/$($locale.Name)" (Join-Path $app "locales/$($locale.Name)")
}

# ffi-rs 的两份 Win32 x64 模块导入了 Win 7 缺少的地址等待和随机数入口。
# 复用 DSH 的补丁工具和兼容 DLL，并把 DLL 放在各 .node 模块旁供加载器查找。
$ffiPath = 'node_modules/@yuuang/ffi-rs-win32-x64-msvc/ffi-rs.win32-x64-msvc.node'
$ffiExpected = @{
    app = '5bbc55025efe1f6ddfd328410e25bc7aff51d037c6e8d354054f9d39ec2bba74'
    server = 'b1e38f05ec4e74f71576a26277e45305bae6916b894cb34fbae69c8a6ef451ec'
}
foreach ($part in @('app', 'server')) {
    $ffi = Join-Path $resources "$part.asar.unpacked/$ffiPath"
    if ((Get-FileHash -LiteralPath $ffi -Algorithm SHA256).Hash -ne $ffiExpected[$part]) { throw "T3 $part 的 ffi-rs 与已验证输入不符。" }
    & $DshImportPatch -File $ffi -Out "$ffi.win7" -Rename @{
        'api-ms-win-core-synch-l1-2-0.dll' = 'dshw7.dll'
        'bcryptprimitives.dll' = 'dshw7.dll'
    } | Write-Verbose
    Move-Item -LiteralPath "$ffi.win7" -Destination $ffi -Force
    Copy-DshFile 'resources/app.asar.unpacked/dsh/node_modules/@img/sharp-win32-x64/lib/dshw7.dll' (Join-Path (Split-Path -Parent $ffi) 'dshw7.dll')
}

$pwshPrefix = 'DeepSeek Harness/resources/runtime/pwsh/'
foreach ($name in $manifest.Keys | Where-Object { $_.StartsWith($pwshPrefix, [StringComparison]::Ordinal) }) {
    $relative = $name.Substring('DeepSeek Harness/'.Length)
    Copy-DshFile $relative (Join-Path $app $relative)
}
if (-not (Test-Path -LiteralPath (Join-Path $resources 'runtime/pwsh/pwsh.exe') -PathType Leaf)) {
    throw 'DSH 的 PowerShell 运行时缺失。'
}

$runtimeBin = Join-Path $resources 'runtime/bin'
$dshRipgrep = 'resources/app.asar.unpacked/dsh/node_modules/@vscode/ripgrep-win32-x64/bin/rg.exe'
Copy-DshFile $dshRipgrep (Join-Path $runtimeBin 'rg.exe')

# Electron 的随包 Node 直接运行现有协议转换，无需额外安装 Node 或 npm 依赖。
$modelRuntime = Join-Path $resources 'runtime/model-config'
$modelProxy = Join-Path $resources 'runtime/t3-code-win7-proxy'
New-Item -ItemType Directory -Path $modelRuntime, $modelProxy | Out-Null
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'ModelConfigRuntime.mjs') -Destination $modelRuntime
Copy-Item -LiteralPath (Join-Path $root 'codex-rs/models-manager/models.json') -Destination (Join-Path $modelRuntime 'codex-models.json')
$proxySource = Join-Path $PSScriptRoot '../t3-code-win7-proxy'
foreach ($name in @('proxy.mjs', 'request.mjs', 'stream.mjs', 'LICENSE.OpenCodex')) {
    Copy-Item -LiteralPath (Join-Path $proxySource $name) -Destination $modelProxy
}

$codexHashes = [ordered]@{}
$serverAsar = Join-Path $resources 'server.asar'
$patchedServer = Join-Path $run 'patched/server.asar'
if ($CodexBin) {
    # Codex provider 默认从 PATH 查找 codex，原样使用它已有的 app-server 启动逻辑。
    $copied = & (Join-Path $root 'scripts/win7/Copy-Backend.ps1') -Source $CodexBin -Destination $runtimeBin
    $codexHashes = $copied.files

    # 后台 daemon 用 Codex 自带的安装流程复制整套运行时，并检查标准子目录。
    $runtime = Split-Path -Parent $runtimeBin
    $null = & (Join-Path $PSScriptRoot 'ComputerUse/Build.ps1') -OutputDirectory (Join-Path $runtime 'computer-use') -Net35WindowsDirectory $Net35WindowsDirectory
    $codexResources = Join-Path $runtime 'codex-resources'
    New-Item -ItemType Directory -Path $codexResources | Out-Null
    foreach ($helper in @('codex-command-runner.exe', 'codex-windows-sandbox-setup.exe')) {
        $destination = Join-Path $codexResources $helper
        Copy-Item -LiteralPath (Join-Path $runtimeBin $helper) -Destination $destination
        if ((Get-FileHash -LiteralPath $destination -Algorithm SHA256).Hash -ine $codexHashes[$helper]) {
            throw "Codex 后台服务资源摘要不符：$helper"
        }
    }
    Copy-DshFile $dshRipgrep (Join-Path $runtime 'codex-path/rg.exe')
    $codexBaseline = Get-Content -LiteralPath (Join-Path $root 'scripts/win7/baseline.json') -Raw | ConvertFrom-Json
    $codexVersion = $codexBaseline.upstreamTag -replace '^rust-v', ''
    # 本地兼容构建固定在自身版本，避免启动后被普通 Windows 发布包自动替换。
    [ordered]@{
        layoutVersion = 1
        version = "$codexVersion+win7"
        target = 'x86_64-pc-windows-msvc'
        variant = 'cli'
        entrypoint = 'bin/codex.exe'
        execServer = 'bin/codex-exec-server.exe'
        resourcesDir = 'codex-resources'
        pathDir = 'codex-path'
    } | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $runtime 'codex-package.json') -Encoding utf8NoBOM

    # T3 内置终端与 Codex 共用已校验的 winpty 文件，保留其他 Windows 版本的 node-pty 路径。
    $dshAsarPath = 'resources/app.asar'
    $dshAsar = Join-Path $dsh $dshAsarPath
    $dshAsarSha = $manifest["DeepSeek Harness/$dshAsarPath"]
    if (-not $dshAsarSha -or (Get-FileHash -LiteralPath $dshAsar -Algorithm SHA256).Hash -ne $dshAsarSha) {
        throw 'DSH 适配器所在的归档摘要不符。'
    }
    $terminal = Join-Path $resources 'runtime/terminal'
    # 仅将浏览器补丁装入包含固定 Chromium 运行时的测试包。
    $serverPatchArgs = @($AsarModule, $serverAsar, (Join-Path $run 'server-extracted'), $patchedServer, $dshAsar, $terminal)
    if ($Win7ChromiumArchive) { $serverPatchArgs += '--with-win7-chromium' }
    & node (Join-Path $PSScriptRoot 'PatchServerTerminal.mjs') @serverPatchArgs
    if ($LASTEXITCODE -ne 0) { throw 'T3 服务端兼容补丁失败。' }
    foreach ($helper in @('QueryScheduledTask.vbs', 'LaunchT3Service.ps1')) {
        Copy-Item -LiteralPath (Join-Path $PSScriptRoot $helper) -Destination (Join-Path $resources 'runtime')
    }
    $koffiNative = 'node_modules/@koromix/koffi-win32-x64/win32_x64/koffi.node'
    Copy-DshFile "resources/app.asar.unpacked/dsh/$koffiNative" (Join-Path $terminal $koffiNative)
    $dshLicense = Join-Path (Split-Path -Parent $DshImportPatch) '../LICENSE'
    if ((Get-FileHash -LiteralPath $dshLicense -Algorithm SHA256).Hash -ne '10e95828157f0458a53994c28b18df709c9215526eecd93ab491e5f0cafa74a6') {
        throw 'DSH winpty 适配器许可证与锁定文本不符。'
    }
    Copy-Item -LiteralPath $dshLicense -Destination (Join-Path $terminal 'LICENSE.dsh-win7')
} else {
    & node (Join-Path $PSScriptRoot 'PatchWorkspaceSearch.mjs') $AsarModule $serverAsar (Join-Path $run 'server-extracted') $patchedServer
    if ($LASTEXITCODE -ne 0) { throw 'T3 搜索兼容补丁失败。' }
}
Copy-Item -LiteralPath $patchedServer -Destination $serverAsar -Force

if ($Win7ChromiumArchive) {
    # 解压已锁定的完整 Chromium 发布树，保留 EXE、版本目录和其相邻依赖。
    $browserRoot = Join-Path $resources 'runtime/chromium'
    & $SevenZip x $Win7ChromiumArchive "-o$browserRoot" -bso0
    $browserExit = $LASTEXITCODE
    $chrome = Join-Path $browserRoot 'Chrome-bin'
    if ($browserExit -ne 0 -or !(Test-Path -LiteralPath (Join-Path $chrome 'chrome.exe') -PathType Leaf) -or
        !(Test-Path -LiteralPath (Join-Path $chrome "$($baseline.win7Chromium.version)/chrome.dll") -PathType Leaf)) {
        throw "解压 Win7 Chromium 发布树失败，7-Zip 返回 $browserExit。"
    }
}

# 搜索库沿用固定版本的 C 接口，放在 ffi-rs 可直接加载的 ASAR 外置目录中。
$workspaceSearch = & (Join-Path $PSScriptRoot 'BuildWorkspaceSearch.ps1')
$searchDir = Join-Path $resources 'server.asar.unpacked/node_modules/@ff-labs/fff-bin-win32-x64'
Copy-Item -LiteralPath $workspaceSearch.file -Destination (Join-Path $searchDir 'fff_c.dll') -Force
Copy-Item -LiteralPath $workspaceSearch.license -Destination (Join-Path $searchDir 'LICENSE.fff')
if ((Get-FileHash -LiteralPath (Join-Path $searchDir 'fff_c.dll') -Algorithm SHA256).Hash -ne $workspaceSearch.sha256) {
    throw 'Win7 搜索库复制后摘要不符。'
}

# Win 7 的 cmd.exe 按本地代码页解析批处理，按 ASCII 和 CRLF 写入启动器。
foreach ($name in @('Launch.cmd', 'T3.cmd')) {
    $launcher = (Get-Content -LiteralPath (Join-Path $PSScriptRoot $name) -Raw) -replace '\r?\n', "`r`n"
    [IO.File]::WriteAllText((Join-Path $app $name), $launcher, [Text.Encoding]::ASCII)
}
& (Join-Path $PSScriptRoot 'Build-DesktopLauncher.ps1') -Output (Join-Path $app 'T3 Code Launcher.exe') | Out-Host
[ordered]@{
    t3Version = $version
    t3Commit = $commit
    installerSha256 = $installerSha
    dshBaseline = (Resolve-Path -LiteralPath $DshBaseline).Path
    codexSha256 = $codexHashes
    win7Chromium = if ($Win7ChromiumArchive) { $baseline.win7Chromium } else { $null }
    workspaceSearch = @{ commit = $workspaceSearch.sourceCommit; sha256 = $workspaceSearch.sha256 }
    resourceMonitor = @{ commit = $resourceMonitor.sourceCommit; sha256 = $resourceMonitor.sha256 }
} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $run 'inputs.json') -Encoding utf8
if ($Zip) {
    $archive = Join-Path $run "T3-Code-$version-Win7-x64-test.zip"
    Push-Location -LiteralPath $app
    try {
        & $SevenZip a -tzip -mx=3 $archive '.\*' -bso0
        if ($LASTEXITCODE -ne 0) { throw '生成便携测试 ZIP 失败。' }
    } finally { Pop-Location }
    & $SevenZip t $archive -bso0
    if ($LASTEXITCODE -ne 0) { throw '便携测试 ZIP 完整性检查失败。' }
    Get-FileHash -LiteralPath $archive -Algorithm SHA256
} else {
    $app
}
