"""Verify the pinned sandbox V8 pair and derive the Win7 secure-random archive."""

import hashlib
import json
import os
from pathlib import Path
import sys
import subprocess


def main():
    project = Path(__file__).resolve().parents[2]
    os.environ['CODEX_REPO_ROOT'] = str(project)
    sys.path.insert(0, str(project / 'scripts'))
    from codex_package.targets import TARGET_SPECS
    from codex_package.v8 import fetch_codex_v8_artifacts

    # Win7 的 Rust target 使用同一 x64 MSVC ABI，但必须另做导入和真实系统验证。
    # 复用上游校验链；不拿无沙箱的 Deno 默认发行库替代，也不关闭指针压缩。
    target = 'x86_64-pc-windows-msvc'
    pair = fetch_codex_v8_artifacts(
        TARGET_SPECS[target], cache_root=project / 'build/win7/v8/downloads'
    )
    patched = subprocess.run([
        sys.executable, str(project / 'scripts/win7/vendor/v8/patch-archive.py'),
        str(pair.archive), str(project / 'build/win7/v8/patched'),
    ], capture_output=True, text=True)
    if patched.returncode:
        sys.stderr.write(patched.stderr)
        raise RuntimeError('Win7 V8 object replacement failed; native logs were retained')
    patch = json.loads(patched.stdout)
    artifacts = {}
    for name, path in [('archive', Path(patch['archive']['path'])), ('binding', pair.binding)]:
        digest = hashlib.sha256()
        with path.open('rb') as artifact:
            for block in iter(lambda: artifact.read(1024 * 1024), b''):
                digest.update(block)
        artifacts[name] = {'path': str(path), 'sha256': digest.hexdigest(), 'bytes': path.stat().st_size}
    result = {
        'source': 'Official pinned Codex sandbox V8 pair with one Win7 secure-random object replacement',
        'patchReport': str(project / 'build/win7/v8/patched/patch-result.json'),
        'upstreamTarget': target,
        'win7RuntimeVerified': False,
        **artifacts,
    }
    print(json.dumps(result, ensure_ascii=True))


if __name__ == '__main__':
    main()
