"""Replace one Win7-incompatible PA object while verifying all other object bytes."""

from collections import Counter
import gzip
import hashlib
import json
from pathlib import Path
import subprocess
import sys


def digest(path):
    checksum = hashlib.sha256()
    with path.open('rb') as source:
        for block in iter(lambda: source.read(1024 * 1024), b''):
            checksum.update(block)
    return checksum.hexdigest()


def objects(path):
    data = path.read_bytes()
    if not data.startswith(b'!<arch>\n'):
        raise RuntimeError('Not a COFF archive')
    offset, long_names = 8, b''
    result = Counter()
    while offset < len(data):
        header = data[offset:offset + 60]
        if len(header) != 60 or header[58:60] != b'`\n':
            raise RuntimeError('Malformed COFF archive member')
        name = header[:16].decode('ascii').strip()
        size = int(header[48:58])
        body = data[offset + 60:offset + 60 + size]
        if len(body) != size:
            raise RuntimeError('Truncated COFF archive member')
        if name == '//':
            long_names = body
        elif name not in {'/', '/SYM64/'}:
            if name.startswith('/') and name[1:].isdigit():
                name = long_names[int(name[1:]):].split(b'\0', 1)[0].split(b'/\n', 1)[0].decode('utf-8')
            else:
                name = name.rstrip('/')
            result[(name, hashlib.sha256(body).hexdigest())] += 1
        offset += 60 + size + size % 2
    return result


def checked(arguments, log):
    outcome = subprocess.run(arguments, capture_output=True, text=True, errors='replace')
    log.write_text(outcome.stdout + outcome.stderr, encoding='utf-8')
    if outcome.returncode:
        raise RuntimeError(f'Native build failed; see {log}')


def main():
    archive = Path(sys.argv[1]).resolve()
    output = Path(sys.argv[2]).resolve()
    output.mkdir(parents=True, exist_ok=True)
    source = Path(__file__).resolve().parent
    original = output / 'upstream.lib'
    with gzip.open(archive, 'rb') as packed, original.open('wb') as raw:
        while block := packed.read(1024 * 1024):
            raw.write(block)
    member_name = 'obj/third_party/partition_alloc/src/partition_alloc/allocator_base/rand_util_win.obj'
    original_objects = objects(original)
    replaced = [entry for entry in original_objects if entry[0] == member_name]
    if len(replaced) != 1 or original_objects[replaced[0]] != 1:
        raise RuntimeError('The pinned PA random object is not unique')
    native = output / 'rand_util_win7.obj'
    flags = ['/nologo', '/utf-8', '/std:c++17', '/MT', '/O2', '/GS', '/DWINVER=0x0601', '/D_WIN32_WINNT=0x0601']
    checked(['cl.exe', *flags, '/c', str(source / 'rand_util_win.cc'), '/Fo' + str(native)], output / 'compile-random.txt')
    reduced = output / 'without-random.lib'
    patched = output / 'rusty_v8_win7.lib'
    checked(['lib.exe', '/nologo', str(original), '/remove:' + member_name, '/out:' + str(reduced)], output / 'remove-random.txt')
    checked(['lib.exe', '/nologo', str(reduced), str(native), '/out:' + str(patched)], output / 'replace-random.txt')
    # 逐个对象的名称和字节摘要比较：除指定一项外，任何变化都会拒绝继续构建。
    expected = original_objects.copy()
    del expected[replaced[0]]
    actual = objects(patched)
    inserted = actual - expected
    if expected - actual or sum(inserted.values()) != 1 or next(iter(inserted))[1] != digest(native):
        raise RuntimeError('Unexpected V8 object changes after native replacement')
    probe = output / 'rand-probe.exe'
    checked(['cl.exe', *flags, str(source / 'rand_probe.cc'), str(native), '/Fe' + str(probe), '/Fo' + str(output / 'rand_probe.obj'), '/link', 'kernel32.lib'], output / 'compile-probe.txt')
    failure = output / 'rand-failure.exe'
    checked(['cl.exe', *flags, '/c', str(source / 'rand_failure_stub.cc'), '/Fo' + str(output / 'rand_failure_stub.obj')], output / 'compile-failure.txt')
    checked(['link.exe', '/nologo', str(output / 'rand_probe.obj'), str(native), str(output / 'rand_failure_stub.obj'), 'kernel32.lib', '/out:' + str(failure)], output / 'link-failure.txt')
    success_code = subprocess.run([str(probe)]).returncode
    failure_code = subprocess.run([str(failure)]).returncode
    if success_code != 0 or failure_code != 31:
        raise RuntimeError(f'Native random tests failed: normal={success_code}, failure={failure_code}')
    result = {
        'archive': {'path': str(patched), 'sha256': digest(patched), 'bytes': patched.stat().st_size},
        'upstreamCompressedSha256': digest(archive),
        'removedObject': {'name': replaced[0][0], 'sha256': replaced[0][1]},
        'replacementObject': {'name': next(iter(inserted))[0], 'sha256': digest(native)},
        'preservedObjectCount': sum(expected.values()),
        'sourceSha256': {name: digest(source / name) for name in ['rand_util_win.cc', 'rand_probe.cc', 'rand_failure_stub.cc', 'patch-archive.py']},
        'compilerFlags': flags,
        'hostTests': {'secureRandomConcurrentExit': success_code, 'injectedRandomFailureExit': failure_code},
        'probeArtifacts': {name: digest(output / name) for name in ['rand-probe.exe', 'rand-failure.exe']},
        'win7RuntimeVerified': False,
    }
    (output / 'patch-result.json').write_text(json.dumps(result, indent=2), encoding='utf-8')
    print(json.dumps(result))


if __name__ == '__main__':
    main()
