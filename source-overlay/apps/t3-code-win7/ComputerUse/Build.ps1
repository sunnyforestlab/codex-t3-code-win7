[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$OutputDirectory,
    [string]$Net35WindowsDirectory = $env:WINDIR
)

$ErrorActionPreference = 'Stop'
$framework = Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319'
$compiler = Join-Path $framework 'csc.exe'
$net20 = Join-Path $Net35WindowsDirectory 'Microsoft.NET/Framework64/v2.0.50727'
$gac = Join-Path $Net35WindowsDirectory 'assembly/GAC_MSIL'
$net20Assemblies = @(
    'mscorlib.dll'
    'System.dll'
    'System.Drawing.dll'
    'System.Windows.Forms.dll'
)
$net35Assemblies = @{
    'System.Core' = '3.5.0.0__b77a5c561934e089'
    'System.Web.Extensions' = '3.5.0.0__31bf3856ad364e35'
    'UIAutomationClient' = '3.0.0.0__31bf3856ad364e35'
    'UIAutomationTypes' = '3.0.0.0__31bf3856ad364e35'
    'WindowsBase' = '3.0.0.0__31bf3856ad364e35'
}
$paths = @($net20Assemblies | ForEach-Object { Join-Path $net20 $_ })
$paths += @($net35Assemblies.GetEnumerator() | Sort-Object Key | ForEach-Object { Join-Path $gac "$($_.Key)/$($_.Value)/$($_.Key).dll" })
$references = foreach ($path in $paths) {
    if (!(Test-Path -LiteralPath $path -PathType Leaf)) { throw "Missing compiler reference: $path" }
    "/reference:$path"
}
[void][IO.Directory]::CreateDirectory($OutputDirectory)
$output = Join-Path $OutputDirectory 'win7-computer-use.exe'
& $compiler /nologo /noconfig /nostdlib+ /target:winexe /platform:x64 /optimize+ /debug- "/out:$output" @references (Join-Path $PSScriptRoot 'Win7ComputerUse.cs')
if ($LASTEXITCODE -ne 0) { throw "Win7 Computer Use compilation failed: $LASTEXITCODE" }
Get-Item -LiteralPath $output
