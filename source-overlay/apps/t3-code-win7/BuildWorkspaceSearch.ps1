[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../..')).Path
$cache = Join-Path $root 'build/t3-code-win7'
$source = Join-Path $cache 'fff-v0.11.0'
$targetDir = Join-Path $cache 'fff-target'
$toolchain = Get-Content -LiteralPath (Join-Path $root 'scripts/win7/baseline.json') -Raw | ConvertFrom-Json
$commit = '95fd777c2529fc7b4d7572dabff64cc07268f2c5'
if (-not (Test-Path -LiteralPath $source)) {
    & git clone --quiet --depth 1 --branch v0.11.0 https://github.com/dmtrKovalenko/fff.git $source | Out-Host
    if ($LASTEXITCODE -ne 0) { throw '获取锁定版 FFF 源码失败。' }
}
$actual = & git -C $source rev-parse HEAD
if ($LASTEXITCODE -ne 0 -or $actual -cne $commit) { throw 'FFF 源码提交与锁定版本不符。' }
& git -C $source diff --quiet HEAD --
if ($LASTEXITCODE -ne 0) { throw 'FFF 构建目录包含源码修改。' }

$variables = @{
    RUSTUP_HOME = Join-Path $root 'build/win7/rustup'
    CARGO_HOME = Join-Path $root 'build/win7/cargo'
    CARGO_TARGET_DIR = $targetDir
    RUSTC_BOOTSTRAP = '1'
    CARGO_ENCODED_RUSTFLAGS = (@('-C', 'target-feature=+crt-static', '-C', 'link-arg=/SUBSYSTEM:WINDOWS,6.01',
        "--remap-path-prefix=$root=/src/codex", "--remap-path-prefix=$($root.Replace('\', '/'))=/src/codex") -join [char]31)
    CARGO_HTTP_MULTIPLEXING = 'false'
    CARGO_HTTP_TIMEOUT = '60'
    CFLAGS_x86_64_win7_windows_msvc = "/experimental:deterministic /pathmap:$root=/src/codex"
}
$original = @{}
foreach ($key in $variables.Keys) {
    $original[$key] = [Environment]::GetEnvironmentVariable($key, 'Process')
    [Environment]::SetEnvironmentVariable($key, $variables[$key], 'Process')
}
Push-Location -LiteralPath $source
try {
    # 原版 FFF C ABI 和默认 ripgrep 实现共用搜索接口，按 Win7 目标构建标准库。
    $rustup = Join-Path $env:CARGO_HOME 'bin/rustup.exe'
    $metadata = & $rustup run $toolchain.rustToolchain cargo metadata --locked --format-version 1 --filter-platform $toolchain.rustTarget
    if ($LASTEXITCODE -ne 0) { throw '解析 FFF 锁定依赖失败。' }
    # windows-targets 0.48 的构建脚本只为标准 Windows 目标发布导入库目录。
    $legacyWindows = ($metadata | ConvertFrom-Json).packages | Where-Object {
        $_.name -eq 'windows_x86_64_msvc' -and $_.version -eq '0.48.5'
    }
    if (-not $legacyWindows) { throw 'FFF 缺少锁定版 Windows 导入库。' }
    $legacyLib = Join-Path (Split-Path -Parent $legacyWindows.manifest_path) 'lib'
    & $rustup run $toolchain.rustToolchain cargo rustc --locked --profile ci --target $toolchain.rustTarget -Z build-std=std,panic_abort --lib -p fff-c --jobs 4 -- -L "native=$legacyLib" | Out-Host
    if ($LASTEXITCODE -ne 0) { throw '构建 Win7 FFF 搜索库失败。' }
} finally {
    Pop-Location
    foreach ($key in $original.Keys) {
        if ($null -eq $original[$key]) {
            # 清除本次新增的变量，避免影响后续打包步骤。
            Remove-Item -LiteralPath ('Env:' + $key)
        } else {
            [Environment]::SetEnvironmentVariable($key, $original[$key], 'Process')
        }
    }
}

$dll = Join-Path $targetDir "$($toolchain.rustTarget)/ci/fff_c.dll"
[pscustomobject]@{
    file = $dll
    sha256 = (Get-FileHash -LiteralPath $dll -Algorithm SHA256).Hash
    sourceCommit = $commit
    license = Join-Path $source 'LICENSE'
}
