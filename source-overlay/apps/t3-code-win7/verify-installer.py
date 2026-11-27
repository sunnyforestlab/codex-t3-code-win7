import hashlib
import json
from pathlib import Path
import sys
import zipfile

archive, extracted, report = map(Path, sys.argv[1:])

def fingerprint(file, size):
    return {'bytes': size, 'sha256': hashlib.file_digest(file, 'sha256').hexdigest()}

with zipfile.ZipFile(archive) as package:
    expected = {}
    for entry in package.infolist():
        if not entry.is_dir():
            with package.open(entry) as data:
                if entry.filename in expected:
                    raise ValueError(f'Duplicate ZIP member: {entry.filename}')
                expected[entry.filename] = fingerprint(data, entry.file_size)

installed = {}
extra = {}
for file in sorted(extracted.rglob('*')):
    if file.is_file():
        name = file.relative_to(extracted).as_posix()
        with file.open('rb') as data:
            (installed if name in expected else extra)[name] = fingerprint(data, file.stat().st_size)
missing = sorted(expected.keys() - installed.keys())
changed = {name: {'portable': expected[name], 'installed': details}
           for name, details in installed.items() if details != expected[name]}
expected_extra = {'Uninstall.exe', '$PLUGINSDIR/System.dll', '$PLUGINSDIR/nsDialogs.dll'}
unexpected = sorted(extra.keys() - expected_extra)
missing_installer_files = sorted(expected_extra - extra.keys())
result = {'portableFiles': len(expected), 'compiledPayloadFiles': len(installed),
          'expectedInstallerOnlyFiles': extra, 'missing': missing, 'changed': changed,
          'unexpected': unexpected, 'missingInstallerFiles': missing_installer_files,
          'matchingPayload': {name: details for name, details in installed.items() if name not in changed}}
report.write_text(json.dumps(result, indent=2, ensure_ascii=False), encoding='utf-8')
if missing or changed or unexpected or missing_installer_files:
    raise SystemExit(f'NSIS mismatch: missing={missing} changed={list(changed)} unexpected={unexpected} missingInstallerFiles={missing_installer_files}')
