import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { patchModelConfigWeb } from './PatchModelConfig.mjs';
import { patchAttachmentPickerWeb } from './PatchAttachmentPicker.mjs';
import { patchCodexApprovals } from './PatchCodexApprovals.mjs';
import { patchCodexModelSources } from './PatchCodexModelSources.mjs';
import { patchCodexSettings } from './PatchCodexSettings.mjs';
import { patchCodexReview } from './PatchCodexReview.mjs';
import { patchCodexInterop } from './PatchCodexInterop.mjs';
import { patchCodexSessions } from './PatchCodexSessions.mjs';
import { patchCodexSkills } from './PatchCodexSkills.mjs';
import { patchAgentUpdates } from './PatchAgentUpdates.mjs';
import { patchChatActionsLocale } from './PatchChatActionsLocale.mjs';
import { patchChineseLocale } from './PatchChineseLocale.mjs';
import { patchMcpElicitation } from './PatchMcpElicitation.mjs';
import { patchPortableHandoff } from './PatchPortableHandoff.mjs';
import { patchProviderFailures } from './PatchProviderFailures.mjs';
import { patchProductWeb } from './PatchProductBranding.mjs';
import { patchT3ServerUpdates } from './PatchT3Updates.mjs';
import { patchT3Telemetry } from './PatchT3Telemetry.mjs';
import { patchT3ThreadDeletion } from './PatchT3ThreadDeletion.mjs';
import { patchThreadContentMaintenance } from './ThreadContentMaintenance.mjs';
import { patchDesktopFirstRun } from './PatchDesktopFirstRun.mjs';
import { patchRemainingLocale } from './PatchRemainingLocale.mjs';
import { patchScheduledTask } from './PatchScheduledTask.mjs';
import { patchServerBrowser } from './PatchServerBrowser.mjs';
import { patchServerGitCheckout } from './PatchServerGitCheckout.mjs';
import { patchServerPowerShell } from './PatchServerPowerShell.mjs';
import { patchWinptyTerminalJob } from './PatchWinptyTerminalJob.mjs';
import { patchWin7ActionLocale } from './PatchWin7ActionLocale.mjs';
import { patchWin7CommonLocale } from './PatchWin7CommonLocale.mjs';
import { patchWin7SearchLocale } from './PatchWin7SearchLocale.mjs';
import { patchWorkspaceSearch } from './PatchWorkspaceSearch.mjs';
import { repackAsar } from './RepackAsar.mjs';

const [asarModule, archive, scratch, output, dshArchive, runtimeDir, browserOption] = process.argv.slice(2);
const asar = await import(pathToFileURL(asarModule).href);
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const readDshModule = (path) => asar.extractFile(dshArchive, join('dsh', 'node_modules', ...path.split('/')));

const adapter = readDshModule('@dsh-win7/pty-winpty/index.js');
if (sha256(adapter) !== 'a689b959e1e8e77c3b695e9d9ad0ee8a3559e43d44a3592b8bf593dcb3fcf045') {
  throw new Error('DSH winpty 适配器与锁定版本不符。');
}
mkdirSync(runtimeDir, { recursive: true });

// 适配器、Koffi 入口和许可证来自同一个已校验的 DSH ASAR。原生模块由 Prepare.ps1 从外置目录校验复制。
const base = 'koffi/';
for (const relative of [
  'package.json', 'index.cjs', 'src/koffi/index.cjs', 'src/koffi/src/static.cjs',
  'LICENSE.txt', 'vendor/node-addon-api/LICENSE.md', 'vendor/node-api-headers/LICENSE',
]) {
  const path = join(runtimeDir, 'node_modules', 'koffi', relative);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, readDshModule(base + relative));
}
for (const relative of ['package.json', 'index.js']) {
  const name = '@koromix/koffi-win32-x64/' + relative;
  const path = join(runtimeDir, 'node_modules', name);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, readDshModule(name));
}

const originalBin = String.raw`const BIN = path.join(__dirname, 'bin').replace(/\.asar(?=[\\/])/u, '.asar.unpacked')`;
const sharedBin = "const BIN = path.join(__dirname, '..', 'bin', 'winpty')";
const adapterText = adapter.toString('utf8');
if (adapterText.split(originalBin).length !== 2) throw new Error('DSH winpty 目录补丁与固定产物不匹配。');
writeFileSync(join(runtimeDir, 'index.cjs'), patchWinptyTerminalJob(adapterText.replace(originalBin, sharedBin)));

asar.extractAll(archive, scratch);
const entry = join(scratch, 'node_modules', 'node-pty', 'lib', 'index.js');
const source = readFileSync(entry);
if (sha256(source) !== '17e79806518ab350cd7d729dcc94154c5d770ea03e38e53684c5a8618065f99c') {
  throw new Error('T3 node-pty 主入口与锁定版本不符。');
}

// 只替换 Win7 上的 spawn。较新系统和其余入口继续走 T3 自带的 node-pty。
const start = 'function spawn(file, args, opt) {';
if (source.toString('utf8').split(start).length !== 2) throw new Error('T3 node-pty spawn 入口与固定产物不匹配。');
const routed = [
  start,
  '    if (process.platform === "win32" && require("node:os").release().startsWith("6.1.")) {',
  '        const path = require("node:path");',
  '        const runtime = path.join(path.dirname(process.execPath), "resources", "runtime");',
  '        const adapter = path.join(runtime, "terminal", "index.cjs");',
  '        // winpty 显式传递应用程序名，CreateProcessW 不会为短名称搜索 PATH。',
  '        // 把默认的 pwsh 短名称解析到本发行版的 PowerShell 7。',
  '        if (typeof file === "string") {',
  '            const name = file.toLowerCase();',
  '            const systemRoot = process.env.SystemRoot || process.env.windir;',
  '            if (name === "pwsh.exe") {',
  '                file = path.join(runtime, "pwsh", "pwsh.exe");',
  '            } else if (systemRoot && name === "cmd.exe") {',
  '                file = path.join(systemRoot, "System32", name);',
  '            }',
  '        }',
  '        return require(adapter).spawn(file, args, opt);',
  '    }',
].join('\n');
writeFileSync(entry, source.toString('utf8').replace(start, routed));

const runtimeEntry = join(scratch, 'apps', 'server', 'dist', 'runtimeLayer-CMUqXtti.mjs');
const runtimeSource = readFileSync(runtimeEntry);
if (sha256(runtimeSource) !== '58f477934d1efbb18a10336f8e2dd228b80734186ce037809fe5952eb0259e7e') {
  throw new Error('T3 进程查询模块与锁定版本不符。');
}
const processColumns = ' | ForEach-Object { Write-Output "$($_.ProcessId)|$($_.ParentProcessId)|$($_.Name)" }';
const cimQuery = JSON.stringify('[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false); Get-CimInstance Win32_Process -ErrorAction Stop' + processColumns);
const runtimeText = runtimeSource.toString('utf8');
const snapshotQuery = [
  'const windowsProcessTableSnapshot = fn("terminal.windowsProcessTableSnapshot")(function* (timeout) {',
  '\tconst result = yield* (yield* ProcessRunner).run({',
  '\t\tcommand: "powershell.exe",',
  '\t\targs: [',
  '\t\t\t"-NoProfile",',
  '\t\t\t"-NonInteractive",',
  '\t\t\t"-Command",',
  `\t\t\t${cimQuery}`,
  '\t\t],',
].join('\n');
const legacyProcessQuery = [
  'const windowsProcessTableSnapshot = fn("terminal.windowsProcessTableSnapshot")(function* (timeout) {',
  '\t// Win7 上的 CIM 查询失败，进程表通过系统 WMIC 获取。',
  '\tconst legacyProcessQuery = NodeOS.release().startsWith("6.1.");',
  '\tconst command = legacyProcessQuery',
  '\t\t? NodePath.join(process.env.SystemRoot || "C:\\\\Windows", "System32", "wbem", "wmic.exe")',
  '\t\t: "powershell.exe";',
  '\tconst result = yield* (yield* ProcessRunner).run({',
  '\t\tcommand,',
  '\t\targs: legacyProcessQuery',
  '\t\t\t? ["path", "Win32_Process", "get", "Name,ParentProcessId,ProcessId", "/value"]',
  `\t\t\t: ["-NoProfile", "-NonInteractive", "-Command", ${cimQuery}],`,
].join('\n');
if (runtimeText.split(snapshotQuery).length !== 2) throw new Error('T3 终端进程查询与固定产物不匹配。');

const snapshotEnd = '\treturn processTableSnapshotFromProcesses(result.stdout.split(/\\r?\\n/g).flatMap((line) => {';
const legacySnapshotEnd = [
  '\tif (legacyProcessQuery) {',
  '\t\tconst table = result.stdout.replaceAll("\\r", "");',
  '\t\tconst processes = [];',
  '\t\tfor (const [_, name, ppid, pid] of table.matchAll(/^Name=([^\\n]*)\\nParentProcessId=(\\d+)\\nProcessId=(\\d+)$/gm)) {',
  '\t\t\tif (Number(pid) > 0) processes.push({ pid: Number(pid), ppid: Number(ppid), name });',
  '\t\t}',
  '\t\tif (processes.length === 0) return yield* new TerminalSubprocessCheckError({ command });',
  '\t\treturn processTableSnapshotFromProcesses(processes);',
  '\t}',
  snapshotEnd,
].join('\n');
const queryStart = runtimeText.indexOf(snapshotQuery);
const queryEnd = runtimeText.indexOf(snapshotEnd, queryStart);
if (queryEnd < 0) throw new Error('T3 终端进程表解析与固定产物不匹配。');
const snapshotErrorChecks = runtimeText.slice(queryStart + snapshotQuery.length, queryEnd);
const runtimeWithLegacyProcessQuery = runtimeText.slice(0, queryStart) + legacyProcessQuery +
  snapshotErrorChecks.replaceAll('command: "powershell"', 'command') + legacySnapshotEnd +
  runtimeText.slice(queryEnd + snapshotEnd.length);

const shellCandidates = [
  'const resolveShellCandidates = fn("terminal.resolveShellCandidates")(function* (shellResolver, platform, env) {',
  '\tconst requested = shellCandidateFromCommand(yield* normalizeShellCommand(shellResolver(), platform), platform);',
].join('\n');
if (runtimeWithLegacyProcessQuery.split(shellCandidates).length !== 2) {
  throw new Error('T3 终端候选列表与固定产物不匹配。');
}
// Win7 终端只使用随包的 PowerShell 7，缺失或加载失败时由终端显示启动错误。
const win7ShellCandidates = [
  'const resolveShellCandidates = fn("terminal.resolveShellCandidates")(function* (shellResolver, platform, env) {',
  '\tif (platform === "win32" && NodeOS.release().startsWith("6.1.")) {',
  '\t\treturn [shellCandidateFromCommand("pwsh.exe", platform)];',
  '\t}',
  '\tconst requested = shellCandidateFromCommand(yield* normalizeShellCommand(shellResolver(), platform), platform);',
].join('\n');
writeFileSync(runtimeEntry, runtimeWithLegacyProcessQuery
  .replace(shellCandidates, win7ShellCandidates));

const worktreeEntry = join(scratch, 'apps', 'server', 'dist', 'ManagedEndpointRuntime-BwLSmT4D.mjs');
const worktreeSource = readFileSync(worktreeEntry);
if (sha256(worktreeSource) !== '727a4fdd33f401978e809dd7068ff810b0210d57169aaa70055537f8b519c5b5') {
  throw new Error('T3 工作树清理模块与锁定版本不符。');
}
const worktreeText = worktreeSource.toString('utf8');
const worktreeRemoval = 'yield* fileSystem.remove(worktreePath, { recursive: true }).pipe(tapError$1(() => fileSystem.writeFileString(gitFile, gitFileContents).pipe(ignore$2)), mapError((cause) => refuse(`failed to delete \'${worktreePath}\'`, cause)));';
if (worktreeText.split(worktreeRemoval).length !== 2) throw new Error('T3 工作树清理入口与固定产物不匹配。');
const win7WorktreeRemoval = [
  '// 在 Win7 上给终端及后台进程短暂释放句柄的时间，由 Node 限定可重试的错误。',
  '\tconst legacyWorktreeRemoval = process.platform === "win32" && NodeOS.release().startsWith("6.1.");',
  '\tyield* (legacyWorktreeRemoval',
  '\t\t? tryPromise({ try: () => NodeFSP.rm(worktreePath, { recursive: true, maxRetries: 6, retryDelay: 150 }), catch: (cause) => cause })',
  '\t\t: fileSystem.remove(worktreePath, { recursive: true })).pipe(',
  '\t\ttapError$1(() => fileSystem.writeFileString(gitFile, gitFileContents).pipe(ignore$2)),',
  '\t\tmapError((cause) => refuse(`failed to delete \'${worktreePath}\'${legacyWorktreeRemoval && typeof cause?.code === "string" ? ` (${cause.code})` : ""}`, cause)),',
  '\t);',
].join('\n');
const managedRuntime = worktreeText.replace(worktreeRemoval, win7WorktreeRemoval);
writeFileSync(worktreeEntry, patchScheduledTask(scratch, patchServerGitCheckout(managedRuntime)));
// 浏览器补丁需要先验证尚未修改的服务端模块。
if (browserOption === '--with-win7-chromium') patchServerBrowser(scratch);
patchModelConfigWeb(scratch);
patchChineseLocale(scratch);
patchCodexModelSources(scratch);
patchProviderFailures(scratch);
patchRemainingLocale(scratch);
patchAttachmentPickerWeb(scratch);
patchChatActionsLocale(scratch);
patchWin7ActionLocale(scratch);
patchMcpElicitation(scratch);
patchCodexApprovals(scratch);
patchCodexSkills(scratch);
patchCodexSettings(scratch);
patchCodexInterop(scratch);
patchCodexSessions(scratch);
patchCodexReview(scratch);
patchProductWeb(scratch);
patchWorkspaceSearch(scratch);
patchWin7SearchLocale(scratch);
patchWin7CommonLocale(scratch);
patchServerPowerShell(scratch);
patchAgentUpdates(scratch);
patchT3ServerUpdates(scratch);
patchPortableHandoff(scratch);
patchDesktopFirstRun(scratch);
patchT3Telemetry(scratch);
patchThreadContentMaintenance(scratch);
patchT3ThreadDeletion(scratch);
await repackAsar(asar, archive, scratch, output, new Set([
  'node_modules/node-pty/prebuilds/win32-x64/conpty.pdb',
  'node_modules/node-pty/prebuilds/win32-x64/conpty_console_list.pdb',
  'node_modules/zod/src/v4/mini/tests/string.test.ts',
]), [
  'apps/server/dist/T3Win7McpElicitation.mjs',
  'apps/server/dist/client/assets/T3Win7McpElicitation.js',
  'apps/server/dist/client/assets/T3Win7CodexSettingsPanel.js',
  'apps/server/dist/client/assets/T3Win7CodexInteropPanel.js',
  'apps/server/dist/T3Win7CodexReview.mjs',
  'apps/server/dist/client/assets/T3Win7CodexReviewPanel.js',
  'apps/server/dist/T3Win7CodexSessionRecovery.mjs',
  'apps/server/dist/client/assets/T3Win7CodexSessionRecovery.js',
]);
