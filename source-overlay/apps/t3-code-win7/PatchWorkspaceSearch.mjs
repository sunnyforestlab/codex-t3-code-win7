import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { patchChineseLocale } from './PatchChineseLocale.mjs';
import { repackAsar } from './RepackAsar.mjs';

export function patchWorkspaceSearch(scratch) {
  const loaders = {
    'index.cjs': 'c979e16e662f6ad8016def8bb880bbd5c05cae300b6165bd08fc0f4200e5e112',
    'index.js': 'f95b5e3dbc2666205afbf2fba2ee6e301918f57c251ac12541f46466d91fd959',
  };
  for (const [name, expected] of Object.entries(loaders)) {
    const entry = join(scratch, 'node_modules', '@ff-labs', 'fff-node', 'dist', name);
    const source = readFileSync(entry);
    const marker = '  const binaryPath = findBinary();';
    const loader = source.toString('utf8');
    if (createHash('sha256').update(source).digest('hex') !== expected || loader.split(marker).length !== 2) {
      throw new Error(`T3 搜索加载器与锁定产物不符：${name}`);
    }
    // ffi-rs 将路径交给系统加载器，必须指向外置的真实 DLL。
    const unpackedPath = String.raw`  const binaryPath = findBinary()?.replace(
    /([\\/])server\.asar([\\/]node_modules[\\/]@ff-labs[\\/]fff-bin-win32-x64[\\/]fff_c\.dll)$/,
    '$1server.asar.unpacked$2',
  );`;
    writeFileSync(entry, loader.replace(marker, () => unpackedPath));
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [asarModule, archive, scratch, output] = process.argv.slice(2);
  const asar = await import(pathToFileURL(asarModule).href);
  asar.extractAll(archive, scratch);
  patchWorkspaceSearch(scratch);
  patchChineseLocale(scratch);
  await repackAsar(asar, archive, scratch, output);
}
