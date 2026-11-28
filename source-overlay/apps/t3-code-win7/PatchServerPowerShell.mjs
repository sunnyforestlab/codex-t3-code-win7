import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

function replaceOnce(text, original, replacement) {
  if (text.split(original).length !== 2) throw new Error('T3 服务端 PowerShell 入口与固定产物不匹配。');
  return text.replace(original, () => replacement);
}

// 这些入口在不同的服务端模块内，统一从便携应用的运行时目录定位 PowerShell 7。
const bundledPowerShell = [
  'const win7ServerPowerShell = process.platform === "win32" && NodeOS.release().startsWith("6.1.")',
  '\t? NodePath.join(NodePath.dirname(process.execPath), "resources", "runtime", "pwsh", "pwsh.exe")',
  '\t: undefined;',
].join('\n');
const systemPowerShell = '"powershell.exe"';
const powerShellCommand = `(win7ServerPowerShell ?? ${systemPowerShell})`;

export function patchServerPowerShell(scratch) {
  const browserCommand = '`${resolveWindowsRoot(env)}\\\\System32\\\\WindowsPowerShell\\\\v1.0\\\\powershell.exe`';
  const shellCandidates = 'const WINDOWS_SHELL_CANDIDATES = ["pwsh.exe", "powershell.exe"];';
  const maintenanceCommand = '[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false); Get-CimInstance Win32_Process | Select-Object -ExpandProperty CommandLine';
  // Win7 的 CIM 查询无法读取进程，使用本机 WMIC 并保留原有失败处理。
  const win7MaintenanceCommand = String.raw`[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false); & "$env:SystemRoot\System32\wbem\wmic.exe" process get CommandLine /value; exit $LASTEXITCODE`;
  const inhibitorEntry = 'function inhibitorCommand(platform, serverPid) {';
  const nativeInhibitor = [
    inhibitorEntry,
    '\tif (platform === "win32" && win7ServerPowerShell) return {',
    '\t\tcommand: NodePath.join(NodePath.dirname(process.execPath), "T3 Code Launcher.exe"),',
    '\t\targs: ["--keep-awake", String(serverPid)]',
    '\t};',
  ].join('\n');
  const modules = [
    ['serviceLauncher-CrRAwlOG.mjs', [
      ['windows ? "powershell.exe" : "ps"', `windows ? ${powerShellCommand} : "ps"`],
    ]],
    ['relayTracing-DzPH5i5n.mjs', [
      [`return ${browserCommand};`, `return win7ServerPowerShell ?? ${browserCommand};`],
    ]],
    ['server-hANTJVk5.mjs', [
      [inhibitorEntry, nativeInhibitor],
    ]],
    ['ManagedEndpointRuntime-BwLSmT4D.mjs', [
      [shellCandidates, 'const WINDOWS_SHELL_CANDIDATES = win7ServerPowerShell ? [win7ServerPowerShell] : ["pwsh.exe", "powershell.exe"];'],
      [`command: ${systemPowerShell},`, `command: ${powerShellCommand},`],
      [JSON.stringify(maintenanceCommand), `win7ServerPowerShell ? ${JSON.stringify(win7MaintenanceCommand)} : ${JSON.stringify(maintenanceCommand)}`],
    ]],
  ];
  for (const [name, replacements] of modules) {
    const file = join(scratch, 'apps', 'server', 'dist', name);
    const osImport = 'import * as NodeOS from "node:os";';
    let source = replaceOnce(readFileSync(file, 'utf8'), osImport, `${osImport}\n${bundledPowerShell}`);
    for (const [original, replacement] of replacements) {
      source = replaceOnce(source, original, replacement);
    }
    writeFileSync(file, source);
  }
}
