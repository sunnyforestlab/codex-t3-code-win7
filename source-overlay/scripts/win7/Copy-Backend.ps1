[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$Source,
    [string]$Destination,
    [switch]$VerifyOnly
)
$ErrorActionPreference = 'Stop'
$Source = (Resolve-Path -LiteralPath $Source).Path
$files = (Get-Content -LiteralPath (Join-Path $PSScriptRoot 'backend-files.json') -Raw | ConvertFrom-Json).files
$hashes = [ordered]@{}
# 先检查完整输入，再写目标目录；不能只带 CLI 而漏掉默认模型需要的独立 host。
foreach ($relative in $files) {
    $path = Join-Path $Source $relative
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw "Win7 后端组件缺失：$path" }
    $hashes[$relative] = (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant()
}
if (-not $VerifyOnly) {
    if (-not $Destination) { throw '复制后端必须指定目标目录。' }
    New-Item -ItemType Directory -Path $Destination -Force | Out-Null
    foreach ($relative in $files) {
        $target = Join-Path $Destination $relative
        New-Item -ItemType Directory -Path (Split-Path -Parent $target) -Force | Out-Null
        Copy-Item -LiteralPath (Join-Path $Source $relative) -Destination $target -Force
        if ((Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash.ToLowerInvariant() -ne $hashes[$relative]) {
            throw "Win7 后端复制后摘要不符：$relative"
        }
    }
    # 清单只证明随包字节和输入一致；组件的 Win7 实测状态仍以独立报告为准。
    [ordered]@{ schemaVersion = 1; files = $hashes } | ConvertTo-Json -Depth 4 |
        Set-Content -LiteralPath (Join-Path $Destination 'codex-win7-files.json') -Encoding utf8
}
[pscustomobject]@{ files = $hashes }
