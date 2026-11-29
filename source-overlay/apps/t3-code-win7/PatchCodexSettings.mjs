import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const readSource = (file) => readFileSync(new URL(file, import.meta.url), 'utf8');
const method = 't3Win7.codexSettings';

function replace(text, anchor, replacement) {
  if (text.split(anchor).length !== 2) throw new Error(`Codex settings anchor mismatch: ${anchor}`);
  return text.replace(anchor, () => replacement);
}

function edit(dir, file, transform) {
  const path = join(dir, file);
  writeFileSync(path, transform(readFileSync(path, 'utf8')));
}

const wsHandler = `		[${JSON.stringify(method)}]: fnUntraced(function* (input) {
			const threadAction = input.action === 'thread-memory' || input.action === 'set-thread-memory';
			let instanceId = input.instanceId;
			let nativeId;
			let cwd;
			if (threadAction) {
				if (!input.threadId) return { error: 'Open a Codex chat first.' };
				const projection = yield* threadManagement.getThreadRecords(input.threadId, ['providerThreads']);
				const thread = projection.providerThreads.find((row) => row.id === projection.thread.activeProviderThreadId)
					?? projection.providerThreads.at(-1);
				if (thread?.driver !== 'codex' || !thread.nativeThreadRef?.nativeId) return { error: 'Start a Codex chat before changing its memory mode.' };
				instanceId = thread.providerInstanceId;
				nativeId = thread.nativeThreadRef.nativeId;
				cwd = projection.thread.worktreePath ?? undefined;
				if (thread.providerSessionId) {
					const runtime = getOrNull(yield* providerSessionsV2.get(thread.providerSessionId));
					if (runtime?.t3Win7ThreadMemory) return yield* runtime.t3Win7ThreadMemory(input, cwd, nativeId);
				}
			}
			if (!instanceId) return { error: 'Select a Codex profile first.' };
			const instance = yield* providerInstances.getInstance(instanceId);
			if (!instance?.enabled || !instance.t3Win7CodexSettings) return { error: 'This Codex profile is unavailable.' };
			const result = yield* instance.t3Win7CodexSettings(input, cwd, nativeId);
			if (['install', 'uninstall', 'set-plugin'].includes(input.action)) yield* t3Win7InvalidateCodexSkills(instanceId);
			return result;
		}, (effect) => effect.pipe(orElseSucceed(() => ({ error: 'Codex could not complete this operation.' })))),
`;

export function patchCodexSettings(scratch) {
  const dist = join(scratch, 'apps/server/dist');
  const assets = join(dist, 'client/assets');
  edit(dist, 'ManagedEndpointRuntime-BwLSmT4D.mjs', (source) => {
    source = replace(source, 'const WsServerRefreshProvidersRpc =', `const T3Win7CodexSettingsRpc = make$83(${JSON.stringify(method)}, {
	payload: Struct({action: TrimmedNonEmptyString, instanceId: optional(TrimmedNonEmptyString), threadId: optional(ThreadId),
		pluginId: optional(String$2), store: optional(String$2), enabled: optional(Boolean$2), available: optional(Boolean$2)}),
	success: Unknown,
	error: EnvironmentAuthorizationError
});\nconst WsServerRefreshProvidersRpc =`);
    return replace(source, 'WsServerGetConfigRpc, WsServerRefreshProvidersRpc,',
      'WsServerGetConfigRpc, T3Win7CodexSettingsRpc, WsServerRefreshProvidersRpc,');
  });
  edit(dist, 'server-hANTJVk5.mjs', (source) => {
    source = replace(source, 'function makeCodexMaintenanceResolver(sharedHomePath) {',
      `${readSource('./CodexSettingsServer.js')}\nfunction makeCodexMaintenanceResolver(sharedHomePath) {`);
    source = replace(source, '\t\tconst accountKey = homeLayout.effectiveHomePath ?? homeLayout.sharedHomePath;', `		const t3Win7Settings = (input, cwd, threadId) => gen(function* () {
			const { client, initialize } = yield* withCodexAppServerClient({
				binaryPath: effectiveConfig.binaryPath, homePath: effectiveConfig.homePath,
				launchArgs: resolveCodexLaunchArgs(effectiveConfig.launchArgs, processEnv),
				cwd: cwd ?? process.cwd(), environment: processEnv
			});
			return yield* t3Win7CodexSettings(client, initialize, input, cwd, threadId);
		}).pipe(scoped, timeout('40 seconds'), provideService(ChildProcessSpawner, spawner));
		const accountKey = homeLayout.effectiveHomePath ?? homeLayout.sharedHomePath;`);
    source = replace(source, '\t\t\tconsumeResetCredit,\n\t\t\torchestrationAdapter,',
      '\t\t\tconsumeResetCredit,\n\t\t\tt3Win7CodexSettings: t3Win7Settings,\n\t\t\torchestrationAdapter,');
    source = replace(source, '\t\t\tconst initialized = yield* make$99(false);\n\t\t\tconst initializeTimeout',
      '\t\t\tlet t3Win7Initialized;\n\t\t\tconst initialized = yield* make$99(false);\n\t\t\tconst initializeTimeout');
    source = replace(source, 'map((response) => response.userAgent), catchTags({ CodexAppServerRequestError:',
      'map((response) => {t3Win7Initialized=response;return response.userAgent}), catchTags({ CodexAppServerRequestError:');
    source = replace(source, '\t\t\tconst runtime = {\n\t\t\t\tinstanceId: adapterOptions.instanceId,\n\t\t\t\tdriver: CODEX_PROVIDER,',
      `\t\t\tconst runtime = {
\t\t\t\tt3Win7ThreadMemory: (input, cwd, nativeId) => ensureInitialized.pipe(andThen(suspend(() =>
\t\t\t\t\tt3Win7Initialized?.codexHome ? gen(() => t3Win7CodexSettings(client, t3Win7Initialized, input, cwd, nativeId))
\t\t\t\t\t: succeed({ error: 'Codex has not saved a readable memory mode for this chat.' })) )),
\t\t\t\tinstanceId: adapterOptions.instanceId,
\t\t\t\tdriver: CODEX_PROVIDER,`);
    source = replace(source, '\t[WS_METHODS.serverRefreshProviders]: AuthOrchestrationReadScope,',
      `\t[${JSON.stringify(method)}]: AuthProvidersManageScope,\n\t[WS_METHODS.serverRefreshProviders]: AuthOrchestrationReadScope,`);
    source = replace(source, 'const requiredScopesForRpcCall = (method, payload) => {',
      `const requiredScopesForRpcCall = (method, payload) => {\n\tif (method === ${JSON.stringify(method)} && (payload.action === 'thread-memory' || payload.action === 'set-thread-memory')) return [AuthOrchestrationOperateScope];`);
    source = replace(source, '\t[WS_METHODS.serverRefreshProviders]: "server",',
      `\t[${JSON.stringify(method)}]: "provider",\n\t[WS_METHODS.serverRefreshProviders]: "server",`);
    return replace(source, '\t\t[WS_METHODS.serverRefreshProviders]: fnUntraced(function* (input) {',
      `${wsHandler}\t\t[WS_METHODS.serverRefreshProviders]: fnUntraced(function* (input) {`);
  });
  edit(assets, 'utils-CwRPUyFv.js', (source) => {
    source = replace(source, 'HGe=EVe(FGe,RVe,zVe,BVe,', `HGe=EVe(FGe,RVe,zVe,BVe,X(${JSON.stringify(method)},{payload:I({action:K,instanceId:j(K),threadId:j(J),pluginId:j(N),store:j(N),enabled:j(F),available:j(F)}),success:Gy,error:Y}),`);
    return replace(source, 'function gH(e,t){', `function gH(e,t){if(e===${JSON.stringify(method)})return[t?.action===\"thread-memory\"||t?.action===\"set-thread-memory\"?lD:dD];`);
  });
  edit(assets, 'settingsSearch-DjR_uMu-.js', (source) => {
    source = replace(source, '"/settings/providers":q(`Providers`),',
      '"/settings/providers":q(`Providers`),"/settings/codex-plugins":q(`Codex plugins`),');
    return replace(source, '`/settings/providers`,`/settings/threads`', '`/settings/providers`,`/settings/codex-plugins`,`/settings/threads`');
  });
  edit(assets, '_chat.settings-DQE-vk1K.js', (source) => {
    source = replace(source, '"/settings/providers":c,', '"/settings/providers":c,"/settings/codex-plugins":c,');
    source = replace(source, 'r.pathname===`/settings/model-providers`?', 'r.pathname===`/settings/model-providers`||r.pathname===`/settings/codex-plugins`?');
    return replace(source, 'a=i===`/settings/model-providers`||', 'a=i===`/settings/codex-plugins`||i===`/settings/model-providers`||');
  });
  edit(assets, 'main-fgzYaqEM.js', (source) => {
    const route = source.match(/component:rd\(\(\)=>n\(\(\)=>import\(`\.\/_chat\.settings\.providers-CMJUN38O\.js`\),__vite__mapDeps\(\[[\d,]+\]\)\),`modelProvidersComponent`\)/u)?.[0];
    if (!route) throw new Error('Codex plugin page could not find the provider route.');
    source = replace(source, `${route}}),`, `${route}}),T3Win7CodexPluginsRoute=td(\`/_chat/settings/codex-plugins\`)({${route.replace('modelProvidersComponent', 'codexPluginsComponent')}}),`);
    const mount = 'ChatSettingsModelProvidersRoute:T3Win7ModelProvidersChild,';
    const child = 'T3Win7ModelProvidersChild=T3Win7ModelProvidersRoute.update({id:`/model-providers`,path:`/model-providers`,getParentRoute:()=>O9}),';
    source = replace(source, child, `${child}T3Win7CodexPluginsChild=T3Win7CodexPluginsRoute.update({id:\`/codex-plugins\`,path:\`/codex-plugins\`,getParentRoute:()=>O9}),`);
    return replace(source, mount, `${mount}ChatSettingsCodexPluginsRoute:T3Win7CodexPluginsChild,`);
  });
  const panel = readSource('./CodexSettingsPanel.js');
  writeFileSync(join(assets, 'T3Win7CodexSettingsPanel.js'), panel);
  edit(assets, '_chat.settings.providers-CMJUN38O.js', (source) => source + `
import { T3Win7CodexSettingsPage } from './T3Win7CodexSettingsPanel.js';
function T3Win7CodexPluginsPage(){
  const { environment } = jt();
  return $.jsx(Et,{className:'@container/providers gap-8',children:environment
    ? $.jsx(T3Win7CodexPluginProfiles,{id:environment.environmentId})
    : $.jsx(T3Win7CodexSettingsPage,{})});
}
function T3Win7CodexPluginProfiles({id}){
  const providers = d(ae(id));
  const profiles = providers.filter((provider) => provider.enabled && provider.driver === 'codex');
  return $.jsx(T3Win7CodexSettingsPage,{environmentId:id,profiles});
}
export { T3Win7CodexPluginsPage as codexPluginsComponent };\n`);
  edit(assets, '_chat-DP8lnLFE.js', (source) => {
    const anchor = 'ref:_,className:re,onContextMenu:K,children:[ce,X]';
    return `import { T3Win7ThreadMemory } from './T3Win7CodexSettingsPanel.js';\n` + replace(source, anchor,
      'ref:_,className:re,onContextMenu:K,children:[ce,X,o&&r?(0,$.jsx)(T3Win7ThreadMemory,{environmentId:n,threadId:r},n+":"+r):null]');
  });
  const messages = panel.match(/const chinese = (\{[\s\S]+?\n\});/u)?.[1];
  if (!messages) throw new Error('Codex settings Chinese catalog not found.');
  edit(assets, 'zh-P9d3p48U.js', (source) => replace(source, ';export{',
    `;Object.assign(T,Object.fromEntries(Object.entries(${messages}).map(([key,value])=>['t3-win7:'+key,value])));export{`));
}
