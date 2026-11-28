[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$PortableZip,
    [Parameter(Mandatory)][string]$MakeNsis,
    [Parameter(Mandatory)][string]$OutputDirectory,
    [string]$SevenZip = 'C:\Program Files\7-Zip\7z.exe'
)

$ErrorActionPreference = 'Stop'
$PortableZip = (Resolve-Path -LiteralPath $PortableZip).Path
$MakeNsis = (Resolve-Path -LiteralPath $MakeNsis).Path
$stage = Split-Path -Parent $PortableZip
$inputs = Get-Content -LiteralPath (Join-Path $stage 'inputs.json') -Raw | ConvertFrom-Json
$version = $inputs.t3Version
if ($version -notmatch '^\d+\.\d+\.\d+$') {
    throw '暂存目录的 inputs.json 缺少有效的 T3 版本。'
}
if (Test-Path -LiteralPath $OutputDirectory) {
    throw '请指定新的输出目录。'
}
$build = (New-Item -ItemType Directory -Path $OutputDirectory).FullName
$payload = Join-Path $build 'payload'
$installer = Join-Path $build "T3-Code-$version-Win7-x64-setup-test.exe"
$removeList = Join-Path $build 'remove.nsh'
$serviceRelativePath = 'resources/runtime/bin/codex-windows-sandbox-service.exe'

# 使用便携 ZIP，避免从运行过的暂存目录带入日志。
& $SevenZip x $PortableZip "-o$payload" -bso0
if ($LASTEXITCODE -ne 0) { throw '解压便携 ZIP 失败。' }
foreach ($required in @('Launch.cmd', 'T3 Code Launcher.exe', 'T3 Code Win7.exe', 'resources/app.asar', 'resources/server.asar', 'resources/runtime/bin/codex.exe', $serviceRelativePath)) {
    if (-not (Test-Path -LiteralPath (Join-Path $payload $required) -PathType Leaf)) {
        throw "便携包缺少 $required。"
    }
}
if (Test-Path -LiteralPath (Join-Path $payload 'Uninstall.exe')) {
    throw '便携包已含 Uninstall.exe。'
}

# 只移除安装清单中的文件，再由内向外删除空目录。
$files = @(Get-ChildItem -LiteralPath $payload -Recurse -Force -File)
$directories = Get-ChildItem -LiteralPath $payload -Recurse -Force -Directory |
    Sort-Object { $_.FullName.Length } -Descending
$removeCommands = @(
    '!macro RemovePayload FailureLabel'
    foreach ($file in $files) {
        'Delete "$INSTDIR\{0}"' -f $file.FullName.Substring($payload.Length + 1).Replace('$', '$$')
        'IfErrors ${FailureLabel}'
    }
    foreach ($directory in $directories) {
        'RMDir "$INSTDIR\{0}"' -f $directory.FullName.Substring($payload.Length + 1).Replace('$', '$$')
    }
    'ClearErrors'
    '!macroend'
)
$removeCommands | Set-Content -LiteralPath $removeList -Encoding utf8BOM

& $MakeNsis /V3 /INPUTCHARSET UTF8 "/DPAYLOAD_DIR=$payload" "/DOUTPUT_FILE=$installer" "/DT3_VERSION=$version" "/DREMOVE_LIST=$removeList" (Join-Path $PSScriptRoot 'Installer.nsi')
if ($LASTEXITCODE -ne 0) { throw "NSIS 编译失败，退出码 $LASTEXITCODE。" }

[ordered]@{
    portableZip = $PortableZip
    portableSha256 = (Get-FileHash -LiteralPath $PortableZip).Hash
    installer = $installer
    installerSha256 = (Get-FileHash -LiteralPath $installer).Hash
    makeNsis = $MakeNsis
    makeNsisSha256 = (Get-FileHash -LiteralPath $MakeNsis).Hash
    sandboxServiceSha256 = (Get-FileHash -LiteralPath (Join-Path $payload $serviceRelativePath)).Hash
    installedFileCount = $files.Count
} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $build 'build-result.json') -Encoding utf8
