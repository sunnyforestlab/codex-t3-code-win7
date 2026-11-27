import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { patchPortableServiceLauncher, patchPortableServiceManager } from './PatchPortableService.mjs';

function replaceOnce(text, original, replacement) {
  if (text.split(original).length !== 2) throw new Error('T3 计划任务查询入口与固定产物不匹配。');
  return text.replace(original, replacement);
}

export function patchScheduledTask(scratch, managedRuntime) {
  const launcher = join(scratch, 'apps', 'server', 'dist', 'serviceLauncher-CrRAwlOG.mjs');
  const source = readFileSync(launcher);
  if (createHash('sha256').update(source).digest('hex') !== '043d08c2d3544e647550c7644db50de1b64f6bb394739d77bf55584f3ad53b8b') {
    throw new Error('T3 服务启动器与锁定版本不符。');
  }

  const nativeLauncher = `const runSchtasks = (...args) => NodeUtil.promisify(NodeChildProcess.execFile)("schtasks", args, {
	windowsHide: true,
	timeout: 3e4
});`;
  // Win7 的 schtasks 缺少 /HRESULT，部分语言版本也无法读出 /XML。
  // 用任务计划程序 COM 读取同一个任务，保留原始 HRESULT 与启用状态。
  const compatibleLauncher = String.raw`const usesLegacyTaskScheduler = () => process.platform === "win32" && NodeOS.release().startsWith("6.1.");
export function win7ScheduledTaskQuery(taskName) {
	if (!usesLegacyTaskScheduler()) return;
	const systemRoot = process.env.SystemRoot || "C:\\Windows";
	const runtime = NodePath.join(NodePath.dirname(process.execPath), "resources", "runtime");
	return {
		command: NodePath.join(systemRoot, "System32", "cscript.exe"),
		args: ["//B", "//NoLogo", NodePath.join(runtime, "QueryScheduledTask.vbs"), taskName],
	};
}
// Win7 的 schtasks 按系统代码页解读无 BOM 的 XML。提交 UTF-16 副本，保留 UTF-8 的原配置。
export async function prepareWin7TaskRegistration(args) {
	const index = args.indexOf("/XML") + 1;
	if (index === 0 || args[index] === undefined) throw new Error("Scheduled task XML path is missing.");
	const xml = await NodeFSP.readFile(args[index], "utf8");
	const directory = await NodeFSP.mkdtemp(NodePath.join(NodeOS.tmpdir(), "t3-win7-task-"));
	const cleanup = () => NodeFSP.rm(directory, { recursive: true, force: true }).catch(() => {});
	try {
		const file = NodePath.join(directory, "task.xml");
		await NodeFSP.writeFile(file, "\uFEFF" + xml, "utf16le");
		const registeredArgs = [...args];
		registeredArgs[index] = file;
		return { args: registeredArgs, cleanup };
	} catch (error) {
		await cleanup();
		throw error;
	}
}
const runSchtasks = async (...args) => {
	const query = args[0] === "/Query" ? win7ScheduledTaskQuery(args[2]) : undefined;
	const registration = args[0] === "/Create" && usesLegacyTaskScheduler() ? await prepareWin7TaskRegistration(args) : undefined;
	try {
		return await NodeUtil.promisify(NodeChildProcess.execFile)(query?.command ?? "schtasks", query?.args ?? registration?.args ?? args, {
			windowsHide: true,
			timeout: 3e4
		});
	} finally {
		await registration?.cleanup();
	}
};`;
  const scheduledLauncher = replaceOnce(source.toString('utf8'), nativeLauncher, compatibleLauncher);
  writeFileSync(launcher, patchPortableServiceLauncher(scheduledLauncher));

  let runtime = replaceOnce(managedRuntime, 'y as disabledServiceTask } from "./serviceLauncher-CrRAwlOG.mjs";',
    'y as disabledServiceTask, win7ScheduledTaskQuery } from "./serviceLauncher-CrRAwlOG.mjs";');
  const windowsTask = '\tconst windowsTask = ["/TN", windowsSession.taskName];';
  runtime = replaceOnce(runtime, windowsTask, `${windowsTask}
	const queryWindowsTask = (format) => runner.run({
		...(win7ScheduledTaskQuery(windowsSession.taskName) ?? {
			command: "schtasks", args: ["/Query", ...windowsTask, format]
		}),
		timeout: seconds(5)
	});`);
  runtime = replaceOnce(runtime, `runner.run({
			command: "schtasks",
			args: [
				"/Query",
				...windowsTask,
				"/HRESULT"
			],
			timeout: seconds(5)
		})`, 'queryWindowsTask("/HRESULT")');
  runtime = replaceOnce(runtime, `probe("schtasks", [
			"/Query",
			...windowsTask,
			"/XML"
		])`, 'queryWindowsTask("/XML").pipe(option$1)');
  runtime = replaceOnce(runtime, `probe("schtasks", [
			"/Query",
			"/TN",
			windowsSession.taskName,
			"/XML"
		])`, 'queryWindowsTask("/XML").pipe(option$1)');
  runtime = replaceOnce(runtime, `const runStep = fn("cloud.boot_service.run_step")(function* (step, command, args, options) {
		return yield* runner.run({
			command,
			args,`, `const runStep = fn("cloud.boot_service.run_step")(function* (step, command, args, options) {
		const run = (commandArgs) => runner.run({
			command,
			args: commandArgs,`);
  runtime = replaceOnce(runtime, `})), tapError$1(logFailure));
	});
	const runSteps = (steps) =>`, `})), tapError$1(logFailure));
		if (command !== "schtasks" || args[0] !== "/Create" || !win7ScheduledTaskQuery(windowsSession.taskName)) return yield* run(args);
		return yield* acquireUseRelease(tryPromise({
			try: () => prepareWin7TaskRegistration(args),
			catch: (cause) => new BootServiceCommandError({ step, cause })
		}), (registration) => run(registration.args), (registration) => promise(() => registration.cleanup()));
	});
	const runSteps = (steps) =>`);
  return patchPortableServiceManager(runtime);
}
