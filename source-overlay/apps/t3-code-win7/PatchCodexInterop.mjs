import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const method = 't3Win7.codexInterop';
const readLocal = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');

function replace(source, before, after) {
  if (source.split(before).length !== 2) throw new Error(`Codex CLI session anchor mismatch: ${before}`);
  return source.replace(before, () => after);
}

function edit(dir, name, transform) {
  const path = join(dir, name);
  writeFileSync(path, transform(readFileSync(path, 'utf8')));
}

export function patchCodexInterop(scratch) {
  const dist = join(scratch, 'apps/server/dist');
  const assets = join(dist, 'client/assets');
  edit(dist, 'ManagedEndpointRuntime-BwLSmT4D.mjs', (source) => {
    source = replace(source, 'const WsServerRefreshProvidersRpc =', `const T3Win7CodexInteropRpc = make$83(${JSON.stringify(method)}, {
  payload: Struct({action: TrimmedNonEmptyString, projectId: ProjectId, instanceId: optional(ProviderInstanceId),
    threadId: optional(ThreadId), nativeId: optional(TrimmedNonEmptyString), cursor: optional(TrimmedNonEmptyString)}),
  success: Unknown,
  error: EnvironmentAuthorizationError
});\nconst WsServerRefreshProvidersRpc =`);
    return replace(source, 'WsServerRefreshProvidersRpc,', 'T3Win7CodexInteropRpc, WsServerRefreshProvidersRpc,');
  });

  edit(dist, 'server-hANTJVk5.mjs', (source) => {
    source = replace(source, 'function makeCodexMaintenanceResolver(sharedHomePath) {',
      `${readLocal('./CodexInteropServer.js')}\nfunction makeCodexMaintenanceResolver(sharedHomePath) {`);
    source = replace(source, '\t\tconst accountKey = homeLayout.effectiveHomePath ?? homeLayout.sharedHomePath;', `		const t3Win7CodexSession = (input, cwd) => gen(function* () {
			const { client } = yield* withCodexAppServerClient({
				binaryPath: effectiveConfig.binaryPath, homePath: effectiveConfig.homePath,
				launchArgs: resolveCodexLaunchArgs(effectiveConfig.launchArgs, processEnv), cwd, environment: processEnv
			});
			return yield* t3Win7CodexSessionRequest(client, input, cwd);
		}).pipe(scoped, timeout('40 seconds'), provideService(ChildProcessSpawner, spawner));
		const accountKey = homeLayout.effectiveHomePath ?? homeLayout.sharedHomePath;`);
    source = replace(source, '\t\t\tt3Win7CodexSettings: t3Win7Settings,',
      '\t\t\tt3Win7CodexSettings: t3Win7Settings,\n\t\t\tt3Win7CodexSession,');
    const indent = '\t'.repeat(6);
    const codexSnapshot = source.indexOf('readThreadSnapshot: fn("CodexAdapterV2.readThreadSnapshot")');
    const codexSnapshotEnd = source.indexOf('rollbackThread: fn("CodexAdapterV2.rollbackThread")', codexSnapshot);
    if (codexSnapshot < 0 || codexSnapshotEnd < 0) throw new Error('Codex snapshot handler is unavailable.');
    source = source.slice(0, codexSnapshot) + replace(source.slice(codexSnapshot, codexSnapshotEnd),
      `${indent}messages: [],\n${indent}runtimeRequests: [],\n${indent}providerPayload: response.thread`,
      `${indent}messages: t3Win7CodexTranscript(response.thread),\n${indent}reasoningMessageIds: [],\n${indent}runtimeRequests: [],\n${indent}providerPayload: response.thread`) + source.slice(codexSnapshotEnd);
    source = replace(source, '\t[WS_METHODS.serverImportAcpRegistrySession]: AuthOrchestrationOperateScope,',
      `\t[${JSON.stringify(method)}]: AuthOrchestrationReadScope,\n\t[WS_METHODS.serverImportAcpRegistrySession]: AuthOrchestrationOperateScope,`);
    source = replace(source, 'const requiredScopesForRpcCall = (method, payload) => {',
      `const requiredScopesForRpcCall = (method, payload) => {\n\tif (method === ${JSON.stringify(method)} && ['resume', 'copy'].includes(payload.action)) return [AuthOrchestrationOperateScope];`);
    source = replace(source, '\t[WS_METHODS.serverImportAcpRegistrySession]: "server",',
      `\t[${JSON.stringify(method)}]: "provider",\n\t[WS_METHODS.serverImportAcpRegistrySession]: "server",`);
    const handler = '\t\t[WS_METHODS.serverImportAcpRegistrySession]: (input) => annotateCurrentSpan({';
    return replace(source, handler, `		[${JSON.stringify(method)}]: (input) => t3Win7CodexInteropHandler({
			projectService, providerRegistry, providerInstances, acpRegistrySessions, threadLaunch,
			threadManagement, providerSessionsV2, agentSessionImporter, startup, serverCommandId
		}, input).pipe(orElseSucceed(() => ({ error: 'Codex could not open this session.' }))),
${handler}`);
  });

  edit(dist, 'runtimeLayer-CMUqXtti.mjs', (source) => {
    source = replace(source, '\treturn ProviderSessionManagerV2.of({\n\t\tshutdown,', `	return ProviderSessionManagerV2.of({
		t3Win7HasLoadedThread: (providerSessionId, threadId) => get$7(sessions).pipe(map((current) =>
			current.get(sessionKey(providerSessionId))?.loadedProviderThreadKeyByThread.has(threadId) === true)),
		shutdown,`);
    return source;
  });

  edit(assets, 'utils-CwRPUyFv.js', (source) => {
    const anchor = 'HGe=EVe(FGe,RVe,zVe,BVe,';
    source = replace(source, anchor, `${anchor}X(${JSON.stringify(method)},{payload:I({action:K,projectId:K,instanceId:j(K),threadId:j(J),nativeId:j(K),cursor:j(K)}),success:Gy,error:Y}),`);
    return replace(source, 'function gH(e,t){',
      `function gH(e,t){if(e===${JSON.stringify(method)}&&['resume','copy'].includes(t?.action))return[lD];`);
  });

  const panel = readLocal('./CodexInteropPanel.js');
  writeFileSync(join(assets, 'T3Win7CodexInteropPanel.js'), panel);
  edit(assets, 'main-fgzYaqEM.js', (source) => {
    const anchor = 't[48]!==b||t[49]!==O?(k=(0,Z.jsxs)(`li`,{"data-testid":`sidebar-project-folder`,className:`group/project-folder relative mt-2 list-none first:mt-0`,children:[b,O]}),t[48]=b,t[49]=O,t[50]=k)';
    const newRow = 't[48]!==b||t[49]!==O||t[51]!==n?(k=(0,Z.jsxs)(`li`,{"data-testid":`sidebar-project-folder`,className:`group/project-folder relative mt-2 list-none first:mt-0`,children:[b,O,(0,Z.jsx)(T3Win7CodexInterop,{environmentId:n.environmentId,projectId:n.id,compact:true})]}),t[48]=b,t[49]=O,t[50]=k,t[51]=n)';
    const rowStart = 'let k;return ' + anchor;
    source = replace(source, 'let t=(0,Q.c)(51),{group:n,collapsed:r,hiddenThreads:i}=e',
      'let t=(0,Q.c)(52),{group:n,collapsed:r,hiddenThreads:i}=e');
    return `import { T3Win7CodexInterop } from './T3Win7CodexInteropPanel.js';\n` + replace(source, rowStart, 'let k;return ' + newRow);
  });
  const messages = panel.match(/const chinese = (\{[\s\S]+?\n\});/u)?.[1];
  if (!messages) throw new Error('Codex CLI session translations missing.');
  edit(assets, 'zh-P9d3p48U.js', (source) => replace(source, ';export{',
    `;Object.assign(T,Object.fromEntries(Object.entries(${messages}).map(([key,value])=>['t3-win7:'+key,value])));export{`));
}
