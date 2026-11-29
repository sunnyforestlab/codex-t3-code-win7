import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { patchDesktopStartup } from './PatchDesktopFirstRun.mjs';
import { patchAttachmentPickerDesktop } from './PatchAttachmentPicker.mjs';
import { patchModelConfigDesktop } from './PatchModelConfig.mjs';
import { patchProductDesktop } from './PatchProductBranding.mjs';
import { patchT3DesktopUpdates } from './PatchT3Updates.mjs';
import { patchT3DesktopTelemetry } from './PatchT3Telemetry.mjs';
import { repackAsar } from './RepackAsar.mjs';

const [asarModule, archive, scratch, output, resourceMonitor] = process.argv.slice(2);
const asar = await import(pathToFileURL(asarModule).href);
asar.extractAll(archive, scratch);

const main = join(scratch, 'apps', 'desktop', 'dist-electron', 'main.cjs');
const source = readFileSync(main, 'utf8');
const before = [
  'const stat = yield* fileSystem.stat(assetPath).pipe(orElseSucceed(() => null));',
  '\t\tlet filePath = assetPath;',
  '\t\tif (stat?.type !== "File") {',
  '\t\t\tconst wantsHtml = request.headers.get("accept")?.includes("text/html") ?? false;',
  '\t\t\tif (path.extname(assetPath) !== "" && !wantsHtml) return new Response(null, { status: 404 });',
  '\t\t\tfilePath = path.join(root, "index.html");',
  '\t\t}',
  '\t\tconst contents = yield* fileSystem.readFile(filePath).pipe(orElseSucceed(() => null));',
].join('\n');
const after = [
  'let filePath = assetPath;',
  '\t\tlet contents = yield* fileSystem.readFile(filePath).pipe(orElseSucceed(() => null));',
  '\t\tif (contents === null) {',
  '\t\t\tconst wantsHtml = request.headers.get("accept")?.includes("text/html") ?? false;',
  '\t\t\tif (path.extname(assetPath) !== "" && !wantsHtml) return new Response(null, { status: 404 });',
  '\t\t\tfilePath = path.join(root, "index.html");',
  '\t\t\tcontents = yield* fileSystem.readFile(filePath).pipe(orElseSucceed(() => null));',
  '\t\t}',
].join('\n');

// 定制 Electron 的 ASAR stat 不返回 BigIntStats。直接读文件，保留路由保护、CSP 和 MIME。
if (source.split(before).length !== 2) throw new Error('T3 桌面静态资源补丁与固定产物不匹配。');
let patched = source.replace(before, after);
const replaceOnce = (original, replacement) => {
  if (patched.split(original).length !== 2) throw new Error('T3 桌面补丁与固定产物不匹配。');
  patched = patched.replace(original, () => replacement);
};

// 默认仅本机访问时，只探测服务将使用的回环地址，避免通配监听触发防火墙通知。
// 启用局域网访问时保留上游的端口扫描，并继续使用系统防火墙。
replaceOnce(
  'function* (configuredPort) {\n\tif (isSome(configuredPort)) return {',
  'function* (configuredPort, serverExposureMode) {\n\tif (isSome(configuredPort)) return {',
);
replaceOnce(
  '\tconst net = yield* NetService;\n\tfor (let port = DEFAULT_DESKTOP_BACKEND_PORT;',
  '\tconst net = yield* NetService;\n\tconst probeHosts = process.platform === "win32" && serverExposureMode === "local-only"\n\t\t? ["127.0.0.1"]\n\t\t: DESKTOP_BACKEND_PORT_PROBE_HOSTS;\n\tfor (let port = DEFAULT_DESKTOP_BACKEND_PORT;',
);
replaceOnce('for (const host of DESKTOP_BACKEND_PORT_PROBE_HOSTS)', 'for (const host of probeHosts)');
replaceOnce('hosts: DESKTOP_BACKEND_PORT_PROBE_HOSTS', 'hosts: probeHosts');
replaceOnce(
  'resolveDesktopBackendPort(environment.configuredBackendPort)',
  'resolveDesktopBackendPort(environment.configuredBackendPort, settings.serverExposureMode)',
);

// 桌面从启动探针、浏览器 DPAPI 和 CLI 路径设置共用随包的 PowerShell 7。
const shellCandidates = 'const WINDOWS_SHELL_CANDIDATES$1 = ["pwsh.exe", "powershell.exe"];';
const useBundledShell = 'const win7DesktopPowerShell = process.platform === "win32" && require("node:os").release().startsWith("6.1.")\n'
  + '\t? require("node:path").join(process.resourcesPath, "runtime", "pwsh", "pwsh.exe")\n'
  + '\t: undefined;';
replaceOnce(shellCandidates, useBundledShell + '\n' + shellCandidates.replace(
  '["pwsh.exe", "powershell.exe"]', 'win7DesktopPowerShell ? [win7DesktopPowerShell] : ["pwsh.exe", "powershell.exe"]',
));
replaceOnce(
  'const WINDOWS_SHELL_CANDIDATES = ["pwsh.exe", "powershell.exe"];',
  'const WINDOWS_SHELL_CANDIDATES = win7DesktopPowerShell ? [win7DesktopPowerShell] : ["pwsh.exe", "powershell.exe"];',
);
for (const root of ['windowsRoot', 'root']) {
  const systemPowerShell = root + ' ? `${' + root + '}\\\\System32\\\\WindowsPowerShell\\\\v1.0\\\\powershell.exe` : "powershell.exe"';
  replaceOnce(systemPowerShell, `win7DesktopPowerShell ?? (${systemPowerShell})`);
}
patched = patchT3DesktopUpdates(patchDesktopStartup(patchProductDesktop(scratch, patched)));
writeFileSync(main, patchT3DesktopTelemetry(patched));

patchModelConfigDesktop(scratch);
patchAttachmentPickerDesktop(scratch);
copyFileSync(
  new URL('./assets/t3-code-win7.ico', import.meta.url),
  join(scratch, 'apps/desktop/prod-resources/icon.ico'),
);
if (resourceMonitor) {
  copyFileSync(resourceMonitor, join(scratch, 'apps/desktop/prod-resources/resource-monitor/t3-resource-monitor.exe'));
}
await repackAsar(asar, archive, scratch, output);
