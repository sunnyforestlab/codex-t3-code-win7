function t3Win7CodexTranscript(thread) {
  const messages = [];
  for (const turn of thread.turns ?? []) {
    for (const item of turn.items ?? []) {
      const role = item.type === 'userMessage' ? 'user' : item.type === 'agentMessage' ? 'assistant' : null;
      if (!role) continue;
      const text = role === 'user' ? codexUserMessageText(item.content ?? []) : item.text;
      if (typeof text !== 'string' || !text.trim()) continue;
      messages.push({ id: item.id, role, text, createdAt: codexTimestamp(turn.startedAt ?? thread.createdAt) });
    }
  }
  return messages;
}

function t3Win7CodexSessionTitle(thread) {
  return (thread.name || thread.preview || thread.id).trim().slice(0, 160) || thread.id;
}

function t3Win7CodexSessionRequest(client, input, cwd) {
  return gen(function* () {
    const rpc = (method, params) => client.raw.request(method, params);
    if (input.action === 'list') {
      const result = yield* rpc('thread/list', {
        sourceKinds: ['cli', 'exec'], modelProviders: [], cwd, archived: false,
        limit: 40, ...(input.cursor ? { cursor: input.cursor } : {}),
      });
      return { rows: result.data.map((thread) => ({
        id: thread.id, title: t3Win7CodexSessionTitle(thread), updatedAt: thread.updatedAt,
      })), cursor: result.nextCursor ?? null };
    }

    const preview = input.action === 'preview' || input.action === 'resume' || input.action === 'inspect';
    const { thread } = yield* rpc('thread/read', { threadId: input.nativeId, includeTurns: preview });
    if (thread.id !== input.nativeId || typeof thread.cwd !== 'string' ||
        normalizeProjectPathForComparison(thread.cwd) !== normalizeProjectPathForComparison(cwd) ||
        !['cli', 'exec'].includes(thread.source)) return { error: 'Codex session is outside this project.' };

    const messages = preview ? t3Win7CodexTranscript(thread) : [];
    if (input.action === 'preview') return { title: t3Win7CodexSessionTitle(thread), messages: messages.map(({role, text}) => ({role, text})) };
    if (input.action === 'copy') {
      const fork = yield* rpc('thread/fork', { threadId: thread.id, cwd, excludeTurns: true });
      return { nativeId: fork.thread.id, title: t3Win7CodexSessionTitle(thread), copied: true,
        settings: t3Win7CodexSessionMetadata({ ...fork.thread, ...fork }) };
    }

    if (input.action === 'inspect') return { nativeId: thread.id, title: t3Win7CodexSessionTitle(thread), messages,
      settings: t3Win7CodexSessionMetadata(thread) };
    const resume = yield* result(rpc('thread/resume', { threadId: thread.id, cwd, excludeTurns: true }));
    if (resume._tag === 'Failure') {
      if (isCodexActiveWriterError(resume.failure)) return { busy: true };
      return yield* fail$2(resume.failure);
    }
    if (resume.success.thread.id !== thread.id) return { error: 'Codex returned a different session.' };
    return { nativeId: thread.id, title: t3Win7CodexSessionTitle(thread), messages,
      settings: t3Win7CodexSessionMetadata({ ...resume.success.thread, ...resume.success }) };
  });
}

function t3Win7CodexInteropHandler(services, input) {
  return gen(function* () {
    const { projectService, providerRegistry, providerInstances, acpRegistrySessions, threadLaunch,
      threadManagement, providerSessionsV2, agentSessionImporter, startup, serverCommandId } = services;
    const project = getOrUndefined(yield* projectService.getById(input.projectId));
    if (!project) return { error: 'This project is unavailable.' };
    let cwd = project.workspaceRoot;
    if (input.threadId) {
      const thread = yield* threadManagement.getThreadShell(input.threadId);
      if (!thread || thread.deletedAt !== null || thread.projectId !== project.id) return { error: 'This project is unavailable.' };
      cwd = thread.worktreePath ?? cwd;
    }
    const providers = (yield* providerRegistry.getProviders).filter((provider) => provider.enabled && provider.driver === 'codex');
    if (input.action === 'profiles') return { profiles: providers.map(({ instanceId, displayName }) => ({ instanceId, displayName: displayName ?? instanceId })) };
    const profile = providers.find((provider) => provider.instanceId === input.instanceId);
    const instance = profile && (yield* providerInstances.getInstance(input.instanceId));
    if (!instance?.t3Win7CodexSession) return { error: 'This Codex profile is unavailable.' };
    if (input.action === 'list') return yield* instance.t3Win7CodexSession(input, cwd);
    if (!input.nativeId || !['preview', 'resume', 'copy'].includes(input.action)) return { error: 'Codex could not open this session.' };
    if (input.action === 'preview') return yield* instance.t3Win7CodexSession(input, cwd);

    const ownerFor = (nativeId) => acpRegistrySessions.findOwner({ driver: 'codex', instanceId: input.instanceId, sessionId: nativeId });
    const priorOwner = input.action === 'resume' ? yield* ownerFor(input.nativeId) : null;
    let alreadyLoadedHere = false;
    if (priorOwner !== null) {
      const { providerThreads } = yield* threadManagement.getThreadRecords(priorOwner, ['providerThreads']);
      const thread = providerThreads.find((row) => row.providerInstanceId === input.instanceId && row.nativeThreadRef?.nativeId === input.nativeId);
      if (thread?.providerSessionId) alreadyLoadedHere = yield* providerSessionsV2.t3Win7HasLoadedThread(thread.providerSessionId, priorOwner);
    }
    const opened = yield* instance.t3Win7CodexSession(alreadyLoadedHere ? { ...input, action: 'inspect' } : input, cwd);
    if (!opened.nativeId) return opened;
    const { nativeId, title } = opened;
    const owner = yield* ownerFor(nativeId);
    if (owner !== null) {
      const ownerThread = yield* threadManagement.getThreadShell(owner);
      if (!ownerThread || ownerThread.projectId !== project.id) return { error: 'Codex session is outside this project.' };
      if (ownerThread.deletedAt !== null) return { error: 'This conversation was deleted in T3.' };
      yield* agentSessionImporter.importNativeHistory({ threadId: owner, workspaceRoot: cwd });
      if (opened.messages?.length > 0) yield* agentSessionImporter.refreshCodexHistory(owner, nativeId,
        opened.messages.map(({ role, text, createdAt }) => ({ role, text, createdAt: formatIso(createdAt) })));
      return { threadId: owner };
    }
    const model = opened.settings?.model ?? profile.models.find((candidate) => candidate.isDefault)?.slug ?? profile.models[0]?.slug;
    if (!model) return { error: 'Select a Codex profile with a model.' };
    const threadId = deriveThreadFromProviderThread({ driver: 'codex', providerInstanceId: input.instanceId, nativeThreadId: nativeId });
    const commandId = yield* serverCommandId('codex-cli-session');
    const launched = yield* result(startup.enqueueCommand(threadLaunch.launch({
      commandId, threadId, projectId: input.projectId, title,
      modelSelection: { instanceId: input.instanceId, model },
      runtimeMode: 'approval-required', interactionMode: 'default',
      workspaceStrategy: normalizeProjectPathForComparison(cwd) === normalizeProjectPathForComparison(project.workspaceRoot)
        ? { type: 'root' } : { type: 'existing_worktree', worktreePath: cwd },
      importedNativeThread: { ref: { driver: 'codex', nativeId, strength: 'strong' },
        metadata: { itemIdentityVersion: 2, title, codexSession: opened.settings } },
      createdBy: 'user', creationSource: 'web',
    })));
    if (launched._tag === 'Failure') {
      const racedOwner = yield* ownerFor(nativeId);
      if (racedOwner === null) return yield* fail$2(launched.failure);
      const racedThread = yield* threadManagement.getThreadShell(racedOwner);
      if (!racedThread || racedThread.projectId !== project.id) return { error: 'Codex session is outside this project.' };
      if (racedThread.deletedAt !== null) return { error: 'This conversation was deleted in T3.' };
      return { threadId: racedOwner };
    }
    yield* agentSessionImporter.importNativeHistory({ threadId, workspaceRoot: cwd });
    return { threadId };
  });
}
