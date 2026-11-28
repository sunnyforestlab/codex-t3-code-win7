[CmdletBinding()]
param(
    [string]$WorkRoot = (Join-Path ([IO.Path]::GetTempPath()) 't3-resource-monitor-win7'),
    [switch]$Test
)

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../..')).Path
$t3 = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'baseline.json') -Raw | ConvertFrom-Json
$rust = Get-Content -LiteralPath (Join-Path $root 'scripts/win7/baseline.json') -Raw | ConvertFrom-Json
$archive = Join-Path $root "build/t3-code-win7/t3code-$($t3.upstreamCommit).zip"
$sourceHashes = [ordered]@{
    'Cargo.toml' = '07ABAAE7637165C0C69EBC30B39831D25EE1E5B54D06E5C81D30DD993102FEA7'
    'Cargo.lock' = 'E64FD9328FC91B2C56960ACB1871C79CCAB1A7A43E29E37ED6A110BD16142043'
    'src/main.rs' = '46AC0E97CF52CCEECACDE48CEEAFA3E372F3A7409915274B233A2FE911872991'
}
$work = [IO.Directory]::CreateDirectory($WorkRoot).FullName
$source = (New-Item -ItemType Directory -Path (Join-Path $work ([guid]::NewGuid().ToString('N')))).FullName
$target = Join-Path $work 'target'
$variables = @{
    RUSTUP_HOME = Join-Path $root 'build/win7/rustup'
    CARGO_HOME = Join-Path $root 'build/win7/cargo'
    CARGO_TARGET_DIR = $target
    RUSTC_BOOTSTRAP = '1'
    CARGO_ENCODED_RUSTFLAGS = (@('-C', 'target-feature=+crt-static', '-C', 'link-arg=/SUBSYSTEM:CONSOLE,6.01',
        "--remap-path-prefix=$root=/src/codex", "--remap-path-prefix=$($root.Replace('\', '/'))=/src/codex",
        "--remap-path-prefix=$work=/src/resource-monitor", "--remap-path-prefix=$($work.Replace('\', '/'))=/src/resource-monitor") -join [char]31)
    CARGO_HTTP_MULTIPLEXING = 'false'
    CARGO_HTTP_TIMEOUT = '60'
    TEMP = $source
    TMP = $source
}
$original = @{}
try {
    $repository = $t3.upstreamRepository -replace '^https://github\.com/|\.git$', ''
    $shortCommit = $t3.upstreamCommit.Substring(0, 7)
    if (-not (Test-Path -LiteralPath $archive -PathType Leaf)) {
        $archive = Join-Path $source 't3-source.zip'
        & curl.exe --fail --location --silent --show-error --retry 2 --connect-timeout 20 --max-time 300 `
            "https://api.github.com/repos/$repository/zipball/$($t3.upstreamCommit)" --output $archive
        if ($LASTEXITCODE -ne 0) { throw '获取锁定版 T3 资源监视器源码失败。' }
    }
    $zip = [IO.Compression.ZipFile]::OpenRead($archive)
    try {
        [IO.Directory]::CreateDirectory((Join-Path $source 'src')) | Out-Null
        foreach ($name in $sourceHashes.Keys) {
            $destination = Join-Path $source $name
            $entry = $zip.GetEntry("pingdotgg-t3code-$shortCommit/native/resource-monitor/$name")
            if (-not $entry) { throw "T3 资源监视器源码归档缺少 $name。" }
            [IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $destination)
            if ((Get-FileHash -LiteralPath $destination).Hash -ne $sourceHashes[$name]) {
                throw "T3 资源监视器源码摘要不符：$name。"
            }
        }
    } finally { $zip.Dispose() }

    foreach ($key in $variables.Keys) {
        $original[$key] = [Environment]::GetEnvironmentVariable($key, 'Process')
        [Environment]::SetEnvironmentVariable($key, $variables[$key], 'Process')
    }
    $rustup = Join-Path $env:CARGO_HOME 'bin/rustup.exe'
    $cargoArgs = @('--locked', '--release', '--target', $rust.rustTarget, '-Z', 'build-std=std,panic_abort',
        '--manifest-path', (Join-Path $source 'Cargo.toml'))
    & $rustup run $rust.rustToolchain cargo build @cargoArgs | Out-Host
    if ($LASTEXITCODE -ne 0) { throw '构建 Win7 T3 资源监视器失败。' }
    if ($Test) {
        Remove-Item Env:CARGO_ENCODED_RUSTFLAGS
        & $rustup run $rust.rustToolchain cargo test --locked --release --target x86_64-pc-windows-msvc `
            --manifest-path (Join-Path $source 'Cargo.toml') | Out-Host
        if ($LASTEXITCODE -ne 0) { throw 'Win7 T3 资源监视器单元测试失败。' }
    }
} finally {
    foreach ($key in $original.Keys) {
        [Environment]::SetEnvironmentVariable($key, $original[$key], 'Process')
    }
    if ([IO.Path]::GetDirectoryName($source) -ne $work.TrimEnd([IO.Path]::DirectorySeparatorChar)) {
        throw '资源监视器临时源码目录不在构建目录下。'
    }
    Remove-Item -LiteralPath $source -Recurse -Force
}

$monitor = Join-Path $target "$($rust.rustTarget)/release/t3-resource-monitor.exe"
[pscustomobject]@{
    file = $monitor
    sha256 = (Get-FileHash -LiteralPath $monitor -Algorithm SHA256).Hash
    sourceCommit = $t3.upstreamCommit
}
