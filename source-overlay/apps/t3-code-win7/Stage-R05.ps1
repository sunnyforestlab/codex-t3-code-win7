[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$BaseZip,
    [Parameter(Mandatory)][string]$BaseInputs,
    [Parameter(Mandatory)][string]$ResourceMonitor,
    [Parameter(Mandatory)][string]$DesktopAsar,
    [Parameter(Mandatory)][string]$MakeNsis,
    [Parameter(Mandatory)][string]$SevenZip,
    [Parameter(Mandatory)][string]$OutputRoot
)

$ErrorActionPreference = 'Stop'
$BaseZip = (Resolve-Path -LiteralPath $BaseZip).Path
$ResourceMonitor = (Resolve-Path -LiteralPath $ResourceMonitor).Path
$DesktopAsar = (Resolve-Path -LiteralPath $DesktopAsar).Path
$MakeNsis = (Resolve-Path -LiteralPath $MakeNsis).Path
$SevenZip = (Resolve-Path -LiteralPath $SevenZip).Path
$monitorHash = '516f19bf8b5cd28cd49789fbfe86b88226589c4753a62938734e4ce906c42c0b'
$pins = [ordered]@{
    BaseZip = '260292f544826a983f783fe5b0a51b81acf4cf04a921eeaeeaac67c10c0d31af'
    ResourceMonitor = $monitorHash
    DesktopAsar = 'd3d1fcbbd2c91f36eb1aaee08d9e78d8df14337ea267d1b67dcbfa841c1fa387'
    MakeNsis = 'f2b2b7726ac0d4e720dff52bfca11a5518d550fc75ed34a48dc47921527293f0'
}
foreach ($name in $pins.Keys) {
    $file = Get-Variable -Name $name -ValueOnly
    if ((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -ine $pins[$name]) {
        throw "$name SHA-256 不符。"
    }
}

$baseline = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'baseline.json') -Raw | ConvertFrom-Json
$base = Get-Content -LiteralPath $BaseInputs -Raw | ConvertFrom-Json -AsHashtable
$version = $baseline.upstreamTag -replace '^v', ''
if ($base.t3Version -ne $version -or $base.t3Commit -ne $baseline.upstreamCommit -or
    $base.installerSha256 -ine $baseline.installerSha256) {
    throw 'r04 inputs.json 与固定的 T3 基线不符。'
}
if (Test-Path -LiteralPath $OutputRoot) { throw '请指定新的暂存目录。' }
$OutputRoot = (New-Item -ItemType Directory -Path $OutputRoot).FullName
$overlay = Join-Path $OutputRoot 'overlay'
$entries = [ordered]@{
    'resources/app.asar' = $DesktopAsar
    'resources/resource-monitor/t3-resource-monitor.exe' = $ResourceMonitor
    'resources/app.asar.unpacked/apps/desktop/prod-resources/resource-monitor/t3-resource-monitor.exe' = $ResourceMonitor
}
foreach ($entry in $entries.Keys) {
    $destination = Join-Path $overlay $entry
    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $destination) | Out-Null
    Copy-Item -LiteralPath $entries[$entry] -Destination $destination
}

$inputs = [ordered]@{
    t3Version = $version
    t3Commit = $baseline.upstreamCommit
    installerSha256 = $baseline.installerSha256
    dshBaseline = '0.2.2-rc.1-win7.1'
    codexSha256 = $base.codexSha256
    win7Chromium = $baseline.win7Chromium
    workspaceSearch = $base.workspaceSearch
    resourceMonitor = @{ commit = $baseline.upstreamCommit; sha256 = $monitorHash }
}
$inputs | ConvertTo-Json -Depth 9 | Set-Content -LiteralPath (Join-Path $OutputRoot 'inputs.json') -Encoding utf8NoBOM

$zip = Join-Path $OutputRoot "T3-Code-$version-Win7-x64-r05-portable.zip"
Copy-Item -LiteralPath $BaseZip -Destination $zip
Push-Location -LiteralPath $overlay
try {
    $memberNames = @($entries.Keys)
    & $SevenZip u -tzip -mx=3 $zip @memberNames -bso0
    if ($LASTEXITCODE -ne 0) { throw '便携 ZIP 更新失败。' }
} finally { Pop-Location }
& $SevenZip t $zip -bso0
if ($LASTEXITCODE -ne 0) { throw '便携 ZIP 完整性校验失败。' }

$expected = foreach ($entry in $entries.Keys) { '--changed'; $entry }
& python (Join-Path $PSScriptRoot 'verify-zip.py') $BaseZip $zip (Join-Path $OutputRoot 'zip-delta.json') @expected
if ($LASTEXITCODE -ne 0) { throw '便携 ZIP 的成员差异与 r05 不符。' }

$setup = Join-Path $OutputRoot 'setup'
& (Join-Path $PSScriptRoot 'Build-Installer.ps1') -PortableZip $zip -MakeNsis $MakeNsis -OutputDirectory $setup -SevenZip $SevenZip
$result = Get-Content -LiteralPath (Join-Path $setup 'build-result.json') -Raw | ConvertFrom-Json
& $SevenZip t $result.installer -bso0
if ($LASTEXITCODE -ne 0) { throw 'NSIS 安装包完整性校验失败。' }
$extract = Join-Path $OutputRoot 'installer-extracted'
& $SevenZip x $result.installer "-o$extract" -bso0
if ($LASTEXITCODE -ne 0) { throw '无法提取 NSIS 安装包载荷。' }
& python (Join-Path $PSScriptRoot 'verify-installer.py') $zip $extract (Join-Path $OutputRoot 'installer-payload.json')
if ($LASTEXITCODE -ne 0) { throw 'NSIS 安装包载荷校验失败。' }
$result
