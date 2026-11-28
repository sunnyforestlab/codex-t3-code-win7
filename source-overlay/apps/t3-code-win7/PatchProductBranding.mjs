import { copyFileSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const product = 'Codex T3 Win 7';
const author = 'sunnyforestlab';
const authorUrl = 'https://github.com/sunnyforestlab';
const authorCredit = `Windows 7 edition by ${author} (${authorUrl})`;

function replaceOnce(source, before, after) {
  if (source.split(before).length !== 2) {
    throw new Error(`Codex T3 Win 7 品牌补丁与固定产物不匹配：${before}`);
  }
  return source.replace(before, () => after);
}

export function patchProductDesktop(scratch, source) {
  const packagePath = join(scratch, 'package.json');
  const metadata = JSON.parse(readFileSync(packagePath, 'utf8'));
  metadata.productName = product;
  metadata.author = { name: author, url: authorUrl };
  metadata.description = metadata.description.replace(/^T3 Code\b/, product);
  writeFileSync(packagePath, JSON.stringify(metadata, null, 2) + '\n');

  let patched = replaceOnce(source, 'APP_BASE_NAME = "T3 Code";', `APP_BASE_NAME = "${product}";`);
  patched = replaceOnce(patched, 'displayName: `${APP_BASE_NAME} (${stageLabel})`', 'displayName: APP_BASE_NAME');
  patched = replaceOnce(patched, 'electronApp.setName(`${environment.branding.baseName} ${environment.branding.stageLabel}`)', 'electronApp.setName(environment.displayName)');
  patched = replaceOnce(
    patched,
    'applicationName: environment.displayName,\n\t\t\tapplicationVersion: environment.appVersion,',
    `applicationName: environment.displayName,\n\t\t\tapplicationVersion: environment.appVersion,\n\t\t\tcopyright: "${authorCredit}",`,
  );
  return replaceOnce(
    patched,
    'role: "help",\n\t\t\tsubmenu: [{\n\t\t\t\tlabel: "Check for Updates...",\n\t\t\t\tclick: checkForUpdatesClick\n\t\t\t}]',
    'role: "help",\n\t\t\tsubmenu: [\n\t\t\t\t{ label: "Check for Updates...", click: checkForUpdatesClick },\n\t\t\t\t...environment.platform === "win32" ? [{ role: "about", label: `About ${environment.displayName}` }] : []\n\t\t\t]',
  );
}

export function patchProductWeb(scratch) {
  const client = join(scratch, 'apps/server/dist/client');
  const indexPath = join(client, 'index.html');
  let index = readFileSync(indexPath, 'utf8');
  index = replaceOnce(index, '<title>T3 Code (Beta)</title>', `<meta name="author" content="${author}" />\n    <title>${product}</title>`);
  index = replaceOnce(index, 'aria-label="T3 Code splash screen"', `aria-label="${product} splash screen"`);
  index = replaceOnce(index, 'alt="T3 Code"', `alt="${product}"`);
  index = replaceOnce(index, 'id="boot-shell-logo" src="/apple-touch-icon.png"', 'id="boot-shell-logo" src="/favicon.ico"');
  writeFileSync(indexPath, index);
  copyFileSync(new URL('./assets/t3-code-win7.ico', import.meta.url), join(client, 'favicon.ico'));

  const manifestPath = join(client, 'manifest.webmanifest');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  manifest.name = product;
  manifest.short_name = product;
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');

  const assets = join(client, 'assets');
  const mainPath = join(assets, 'main-fgzYaqEM.js');
  let main = readFileSync(mainPath, 'utf8');
  main = replaceOnce(main, '"aria-label":`T3 Code home`', '"aria-label":`Codex T3 Win 7`');
  main = replaceOnce(main, '(0,Z.jsx)(yv,{"aria-label":`T3`,className:`h-[1cap] w-auto shrink-0`})',
    '(0,Z.jsx)(`img`,{src:`/favicon.ico`,alt:``,className:`size-4 shrink-0`})');
  main = replaceOnce(main, 'className:a,children:`Code`', `className:a,children:\`${product}\``);
  writeFileSync(mainPath, main);
  for (const name of readdirSync(assets)) {
    if (!/^(?:welcome|zh)-.+\.js$/.test(name)) continue;
    const path = join(assets, name);
    const source = readFileSync(path, 'utf8');
    const branded = source
      .replaceAll('Welcome to T3 Code', `Welcome to ${product}`)
      .replaceAll('欢迎使用 T3 Code', `欢迎使用 ${product}`);
    if (source !== branded) writeFileSync(path, branded);
  }
}
