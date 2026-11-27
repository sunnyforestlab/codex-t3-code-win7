param(
    [Parameter(Mandatory = $true)] [string] $Source,
    [Parameter(Mandatory = $true)] [string] $Destination
)
$ErrorActionPreference = 'Stop'
# Win7 自带 .NET 即可解压；目标文件必须不存在，避免覆盖仍在测试的程序。
$inputStream = [IO.File]::OpenRead((Resolve-Path -LiteralPath $Source).Path)
$gzip = $null
$outputStream = $null
try {
    $gzip = New-Object IO.Compression.GZipStream($inputStream, [IO.Compression.CompressionMode]::Decompress)
    $outputStream = New-Object IO.FileStream($Destination, [IO.FileMode]::CreateNew)
    $buffer = New-Object byte[] 1048576
    while (($count = $gzip.Read($buffer, 0, $buffer.Length)) -gt 0) {
        $outputStream.Write($buffer, 0, $count)
    }
} finally {
    if ($outputStream) { $outputStream.Dispose() }
    if ($gzip) { $gzip.Dispose() }
    if ($inputStream) { $inputStream.Dispose() }
}
