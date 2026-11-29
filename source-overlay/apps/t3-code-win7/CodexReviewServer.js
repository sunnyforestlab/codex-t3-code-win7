import {
  makeReviewDraft, readReviewOutcome, recordReviewNotification, refreshReviewLocation,
  resolveReviewWorktree, reviewDraftDirectory, reviewFindings, sameReviewDirectory,
} from './T3Win7CodexReview.mjs';

const t3Win7ReviewActive = (job) => job.status === 'starting' || job.status === 'running';
const t3Win7ReviewJobs = new Map();

function t3Win7ReviewResult(job) {
  const { id, status, reason, scope, branch, result } = job;
  return {
    id, status, scope,
    ...(reason === undefined ? {} : { reason }),
    ...(branch === undefined ? {} : { branch }),
    ...(result && {
      result: {
        summary: result.summary,
        findings: result.findings.map(({ title, body, reportedLocation, location }) => ({ title, body, reportedLocation, location })),
      },
    }),
  };
}

function t3Win7RunReview(client, job, selection, modelReasoning) {
  return gen(function* () {
    const config = (yield* client.raw.request('config/read', { cwd: job.cwd, includeLayers: false })).config;
    const requestedEffort = t3Win7CodexTurnEffort(selection, modelReasoning.get(selection.model));
    const mcpDisabled = Object.fromEntries(Object.keys(config.mcp_servers ?? {}).map((name) =>
      [`mcp_servers.${JSON.stringify(name)}.enabled`, false]));
    const started = yield* client.raw.request('thread/start', {
      cwd: job.cwd,
      model: selection.model,
      approvalPolicy: 'never',
      sandbox: 'read-only',
      ephemeral: true,
      config: {
        ...mcpDisabled, 'features.apps': false, 'features.hooks': false, 'features.plugin_hooks': false,
        'features.plugins': false, 'features.browser_use': false, 'features.computer_use': false,
        'features.memories': false, 'features.shell_snapshot': false, 'features.shell_snapshot_v2': false,
        'features.code_mode': false, 'features.code_mode_only': false,
        web_search: 'disabled', review_model: selection.model,
        ...(!requestedEffort || requestedEffort === 'auto' ? {} : { model_reasoning_effort: requestedEffort }),
      },
    });
    const rightDirectory = yield* promise(() => sameReviewDirectory(started.cwd, job.cwd));
    if (!rightDirectory) return { status: 'failed', reason: 'cwd-changed' };
    if (started.sandbox?.type !== 'readOnly' || started.sandbox.networkAccess !== false || started.approvalPolicy !== 'never') {
      return { status: 'failed', reason: 'sandbox-unavailable' };
    }
    if (job.cancelRequested) return { status: 'cancelled' };
    const state = { threadId: started.thread.id, outputs: new Map(), failed: new Set(), completed: new Map(), activeTurns: new Map() };
    // Subscribe before sending review/start. Some providers finish before the request's result is read.
    yield* client.raw.notifications.pipe(runForEach((notification) => sync(() => recordReviewNotification(state, notification))), forkScoped);
    const review = yield* client.raw.request('review/start', { threadId: state.threadId, target: job.worktree.target, delivery: 'inline' });
    if (review.reviewThreadId !== state.threadId || !review.turn?.id) return { status: 'failed' };
    state.turnId = review.turn.id;
    job.status = 'running';
    const terminal = yield* raceFirst(client.awaitTermination.pipe(as({ status: 'failed' })), gen(function* () {
      const interrupted = new Set();
      for (;;) {
        const outcome = readReviewOutcome(state);
        if (outcome) return outcome;
        // The root owns the review result. The actual running child owns the interrupt.
        const activeTurnId = state.activeTurns.get(state.turnId);
        if (job.cancelRequested && activeTurnId && !interrupted.has(activeTurnId)) {
          interrupted.add(activeTurnId);
          yield* client.raw.request('turn/interrupt', { threadId: state.threadId, turnId: activeTurnId }).pipe(timeout('10 seconds'), ignore);
        }
        yield* sleep('150 millis');
      }
    }));
    if (!terminal.result) return terminal;
    return { ...terminal, result: yield* promise(() => reviewFindings(terminal.result, job.worktree)) };
  });
}

function t3Win7RequestReview(input, owner, threadManagement, projectService, providerInstances, reviewService) {
  return gen(function* () {
    const key = JSON.stringify([owner, input.threadId]);
    const job = t3Win7ReviewJobs.get(key);
    if (input.action === 'status' && !input.reviewId) return job ? t3Win7ReviewResult(job) : { status: 'idle' };
    if (input.action === 'status' || input.action === 'cancel') {
      if (!job || job.id !== input.reviewId) return { status: 'failed' };
      if (input.action === 'cancel' && t3Win7ReviewActive(job)) job.cancelRequested = true;
      return t3Win7ReviewResult(job);
    }

    const shell = yield* threadManagement.getThreadShell(input.threadId);
    const project = shell && getOrNull(yield* projectService.getById(shell.projectId));
    if (!project || shell.deletedAt) return { status: 'failed', reason: 'cwd-changed' };
    const cwd = shell.worktreePath ?? project.workspaceRoot;
    if (input.action === 'draft' || input.action === 'location') {
      const finding = job?.result?.findings[input.index];
      if (job?.id !== input.reviewId || !finding) return { status: 'failed' };
      if (!(yield* promise(() => sameReviewDirectory(cwd, job.worktree.workingDirectory)))) return { status: 'failed', reason: 'cwd-changed' };
      const location = yield* promise(() => refreshReviewLocation(finding, job.worktree));
      if (input.action === 'location') return { location };
      return { draft: makeReviewDraft(job.worktree.workingDirectory, { ...finding, location }), model: job.selection };
    }
    if (input.action !== 'start') return { status: 'failed' };
    if (job && t3Win7ReviewActive(job)) return t3Win7ReviewResult(job);
    const worktree = yield* promise(() => resolveReviewWorktree(cwd, input.scope, input.branch).catch(() => null));
    if (!worktree) return { status: 'failed', reason: 'invalid-scope' };
    if (!(yield* promise(() => sameReviewDirectory(worktree.workingDirectory, input.cwd)))) return { status: 'failed', reason: 'cwd-changed' };
    const selection = shell.modelSelection;
    const provider = yield* providerInstances.getInstance(selection.instanceId);
    if (!provider?.enabled || !provider.t3Win7RunReview) return { status: 'failed', reason: 'provider-unavailable' };

    // A job is owned by the authenticated session and the T3 chat. Reserve before yielding so
    // reconnects or double clicks cannot issue two native review requests.
    const existing = t3Win7ReviewJobs.get(key);
    if (existing && t3Win7ReviewActive(existing)) return t3Win7ReviewResult(existing);
    const current = {
      id: NodeCrypto.randomUUID(), status: 'starting', cwd: worktree.workingDirectory,
      scope: input.scope, branch: input.branch, selection, worktree,
    };
    t3Win7ReviewJobs.set(key, current);
    const task = gen(function* () {
      const sourceKind = input.scope === 'baseBranch' ? 'branch-range' : 'working-tree';
      if (input.scope === 'baseBranch' && !input.branch) return { status: 'failed', reason: 'invalid-scope' };
      const diff = yield* reviewService.getDiffPreview({ cwd: current.cwd, sourceKind, metadataOnly: true, ...(input.branch && sourceKind === 'branch-range' ? { baseRef: input.branch } : {}) });
      if (!diff.sources.some((source) => source.kind === sourceKind)) return { status: 'failed', reason: 'invalid-scope' };
      if (current.cancelRequested) return { status: 'cancelled' };
      return yield* provider.t3Win7RunReview(current, selection);
    });
    yield* task.pipe(
      timeout('4 minutes'),
      catchCause(() => succeed({ status: 'failed' })),
      tap((result) => sync(() => Object.assign(current, result))),
      tap(() => sync(() => {
        const cleanup = setTimeout(() => {
          if (t3Win7ReviewJobs.get(key) === current) t3Win7ReviewJobs.delete(key);
        }, 60 * 60 * 1000);
        cleanup.unref();
      })),
      forkDetach,
    );
    return t3Win7ReviewResult(current);
  });
}

function t3Win7CheckReviewDraft(text, cwd) {
  const expected = reviewDraftDirectory(text);
  if (expected === undefined) return succeed(true);
  return promise(() => sameReviewDirectory(cwd, expected));
}
