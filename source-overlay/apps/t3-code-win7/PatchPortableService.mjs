function replaceOnce(text, original, replacement) {
  if (text.split(original).length !== 2) throw new Error('T3 便携服务入口与固定产物不匹配。');
  return text.replace(original, () => replacement);
}

export function patchPortableServiceLauncher(text) {
  const exists = 'async function runtimeExists(baseDir, version) {';
  let source = replaceOnce(text, exists, `// Win7 只运行同一发行版随包的服务，不下载依赖较新系统 API 的原版 t3.exe。
export function win7PortableServiceRuntime(version = "0.1.10") {
	if (version !== "0.1.10" || process.platform !== "win32" || !NodeOS.release().startsWith("6.1.")) return;
	if (NodePath.basename(process.execPath).toLowerCase() !== "t3 code win7.exe") return;
	const resources = NodePath.join(NodePath.dirname(process.execPath), "resources");
	return {
		command: process.execPath,
		args: [NodePath.join(resources, "server.asar", "apps", "server", "dist", "bin.mjs")],
		env: { ELECTRON_RUN_AS_NODE: "1" },
		pwsh: NodePath.join(resources, "runtime", "pwsh", "pwsh.exe"),
		launcher: NodePath.join(resources, "runtime", "LaunchT3Service.ps1")
	};
}
${exists}
	const portable = win7PortableServiceRuntime(version);
	if (portable) return NodeFS.existsSync(portable.args[0]);`);
  source = replaceOnce(source, ' "--base-dir" "([^"]*)"/.exec(contents)', ' "(?:--base-dir|-BaseDirectory)" "([^"]*)"/.exec(contents)');
  source = replaceOnce(source, 'const spawnArguments = runtimeSpawnArguments(paths);', `const portable = win7PortableServiceRuntime(version);
		const spawnArguments = portable ? { command: portable.command, args: [...portable.args, "serve"] } : runtimeSpawnArguments(paths);`);
  source = replaceOnce(source, '...this.#environment,\n\t\t\t\t[SERVICE_LAUNCHER_CONTEXT_ENV]', '...this.#environment,\n\t\t\t\t...portable?.env,\n\t\t\t\t[SERVICE_LAUNCHER_CONTEXT_ENV]');
  source = replaceOnce(source, 'const watchConsole = windows && process.stdin.isTTY === true;', `// Win7 的计划任务进程关闭管道后，继续使用同一服务退出流程。
		const watchPipe = windows && process.env.T3CODE_WIN7_SERVICE_STDIN === "1";
		const watchConsole = windows && (process.stdin.isTTY === true || watchPipe);`);
  source = replaceOnce(source, 'process.stdin.once("close", onConsoleLost);', 'process.stdin.once("close", onConsoleLost);\n\t\t\tif (watchPipe) process.stdin.once("end", onConsoleLost);');
  return replaceOnce(source, 'process.stdin.off("close", onConsoleLost);', 'process.stdin.off("close", onConsoleLost);\n\t\t\tprocess.stdin.off("end", onConsoleLost);');
}

export function patchPortableServiceManager(text) {
  let source = replaceOnce(text, 'disabledServiceTask, win7ScheduledTaskQuery }', 'disabledServiceTask, prepareWin7TaskRegistration, win7ScheduledTaskQuery, win7PortableServiceRuntime }');
  source = replaceOnce(source, 'function renderBootServiceTask(plan, options) {', `function renderBootServiceTask(plan, options) {
	const portable = win7PortableServiceRuntime();`);
  const action = '`      <Command>${escapeXmlText(options.conhostPath)}</Command>`,\n\t\t`      <Arguments>--headless ${escapeXmlText(launcherArguments)}</Arguments>`,';
  source = replaceOnce(source, action, [
    '`      <Command>${escapeXmlText(portable?.pwsh ?? options.conhostPath)}</Command>`,',
    '\t\t`      <Arguments>${escapeXmlText(portable',
    '\t\t\t? ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-File", portable.launcher, "-LocalData", options.localAppData, "-RoamingData", options.roamingAppData, "-BaseDirectory", plan.baseDir, "-LogFile", plan.logPath, "-ServiceUnit", BOOT_SERVICE_TASK_FILE].map(quoteWindowsArgument).join(" ")',
    '\t\t\t: "--headless " + launcherArguments)}</Arguments>`,',
  ].join('\n'));
  source = replaceOnce(source, 'localAppData: yield* windowsVariable("LOCALAPPDATA"),', 'localAppData: yield* windowsVariable("LOCALAPPDATA"),\n\t\troamingAppData: yield* windowsVariable("APPDATA"),');
  source = replaceOnce(source, 'homeDir: input.homeDir,\n\t\t\tconhostPath:', 'homeDir: input.homeDir,\n\t\t\tlocalAppData: input.session.localAppData,\n\t\t\troamingAppData: input.session.roamingAppData,\n\t\t\tconhostPath:');
  source = replaceOnce(source, 'const runtimePaths = pinnedRuntimePaths(path, input.baseDir, input.cliVersion, platform);', `const runtimePaths = pinnedRuntimePaths(path, input.baseDir, input.cliVersion, platform);
	const portable = win7PortableServiceRuntime(input.cliVersion);`);
  source = replaceOnce(source, 'yield* ensurePinnedRuntimeInstalled({\n\t\t\tbaseDir: input.baseDir,', String.raw`if (portable) {
			const checked = yield* runner.run({
				command: portable.command,
				args: [...portable.args, "--version"],
				env: portable.env,
				timeout: seconds(30)
			}).pipe(mapError((cause) => new BootServiceCommandError({ step: "verifying the bundled Win7 runtime", cause })));
			if (checked.code !== 0 || /\bv(\S+)\s*$/.exec(checked.stdout)?.[1] !== input.cliVersion) {
				return yield* new BootServiceCommandError({
					step: "verifying the bundled Win7 runtime",
					exitCode: Number(checked.code),
					stdoutLength: checked.stdout.length,
					stderrLength: checked.stderr.length
				});
			}
		} else yield* ensurePinnedRuntimeInstalled({
			baseDir: input.baseDir,`);
  source = replaceOnce(source, 'fs.exists(runtimePaths.entryPath),', 'fs.exists(portable?.args[0] ?? runtimePaths.entryPath),');
  return replaceOnce(source, 'runtimeEntryExists && isSome(runtimeSentinel) && runtimeSentinel.value.trim() === input.cliVersion && state?',
    'runtimeEntryExists && (portable !== undefined || (isSome(runtimeSentinel) && runtimeSentinel.value.trim() === input.cliVersion)) && state?');
}
