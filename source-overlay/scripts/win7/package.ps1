[CmdletBinding()]
param(
    [ValidateRange(1, 64)][int]$Jobs = 8,
    [switch]$SkipBuild,
    [switch]$Zip,
    [Parameter(Mandatory)][string]$DshBaseline,
    [string]$Installer,
    [string]$SevenZip,
    [string]$AsarModule,
    [Parameter(Mandatory)][string]$DshImportPatch,
    [string]$Win7ChromiumArchive,
    [string]$Net35WindowsDirectory
)
$ErrorActionPreference = 'Stop'
$root = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
if (-not $SkipBuild) {
    # GUI 和 CLI 共用本仓库的固定后端，不另复制一份 Rust 源码或弱化默认模型工具。
    & (Join-Path $PSScriptRoot 'build.ps1') -Action Backend -Jobs $Jobs
    & (Join-Path $PSScriptRoot 'build.ps1') -Action CodeMode -Jobs $Jobs
}
$arguments = @{
    CodexBin = Join-Path $root 'build/win7/target/x86_64-win7-windows-msvc/debug'
    Zip = $Zip
}
foreach ($name in @('DshBaseline', 'Installer', 'SevenZip', 'AsarModule', 'DshImportPatch', 'Win7ChromiumArchive', 'Net35WindowsDirectory')) {
    $value = Get-Variable -Name $name -ValueOnly
    if ($value) { $arguments[$name] = $value }
}
& (Join-Path $root 'apps/t3-code-win7/Prepare.ps1') @arguments
