import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const method = '"t3Win7.codexReview"';
const readSource = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');

function replace(source, anchor, replacement) {
  if (source.split(anchor).length !== 2) throw new Error(`Codex review anchor mismatch: ${anchor}`);
  return source.replace(anchor, () => replacement);
}

function edit(dir, file, transform) {
  const path = join(dir, file);
  writeFileSync(path, transform(readFileSync(path, 'utf8')));
}

export function patchCodexReview(scratch) {
  const dist = join(scratch, 'apps/server/dist');
  const assets = join(dist, 'client/assets');
  edit(dist, 'ManagedEndpointRuntime-BwLSmT4D.mjs', (source) => {
    source = replace(source, 'const WsReviewGetDiffPreviewRpc =', `const T3Win7CodexReviewRpc = make$83(${method}, {
	payload: Struct({action: Literals(['start', 'status', 'cancel', 'draft', 'location']), threadId: ThreadId,
		reviewId: optional(TrimmedNonEmptyString), cwd: optional(TrimmedNonEmptyString),
		scope: optional(Literals(['uncommittedChanges', 'baseBranch'])), branch: optional(TrimmedNonEmptyString), index: optional(NonNegativeInt)}),
	success: Unknown,
	error: EnvironmentAuthorizationError
});\nconst WsReviewGetDiffPreviewRpc =`);
    return replace(source, 'WsReviewGetBranchCommitsRpc, WsReviewGetDiffPreviewRpc,',
      'WsReviewGetBranchCommitsRpc, T3Win7CodexReviewRpc, WsReviewGetDiffPreviewRpc,');
  });
  edit(dist, 'server-hANTJVk5.mjs', (source) => {
    source = replace(source, 'function makeCodexMaintenanceResolver(sharedHomePath) {',
      `${readSource('./CodexReviewServer.js')}\nfunction makeCodexMaintenanceResolver(sharedHomePath) {`);
    source = replace(source, '\t\tconst accountKey = homeLayout.effectiveHomePath ?? homeLayout.sharedHomePath;', `		const t3Win7Review = (job, selection) => gen(function* () {
			const { client } = yield* withCodexAppServerClient({
				binaryPath: effectiveConfig.binaryPath, homePath: effectiveConfig.homePath,
				launchArgs: resolveCodexLaunchArgs(effectiveConfig.launchArgs, processEnv),
				cwd: job.cwd, environment: { ...processEnv, GIT_OPTIONAL_LOCKS: '0' }
			});
			return yield* t3Win7RunReview(client, job, selection, t3Win7ModelReasoning);
		}).pipe(scoped, provideService(ChildProcessSpawner, spawner));
		const accountKey = homeLayout.effectiveHomePath ?? homeLayout.sharedHomePath;`);
    source = replace(source, '\t\t\tworkspaceRescans: fromQueue(skillWorkspaces.queue),',
      '\t\t\tworkspaceRescans: fromQueue(skillWorkspaces.queue),\n\t\t\tt3Win7RunReview: t3Win7Review,');
    source = replace(source, 'const requiredScopesForRpcCall = (method, payload) => {',
      `const requiredScopesForRpcCall = (method, payload) => {\n\tif (method === ${method}) return [AuthOrchestrationOperateScope, AuthFilesystemReadScope];`);
    source = replace(source, '\t[WS_METHODS.reviewGetBranchCommits]: "review",',
      `\t[${method}]: "review",\n\t[WS_METHODS.reviewGetBranchCommits]: "review",`);
    source = replace(source, '\t\t[WS_METHODS.reviewGetDiffPreview]: (input) => review.getDiffPreview(input),',
      `\t\t[${method}]: (input) => t3Win7RequestReview(input, currentSessionId, threadManagement, projectService, providerInstances, review)
			.pipe(catchCause(() => succeed({ status: 'failed' }))),
		[WS_METHODS.reviewGetDiffPreview]: (input) => review.getDiffPreview(input),`);
    return replace(source, 'const startNativeTurn = fn("CodexAdapterV2.startNativeTurn")(function* (turnInput, codexInput) {',
      `const startNativeTurn = fn("CodexAdapterV2.startNativeTurn")(function* (turnInput, codexInput) {
				if (!(yield* t3Win7CheckReviewDraft(turnInput.message.text, turnInput.runtimePolicy?.cwd))) return yield* new ProviderAdapterProtocolError({
					driver: CODEX_PROVIDER,
					detail: '审查工作目录与当前会话不一致。请回到原工作树再发送修复草稿。',
				});`);
  });
  edit(assets, 'utils-CwRPUyFv.js', (source) => {
    source = replace(source, 'HGe=EVe(FGe,RVe,zVe,BVe,', `HGe=EVe(FGe,RVe,zVe,BVe,X(${method},{payload:I({action:K,threadId:J,reviewId:j(K),cwd:j(K),scope:j(K),branch:j(K),index:j(q)}),success:Gy,error:Y}),`);
    return replace(source, 'function gH(e,t){', `function gH(e,t){if(e===${method})return[lD,vD];`);
  });
  writeFileSync(join(dist, 'T3Win7CodexReview.mjs'), readSource('./CodexReviewRuntime.mjs'));
  writeFileSync(join(assets, 'T3Win7CodexReviewPanel.js'), readSource('./CodexReviewPanel.js'));
  edit(assets, 'DiffPanel-DKjAUob0.js', (source) => {
    const component = '(0,R.jsx)(T3Win7CodexReview,{threadRef:M,cwd:L,draftTarget:r,branch:J?.kind===`branch-range`?J.baseRef:W??Gt,canReview:!!M&&!!L&&!!Ht&&F&&tn},JSON.stringify([M,L]))';
    source = replace(source, 'header:Ba,children:N?', `header:Ba,children:[${component},N?`);
    source = replace(source, 'Select a thread to inspect turn diffs.`})})}function mn',
      'Select a thread to inspect turn diffs.`})]})}function mn');
    return `import { T3Win7CodexReview } from './T3Win7CodexReviewPanel.js';\n` + source;
  });
}
