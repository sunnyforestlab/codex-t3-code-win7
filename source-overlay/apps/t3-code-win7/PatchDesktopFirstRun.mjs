import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { patchCodexSetupStatus } from './PatchCodexSetupStatus.mjs';

export function patchDesktopStartup(source) {
  const environmentAnchor = 'node_path = __toESM(node_path, 1);';
  const cliGate = 'if (!environment.isPackaged || (yield* exists(firstLaunchMarker))) return;';
  if (source.split(environmentAnchor).length !== 2 || source.split(cliGate).length !== 2) {
    throw new Error('T3 desktop startup does not match the pinned release.');
  }

  // Set up the installed desktop even when Windows launches Electron directly.
  const startupEnvironment = `
if (process.platform === "win32" && process.env.LOCALAPPDATA) {
	const data = node_path.join(process.env.LOCALAPPDATA, "T3 Code Win7");
	process.env.T3CODE_HOME ||= node_path.join(data, "t3");
	process.env.CODEX_HOME ||= node_path.join(data, "codex");
	node_fs.mkdirSync(process.env.CODEX_HOME, { recursive: true });
	process.env.T3CODE_DISABLE_AUTO_UPDATE = "true";
	process.env.T3_WIN7_DESKTOP = "1";
	const runtime = node_path.join(process.resourcesPath, "runtime");
	const bundledTools = [node_path.join(runtime, "bin"), node_path.join(runtime, "pwsh")];
	const bundled = new Set(bundledTools.map((entry) => entry.toLowerCase()));
	const current = (process.env.PATH ?? "").split(";").filter((entry) => entry && !bundled.has(entry.toLowerCase()));
	process.env.PATH = [...bundledTools, ...current].join(";");
}`;
  return source.replace(environmentAnchor, () => environmentAnchor + startupEnvironment)
    .replace(cliGate, () => cliGate.replace('!environment.isPackaged', 'environment.platform === "win32" || !environment.isPackaged'));
}

export function patchDesktopFirstRun(scratch) {
  patchCodexSetupStatus(scratch);
  const main = join(scratch, 'apps', 'server', 'dist', 'client', 'assets', 'main-fgzYaqEM.js');
  const source = readFileSync(main, 'utf8');
  const firstRunGate = 'Z.jsxs)(w5,{enabled:i,hostedStatic:r.status===`hosted-static`,children:';
  if (source.split(firstRunGate).length !== 2) throw new Error('T3 first-run gate does not match the pinned release.');
  // The desktop launches with the default Codex instance and the bundled binary on PATH.
  // Skip automatic setup here while leaving the manual Welcome route and provider checks intact.
  const desktopGate = firstRunGate.replace('enabled:i,', 'enabled:i&&typeof window.t3Win7ModelConfig!=="function",');
  writeFileSync(main, source.replace(firstRunGate, desktopGate));
}
