function t3Win7CodexSessionMetadata(settings) {
  const text = (value) => typeof value === 'string' && value.trim() !== '' ? value : undefined;
  const fields = {
    cwd: text(settings.cwd),
    model: text(settings.model),
    modelProvider: text(settings.modelProvider),
    effort: text(settings.effort ?? settings.reasoningEffort),
    sandbox: text((settings.sandboxPolicy ?? settings.sandbox)?.type),
    permissionProfile: text(settings.activePermissionProfile?.id),
    approvalPolicy: typeof settings.approvalPolicy === 'object' && settings.approvalPolicy?.granular
      ? 'granular' : text(settings.approvalPolicy),
    approvalsReviewer: text(settings.approvalsReviewer),
  };
  return Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined));
}

function T3Win7CurrentCodexSession({ settings, source, draftCwd, isDraft }) {
  const t = useT3Win7Locale();
  const asText = (value) => value === undefined || value === null || value === '' ? t('Not provided') : value;
  const labels = {
    none: 'None', minimal: 'Minimal', low: 'Low', medium: 'Medium', high: 'High', xhigh: 'Extra High',
    max: 'Max', ultra: 'Ultra', 't3-win7-ultra': 'Ultra', 't3-win7-auto': 'Auto',
    readOnly: 'Read Only', workspaceWrite: 'Workspace write', dangerFullAccess: 'Full access',
    externalSandbox: 'External sandbox', untrusted: 'Untrusted commands', 'on-failure': 'On failure',
    'on-request': 'On request', never: 'Never', granular: 'Granular approvals',
    user: 'User', auto_review: 'Automatic review', guardian_subagent: 'Automatic review',
  };
  const known = (value) => labels[value] ? t(labels[value]) : value;
  const currentSource = settings?.modelProvider === 't3win7_official_api' ? 'Official OpenAI API Key'
    : settings?.modelProvider === 'openai' && source?.startsWith('Official ') ? 'Official ChatGPT account'
    : settings?.modelProvider === 't3_chat_bridge' ? source
    : settings?.modelProvider;
  const permission = [settings?.permissionProfile, settings?.sandbox, settings?.approvalPolicy, settings?.approvalsReviewer]
    .filter(Boolean).map(known).join(' · ');
  const rows = [
    ['Working directory', settings?.cwd ?? (isDraft ? draftCwd : undefined)],
    ['Model', settings?.model],
    ['Model source', knownSource(currentSource ?? (isDraft ? source : undefined))],
    ['Reasoning', known(settings?.effort)],
    ['Permissions', permission],
  ];
  function knownSource(value) {
    return value === 'Official ChatGPT account' || value === 'Official OpenAI API Key' ? t(value) : value;
  }
  return (0,$.jsx)(tH, { headingId: 'thread-details-codex-session', title: t('Current session'),
    children: (0,$.jsx)('dl', { className: 'grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 px-2 text-xs',
      children: rows.flatMap(([label, value]) => [
        (0,$.jsx)('dt', { className: 'text-muted-foreground', children: t(label) }, label),
        (0,$.jsx)('dd', { className: 'min-w-0 break-all', children: asText(value) }, label + '-value'),
      ]),
    }),
  });
}

export function patchCodexSessionDetails(edit) {
  edit('ManagedEndpointRuntime-BwLSmT4D.mjs', [
    ['const OrchestrationV2ProviderThreadNativeMetadata = Struct({', `const OrchestrationV2ProviderThreadNativeMetadata = Struct({
      codexSession: optional(Struct({
        cwd: optional(TrimmedNonEmptyString),
        model: optional(TrimmedNonEmptyString),
        modelProvider: optional(TrimmedNonEmptyString),
        effort: optional(TrimmedNonEmptyString),
        sandbox: optional(TrimmedNonEmptyString),
        permissionProfile: optional(TrimmedNonEmptyString),
        approvalPolicy: optional(TrimmedNonEmptyString),
        approvalsReviewer: optional(TrimmedNonEmptyString)
      })),`],
  ]);
  edit('client/assets/utils-CwRPUyFv.js', [
    ['Zj=I({cursorStoreCwd:j(K),', 'Zj=I({codexSession:j(I({cwd:j(K),model:j(K),modelProvider:j(K),effort:j(K),sandbox:j(K),permissionProfile:j(K),approvalPolicy:j(K),approvalsReviewer:j(K)})),cursorStoreCwd:j(K),'],
  ]);
  edit('server-hANTJVk5.mjs', [
    ['function providerThreadFromCodexThread(input) {', `${t3Win7CodexSessionMetadata}\nfunction providerThreadFromCodexThread(input) {`],
    ['forkedFrom: input.forkedFrom ?? null,\n\t\tcreatedAt: codexTimestamp(input.thread.createdAt),',
      'forkedFrom: input.forkedFrom ?? null,\n\t\tnativeMetadata: input.settings === void 0 ? null : { codexSession: t3Win7CodexSessionMetadata(input.settings) },\n\t\tcreatedAt: codexTimestamp(input.thread.createdAt),'],
    ['const decodeCodexResumeMetadata = decodeUnknownEffect(Struct({ thread: Struct({\n\tid: String$1,\n\tupdatedAt: Number$1\n}) }));',
      `const decodeCodexResumeMetadata = decodeUnknownEffect(Struct({
        thread: Struct({id: String$1, updatedAt: Number$1}),
        cwd: optional$7(Unknown), model: optional$7(Unknown), modelProvider: optional$7(Unknown),
        reasoningEffort: optional$7(Unknown), sandbox: optional$7(Unknown),
        approvalPolicy: optional$7(Unknown), approvalsReviewer: optional$7(Unknown),
        activePermissionProfile: optional$7(Unknown)
      }));`],
    ['thread: response.thread\n\t\t\t\t})), mapError((cause) => new ProviderAdapterEnsureThreadError',
      'thread: response.thread,\n\t\t\t\t\tsettings: response\n\t\t\t\t})), mapError((cause) => new ProviderAdapterEnsureThreadError'],
    ['thread: forkedThread,\n\t\t\t\t\t\tforkedFrom: {',
      'thread: forkedThread,\n\t\t\t\t\t\tsettings: response,\n\t\t\t\t\t\tforkedFrom: {'],
    ['const response = yield* ensureInitialized.pipe(andThen(resume), flatMap(decodeCodexResumeMetadata));\n\t\t\t\t\treturn {\n\t\t\t\t\t\t...threadInput.providerThread,',
      'const response = yield* ensureInitialized.pipe(andThen(resume), flatMap(decodeCodexResumeMetadata));\n\t\t\t\t\treturn {\n\t\t\t\t\t\t...threadInput.providerThread,\n\t\t\t\t\t\tnativeMetadata: { ...threadInput.providerThread.nativeMetadata, codexSession: t3Win7CodexSessionMetadata(response) },'],
    ['const rootProviderThreads = /* @__PURE__ */ new Map();',
      'const rootProviderThreads = /* @__PURE__ */ new Map();\n\t\t\tconst currentCodexSettings = new Map();'],
    ['yield* rememberRootProviderThread(input.turnInput.providerThread);\n\t\t\t\tyield* emitMcpStartupFailures(context);',
      `yield* rememberRootProviderThread(input.turnInput.providerThread);
        if (nativeThreadId != null) {
          const settings = currentCodexSettings.get(nativeThreadId);
          currentCodexSettings.delete(nativeThreadId);
          if (settings !== void 0) yield* publishCodexSettings(nativeThreadId, settings);
        }
        yield* emitMcpStartupFailures(context);`],
    ['yield* client.handleServerNotification("turn/started", (payload) => gen(function* () {', `const publishCodexSettings = fnUntraced(function* (threadId, settings) {
      const providerThread = rootProviderThreads.get(threadId);
      if (providerThread === void 0) return;
      if (JSON.stringify(providerThread.nativeMetadata?.codexSession) === JSON.stringify(settings)) return;
      const updated = {...providerThread, nativeMetadata: {...providerThread.nativeMetadata, codexSession: settings}, updatedAt: yield* now};
      rootProviderThreads.set(threadId, updated);
      yield* emitProviderEvent({type: "provider_thread.updated", driver: CODEX_PROVIDER, providerThread: updated});
    });
    yield* client.handleServerNotification("thread/settings/updated", (payload) => gen(function* () {
      const {threadId, threadSettings} = payload;
      const settings = t3Win7CodexSessionMetadata(threadSettings);
      if ((yield* get$2(pendingRootTurns)).has(threadId)) currentCodexSettings.set(threadId, settings);
      yield* publishCodexSettings(threadId, settings);
    }));
    yield* client.handleServerNotification("turn/started", (payload) => gen(function* () {`],
  ]);
  edit('client/assets/_chat-DP8lnLFE.js', [
    ['function rz(e){let t=e.matchesDefault?\`hidden\`:e.collapsed?\`icon\`:\`label\`,n=t!==\`hidden\`,r=n&&e.measuredHiddenBlockCount>0,',
      'function rz(e){let t=e.matchesDefault===null?\`label\`:e.matchesDefault?\`hidden\`:e.collapsed?\`icon\`:\`label\`,n=t!==\`hidden\`,r=n&&e.matchesDefault!==null&&e.measuredHiddenBlockCount>0,'],
    ['ee=W||e.permissionsShownInStrip,te;', 'ee=o===\`codex\`&&!e.permissionsShownInStrip?null:W||e.permissionsShownInStrip,te;'],
    ['function oU(e){let t=', `${T3Win7CurrentCodexSession}\nfunction oU(e){let t=`],
    ['function oU(e){let t=(0,Q.c)(20),', 'function oU(e){let t=(0,Q.c)(21),'],
    ['t[2]!==r||t[3]!==i){f=Symbol.for(\`react.early_return_sentinel\`);bb0:{let e=Date.parse', 't[2]!==r||t[3]!==i||t[20]!==e.codex){const t3Win7Codex=e.codex;f=Symbol.for(\`react.early_return_sentinel\`);bb0:{let e=Date.parse'],
    ['if(!t){f=null;break bb0}let p=I_(t);', 'if(!t){f=t3Win7Codex?(0,$.jsx)(tH,{headingId:"thread-details-usage-heading",title:T3Win7LocaleText("Account quota"),children:(0,$.jsx)("span",{className:"px-2 text-xs text-muted-foreground",children:T3Win7LocaleText("Not provided")})}):null;break bb0}let p=I_(t);'],
    ['u=`Usage limits`,d=!1,s=`grid grid-cols-[auto_minmax(3rem,1fr)_auto] gap-x-3 text-xs`', 'u=t3Win7Codex?T3Win7LocaleText("Account quota"):`Usage limits`,d=t3Win7Codex,s=`grid grid-cols-[auto_minmax(3rem,1fr)_auto] gap-x-3 text-xs`'],
    ['t[8]=u,t[9]=d,t[10]=f}else o=t[4],s=t[5],c=t[6],l=t[7],u=t[8],d=t[9],f=t[10];', 't[8]=u,t[9]=d,t[10]=f,t[20]=e.codex}else o=t[4],s=t[5],c=t[6],l=t[7],u=t[8],d=t[9],f=t[10];'],
    ['n.usage?(0,$.jsx)(oU,{...e.usage}):null,n.context&&e.usage.contextWindow?(0,$.jsx)(sU,{usage:e.usage.contextWindow}):null,',
      `e.usage.codex?(0,$.jsx)(T3Win7CurrentCodexSession,{settings:e.usage.settings,source:e.usage.source,draftCwd:e.gitCwd,isDraft:!e.isServerThread}):null,
      (n.usage||e.usage.codex)?(0,$.jsx)(oU,{...e.usage}):null,
      e.usage.codex?(0,$.jsx)(tH,{headingId:"thread-details-context-fallback",title:T3Win7LocaleText("Context usage"),
        children:e.usage.contextWindow?(0,$.jsx)(sU,{usage:e.usage.contextWindow}):(0,$.jsx)("span",{className:"px-2 text-xs text-muted-foreground",children:T3Win7LocaleText("Not provided")})
      }):n.context&&e.usage.contextWindow?(0,$.jsx)(sU,{usage:e.usage.contextWindow}):null,`],
    ['function VW(e){let t=(0,Q.c)(756),', 'function VW(e){let t=(0,Q.c)(759),'],
    ['let rv;t[682]!==yc', 'const t3Win7NativeSettings=ye?.nativeMetadata?.codexSession;const t3Win7DetailsCodex=gs===\`codex\`;let rv;t[756]!==t3Win7NativeSettings||t[757]!==t3Win7DetailsCodex||t[758]!==bs?.displayName||t[682]!==yc'],
    ['t[732]=rv):rv=t[732];let iv;', 't[732]=rv,t[756]=t3Win7NativeSettings,t[757]=t3Win7DetailsCodex,t[758]=bs?.displayName):rv=t[732];let iv;'],
    ['usage:{providerInstanceId:ys,providers:Po,sources:Ao?.usageLimitSources??jW,contextWindow:yc}', 'usage:{providerInstanceId:ys,providers:Po,sources:Ao?.usageLimitSources??jW,contextWindow:yc,codex:t3Win7DetailsCodex,settings:t3Win7NativeSettings,source:bs?.displayName}'],
  ]);
}
