import argparse
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile


def digest(stream):
    return hashlib.file_digest(stream, "sha256").hexdigest()


def archive_manifest(path):
    with ZipFile(path) as archive:
        files = {}
        names = set()
        for entry in archive.infolist():
            if entry.is_dir():
                continue
            name = entry.filename
            if name.casefold() in names or name.startswith("/") or ".." in name.split("/"):
                raise ValueError(f"非预期的归档路径: {name}")
            names.add(name.casefold())
            with archive.open(entry) as stream:
                files[name] = {"bytes": entry.file_size, "sha256": digest(stream)}
    with path.open("rb") as stream:
        return {"path": str(path), "sha256": digest(stream), "files": len(files)}, files


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("base", type=Path)
    parser.add_argument("candidate", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--changed", action="append", default=[])
    parser.add_argument("--added", action="append", default=[])
    args = parser.parse_args()
    base, before = archive_manifest(args.base)
    candidate, after = archive_manifest(args.candidate)
    changed = {p: {"old": before[p], "new": after[p]} for p in before.keys() & after.keys() if before[p] != after[p]}
    added = {p: after[p] for p in after.keys() - before.keys()}
    removed = {p: before[p] for p in before.keys() - after.keys()}
    passed = set(changed) == set(args.changed) and set(added) == set(args.added) and not removed
    report = {"passed": passed, "base": base, "candidate": candidate, "changed": changed, "added": added, "removed": removed}
    args.output.write_text(json.dumps(report, indent=2, ensure_ascii=False, sort_keys=True) + "\n", encoding="utf-8")
    print(json.dumps({"passed": passed, "baseFiles": len(before), "candidateFiles": len(after), "candidateSha256": candidate["sha256"], "changed": sorted(changed), "added": sorted(added), "removed": sorted(removed)}))
    return 0 if passed else 1


if __name__ == "__main__":
    raise SystemExit(main())
