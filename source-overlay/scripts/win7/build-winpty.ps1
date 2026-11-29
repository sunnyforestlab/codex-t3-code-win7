#requires -Version 7.0
[CmdletBinding()]
param([string] $Proxy = '')

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$vendorRoot = Join-Path $PSScriptRoot 'vendor\winpty'
$baseline = Get-Content -LiteralPath (Join-Path $vendorRoot 'baseline.json') -Raw | ConvertFrom-Json
$outputRoot = Join-Path $projectRoot 'build\win7\winpty'
$downloads = Join-Path $projectRoot 'build\win7\downloads'
$originalEnvironment = @{}
Get-ChildItem Env: | ForEach-Object { $originalEnvironment[$_.Name] = $_.Value }

try {
    New-Item -ItemType Directory -Force -Path $outputRoot, $downloads | Out-Null
    $archive = Join-Path $downloads "winpty-$($baseline.commit.Substring(0, 8)).zip"
    if (-not (Test-Path -LiteralPath $archive)) {
        $arguments = @('--fail', '--location', '--connect-timeout', '20', '--max-time', '180', '--output', $archive)
        if ($Proxy) { $arguments += @('--proxy', $Proxy) }
        & curl.exe @arguments $baseline.archiveUrl
        if ($LASTEXITCODE -ne 0) { throw 'winpty 源码下载失败。' }
    }
    if ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ine $baseline.archiveSha256) {
        throw 'winpty 源码压缩包摘要不符合锁定基线。'
    }
    $sourceRoot = Join-Path $outputRoot "source\winpty-$($baseline.commit)"
    if (-not (Test-Path -LiteralPath $sourceRoot)) {
        Expand-Archive -LiteralPath $archive -DestinationPath (Join-Path $outputRoot 'source')
    }
    $patch = Join-Path $vendorRoot 'restricted-pipes.patch'
    $agentPatch = Join-Path $vendorRoot 'agent-job.patch'
    $targetPatch = Join-Path $vendorRoot 'target-suspended.patch'
    $sourceRelative = [IO.Path]::GetRelativePath($projectRoot, $sourceRoot).Replace('\', '/')
    # 从仓库根目录应用定向补丁，避免 git 在子目录静默跳过所有路径。
    Push-Location $projectRoot
    try {
        foreach ($currentPatch in @($patch, $agentPatch, $targetPatch)) {
            & git -c core.autocrlf=false apply --reverse --check "--directory=$sourceRelative" $currentPatch 2>$null
            if ($LASTEXITCODE -ne 0) {
                & git -c core.autocrlf=false apply --check "--directory=$sourceRelative" $currentPatch
                if ($LASTEXITCODE -ne 0) { throw "winpty 补丁与源码基线不匹配：$currentPatch" }
                & git -c core.autocrlf=false apply "--directory=$sourceRelative" $currentPatch
                if ($LASTEXITCODE -ne 0) { throw "winpty 补丁应用失败：$currentPatch" }
            }
        }
    } finally { Pop-Location }
    $security = Join-Path $sourceRoot 'src\shared\WindowsSecurity.cc'
    # 仓库属性可能将 Git 输出转成 CRLF；源码校验统一为 UTF-8/LF，不改变内容。
    $securityBytes = [Text.Encoding]::UTF8.GetBytes([IO.File]::ReadAllText($security).Replace("`r`n", "`n"))
    $algorithm = [Security.Cryptography.SHA256]::Create()
    try { $securityHash = [BitConverter]::ToString($algorithm.ComputeHash($securityBytes)).Replace('-', '').ToLowerInvariant() }
    finally { $algorithm.Dispose() }
    if ($securityHash -ne $baseline.patchedSecurityLfSha256) {
        throw 'winpty 补丁后的源码摘要不匹配，拒绝编译。'
    }
    foreach ($entry in $baseline.patchedAgentLfSha256.PSObject.Properties) {
        $bytes = [Text.Encoding]::UTF8.GetBytes([IO.File]::ReadAllText((Join-Path $sourceRoot $entry.Name)).Replace("`r`n", "`n"))
        $hash = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($bytes)).ToLowerInvariant()
        if ($hash -ne $entry.Value) { throw "winpty agent 启动补丁源码摘要不匹配：$($entry.Name)" }
    }

    $vswhere = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio\Installer\vswhere.exe'
    $installation = & $vswhere -latest -version '[16.0,17.0)' -products '*' -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
    if ($LASTEXITCODE -ne 0 -or -not $installation) { throw '缺少 VS 2019 x64 C++ 构建工具。' }
    $developerScript = Join-Path $installation 'Common7\Tools\VsDevCmd.bat'
    $environment = & $env:ComSpec /d /s /c "`"`"$developerScript`" -arch=x64 -host_arch=x64 -vcvars_ver=14.29 >nul && set`""
    if ($LASTEXITCODE -ne 0) { throw '初始化 MSVC 14.29 编译环境失败。' }
    foreach ($entry in $environment) {
        if ($entry -match '^([^=]+)=(.*)$') {
            [Environment]::SetEnvironmentVariable($Matches[1], $Matches[2], 'Process')
        }
    }
    $source = Join-Path $sourceRoot 'src'
    $bin = Join-Path $outputRoot 'bin'
    $gen = Join-Path $source 'gen'
    $logs = Join-Path $projectRoot 'build\win7\logs'
    New-Item -ItemType Directory -Force -Path $bin, $gen, $logs | Out-Null
    $log = Join-Path $logs "winpty-$(Get-Date -Format 'yyyyMMdd-HHmmss').log"
    $version = (Get-Content -LiteralPath (Join-Path $sourceRoot 'VERSION.txt') -Raw).Trim()
    if ($version -ne $baseline.version) { throw 'winpty 版本号与锁定基线不符。' }
    @("const char GenVersion_Version[] = `"$version`";", "const char GenVersion_Commit[] = `"$($baseline.commit)+codex-win7-pipes-job-suspended`";") |
        Set-Content -LiteralPath (Join-Path $gen 'GenVersion.h') -Encoding ascii
    $project = Get-Content -LiteralPath (Join-Path $source 'winpty.gyp') -Raw
    $targets = [regex]::Matches($project, "(?s)'target_name'\s*:\s*'([^']+)'.*?'sources'\s*:\s*\[(.*?)\]")
    $built = @()
    # 仅读取上游的精确源文件清单；不调用旧 GYP，也不自动下载其他构建依赖。
    foreach ($target in $targets) {
        $name = $target.Groups[1].Value
        if ($name -notin @('winpty-agent', 'winpty')) { continue }
        $objects = Join-Path $outputRoot "obj\$name"
        New-Item -ItemType Directory -Force -Path $objects | Out-Null
        $sources = @([regex]::Matches($target.Groups[2].Value, "'([^']+\.cc)'") | ForEach-Object { $_.Groups[1].Value })
        if ($sources.Count -eq 0) { throw "上游未提供 $name 的源码清单。" }
        # 静态 CRT 与 Win7 子系统版本，不改变系统 PATH 或 DSH 黄金样本。
        $arguments = @('/nologo', '/std:c++14', '/utf-8', '/EHsc', '/O2', '/MT', '/DUNICODE', '/D_UNICODE', '/DNOMINMAX', '/D_WIN32_WINNT=0x0601', '/DWINVER=0x0601', '/Iinclude', '/Igen', "/Fo$objects\", '/experimental:deterministic', "/pathmap:$source=/src/winpty")
        if ($name -eq 'winpty') {
            $arguments += @('/LD', '/DCOMPILING_WINPTY_DLL', "/Fe$bin\winpty.dll")
            $artifact = Join-Path $bin 'winpty.dll'
        } else {
            $arguments += @('/DWINPTY_AGENT_ASSERT', "/Fe$bin\winpty-agent.exe")
            $artifact = Join-Path $bin 'winpty-agent.exe'
        }
        $arguments += $sources
        $arguments += @('/link', '/SUBSYSTEM:CONSOLE,6.01', 'advapi32.lib', 'user32.lib', 'shell32.lib')
        Push-Location -LiteralPath $source
        try {
            & cl.exe @arguments 2>&1 | Tee-Object -FilePath $log -Append
            if ($LASTEXITCODE -ne 0) { throw "$name 编译失败，日志：$log" }
        } finally { Pop-Location }
        & dumpbin.exe /nologo /imports $artifact | Set-Content -LiteralPath (Join-Path $logs "$name-local-imports.txt")
        if ($LASTEXITCODE -ne 0) { throw "$name 导入表读取失败。" }
        $built += [ordered]@{ file = $artifact; sha256 = (Get-FileHash -LiteralPath $artifact -Algorithm SHA256).Hash.ToLowerInvariant() }
    }
    if ($built.Count -ne 2) { throw 'winpty DLL/agent 没有全部构建。' }
    [ordered]@{
        sourceCommit = $baseline.commit
        archiveSha256 = $baseline.archiveSha256
        patchSha256 = (Get-FileHash -LiteralPath $patch -Algorithm SHA256).Hash.ToLowerInvariant()
        agentPatchSha256 = (Get-FileHash -LiteralPath $agentPatch -Algorithm SHA256).Hash.ToLowerInvariant()
        targetPatchSha256 = (Get-FileHash -LiteralPath $targetPatch -Algorithm SHA256).Hash.ToLowerInvariant()
        buildScriptSha256 = (Get-FileHash -LiteralPath $PSCommandPath -Algorithm SHA256).Hash.ToLowerInvariant()
        patchedAgentLfSha256 = $baseline.patchedAgentLfSha256
        compiler = (Get-Item (Get-Command cl.exe).Source).VersionInfo.FileVersion
        builtAt = [DateTimeOffset]::Now.ToString('o')
        artifacts = $built
        buildLog = $log
        win7RuntimeVerified = $false
    } | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $logs 'winpty-build-result.json')
    Write-Host '仅完成 winpty 依赖构建；仍需对照实际产物摘要做 VM 验证。'
} finally {
    foreach ($entry in @(Get-ChildItem Env:)) {
        if (-not $originalEnvironment.ContainsKey($entry.Name)) {
            [Environment]::SetEnvironmentVariable($entry.Name, $null, 'Process')
        }
    }
    foreach ($name in $originalEnvironment.Keys) {
        [Environment]::SetEnvironmentVariable($name, $originalEnvironment[$name], 'Process')
    }
}
