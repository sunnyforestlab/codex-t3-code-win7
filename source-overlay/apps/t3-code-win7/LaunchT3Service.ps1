param(
    [Parameter(Mandatory = $true)][string]$LocalData,
    [AllowEmptyString()][string]$RoamingData,
    [Parameter(Mandatory = $true)][string]$BaseDirectory,
    [Parameter(Mandatory = $true)][string]$LogFile,
    [Parameter(Mandatory = $true)][string]$ServiceUnit
)

$ErrorActionPreference = 'Stop'
$resources = Split-Path -Parent $PSScriptRoot
$app = Split-Path -Parent $resources
$env:LOCALAPPDATA = $LocalData
if ($RoamingData) { $env:APPDATA = $RoamingData }
$env:CODEX_HOME = Join-Path $LocalData 'T3 Code Win7/codex'
$env:PATH = (Join-Path $PSScriptRoot 'bin') + ';' + (Join-Path $PSScriptRoot 'pwsh') + ';' + $env:PATH
$env:T3CODE_DISABLE_AUTO_UPDATE = 'true'
$env:ELECTRON_RUN_AS_NODE = '1'
$env:T3CODE_WIN7_SERVICE_STDIN = '1'

# 保持管道写端打开。任务计划程序结束本进程时，服务启动器收到 EOF 并关闭服务。
$info = [Diagnostics.ProcessStartInfo]::new((Join-Path $app 'T3 Code Win7.exe'))
$info.UseShellExecute = $false
$info.CreateNoWindow = $true
$info.RedirectStandardInput = $true
$info.ArgumentList.Add((Join-Path $resources 'server.asar/apps/server/dist/bin.mjs'))
$info.ArgumentList.Add('__service-launcher')
foreach ($argument in @('--base-dir', $BaseDirectory, '--log-file', $LogFile, '--service-unit', $ServiceUnit)) {
    $info.ArgumentList.Add($argument)
}
$process = [Diagnostics.Process]::Start($info)
try {
    $process.WaitForExit()
    exit $process.ExitCode
} finally {
    $process.Dispose()
}
