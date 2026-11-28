[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Output
)

$ErrorActionPreference = 'Stop'
$Output = [IO.Path]::GetFullPath($Output)
$vswhere = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio/Installer/vswhere.exe'
$installation = & $vswhere -latest -products '*' -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
if ($LASTEXITCODE -ne 0 -or -not $installation) { throw '缺少 MSVC x64 C++ 构建工具。' }
$developerScript = Join-Path $installation 'Common7/Tools/VsDevCmd.bat'
$source = Join-Path $PSScriptRoot 'LaunchDesktop.c'
$work = (Resolve-Path -LiteralPath (Split-Path -Parent $Output)).Path
$objectPath = Join-Path $work 'LaunchDesktop.obj'

# 仅在编译期间导入开发工具环境。
$originalEnvironment = @{}
try {
    $developerEnvironment = & $env:ComSpec /d /s /c "`"`"$developerScript`" -arch=x64 -host_arch=x64 >nul && set`""
    if ($LASTEXITCODE -ne 0) { throw '初始化 MSVC 编译环境失败。' }
    foreach ($entry in $developerEnvironment) {
        if ($entry -match '^([^=]+)=(.*)$') {
            $name = $Matches[1]
            $originalEnvironment[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
            [Environment]::SetEnvironmentVariable($name, $Matches[2], 'Process')
        }
    }
    & cl.exe /nologo /W4 /WX /O1 /GS- /Zl "/Fo$objectPath" $source /link /NODEFAULTLIB /SUBSYSTEM:WINDOWS,6.01 /ENTRY:LaunchDesktop "/OUT:$Output" kernel32.lib user32.lib shell32.lib
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $Output -PathType Leaf)) {
        throw "构建 Win7 图形启动器失败，退出码 $LASTEXITCODE。"
    }
} finally {
    foreach ($name in $originalEnvironment.Keys) {
        [Environment]::SetEnvironmentVariable($name, $originalEnvironment[$name], 'Process')
    }
    if (Test-Path -LiteralPath $objectPath -PathType Leaf) {
        Remove-Item -LiteralPath $objectPath -Force
    }
}
& (Join-Path $PSScriptRoot 'Set-ApplicationIcon.ps1') -Executable $Output -Icon (Join-Path $PSScriptRoot 'assets/t3-code-win7.ico')
