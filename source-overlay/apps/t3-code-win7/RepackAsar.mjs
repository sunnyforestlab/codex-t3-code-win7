import { createReadStream, lstatSync } from 'node:fs';
import { join } from 'node:path';

export async function repackAsar(asar, archive, scratch, output, excludedFiles = new Set()) {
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
      const file = join(scratch, path);
      yield { type: 'file', path, unpacked, stat: lstatSync(file), streamGenerator: () => createReadStream(file) };
    }
  }

  await asar.createPackageFromStreams(output, [...collect(asar.getRawHeader(archive).header.files)]);
}
