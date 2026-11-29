import { createReadStream, lstatSync } from 'node:fs';
import { join } from 'node:path';

export async function repackAsar(asar, archive, scratch, output, excludedFiles = new Set(), addedFiles = []) {
  // 沿用原始头中的外置标志，使现有原生模块仍从对应 .asar.unpacked 加载。
  function* collect(entries, parent = '') {
    for (const [name, entry] of Object.entries(entries)) {
      const path = parent ? `${parent}/${name}` : name;
      if (excludedFiles.has(path)) continue;
      const unpacked = entry.unpacked === true;
      if (entry.files) {
        yield { type: 'directory', path, unpacked };
        yield* collect(entry.files, path);
        continue;
      }
      if (entry.link) throw new Error(`固定的 T3 归档含未预期的链接 ${path}`);
      yield fileEntry(path, unpacked);
    }
  }

  function fileEntry(path, unpacked) {
    const file = join(scratch, path);
    const stat = lstatSync(file);
    if (!stat.isFile()) throw new Error(`T3 归档条目并非常规文件：${path}`);
    return { type: 'file', path, unpacked, stat, streamGenerator: () => createReadStream(file) };
  }

  const entries = [...collect(asar.getRawHeader(archive).header.files)];
  const existing = new Map(entries.map((entry) => [entry.path, entry.type]));
  for (const path of addedFiles) {
    if (existing.has(path) || existing.get(path.slice(0, path.lastIndexOf('/'))) !== 'directory') {
      throw new Error(`T3 新归档条目重复或缺少父目录：${path}`);
    }
    entries.push(fileEntry(path, false));
    existing.set(path, 'file');
  }
  await asar.createPackageFromStreams(output, entries);
}
