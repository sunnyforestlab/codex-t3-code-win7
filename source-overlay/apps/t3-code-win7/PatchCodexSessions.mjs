import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const recoveryPath = './CodexSessionRecovery.mjs';
const recoveryModule = readFileSync(new URL(recoveryPath, import.meta.url), 'utf8');
const fromRecovery = (names, name = 'T3Win7CodexSessionRecovery.mjs') => `import { ${names} } from './${name}';\n`;

function patchFile(directory, filename, edits, prepend = '', append = '') {
  const path = join(directory, filename);
  let source = readFileSync(path, 'utf8');
  for (const [before, after] of edits) {
    const count = source.split(before).length - 1;
    if (count !== 1) throw new Error(`Codex session patch mismatch in ${filename} (${count} matches): ${before.slice(0, 104)}`);
    source = source.replace(before, () => after);
  }
  const importIndex = source.startsWith('#!') ? source.indexOf('\n') + 1 : 0;
  writeFileSync(path, source.slice(0, importIndex) + prepend + source.slice(importIndex) + append);
}

export function patchCodexSessions(scratch) {
  const dist = join(scratch, 'apps/server/dist');
  const assets = join(dist, 'client/assets');
  writeFileSync(join(dist, 'T3Win7CodexSessionRecovery.mjs'), recoveryModule);
  writeFileSync(join(assets, 'T3Win7CodexSessionRecovery.js'), recoveryModule);
  patchFile(dist, 'ManagedEndpointRuntime-BwLSmT4D.mjs', [
    ['event.payload.runId === null ? void 0 : runOrdinals.get(event.payload.runId)',
      'event.payload.runId === null ? (event.payload.id.startsWith("agent-session-import:v2:codex-refresh:") ? Math.floor(event.payload.ordinal / 1e6) : void 0) : runOrdinals.get(event.payload.runId)'],
  ]);
  patchFile(dist, 'runtimeLayer-CMUqXtti.mjs', [
    ['const ordinal = input.index + 1;\n\tconst suffix = String(input.index).padStart(6, "0");',
      'const ordinal = (input.afterRunOrdinal ?? 0) * 1e6 + input.index + 1;\n\tconst suffix = (input.afterRunOrdinal === void 0 ? "" : "codex-refresh-") + String(input.index).padStart(6, "0");'],
    ['TurnItemId.make(`${IMPORT_EVENT_PREFIX}:turn-item:${input.threadId}:${suffix}`)',
      'TurnItemId.make(`${IMPORT_EVENT_PREFIX}:${input.afterRunOrdinal === void 0 ? "turn-item" : "codex-refresh"}:${input.threadId}:${suffix}`)'],
    ['importRecentAgentThreads: fn("importRecentAgentThreadsV2")',
      refreshNativeHistory + '\n\t\timportRecentAgentThreads: fn("importRecentAgentThreadsV2")'],
    ['map(orchestrator.getThreadRecords(input.threadId, ["providerThreads", "runs"]), (records) => isNativeHistoryPending({',
      'map(orchestrator.getThreadRecords(input.threadId, ["providerThreads", "runs"]), (records) => records.thread.deletedAt === null && isNativeHistoryPending({'],
    ['if (resumed._tag === "Failure" && resumed.failure._tag === "ProviderAdapterThreadInUseError") return yield* loadFromProvider(fail(resumed.failure));',
      preserveNativeSession],
    ['if (input.willRetry === true) return yield* loaded.failure;',
      'if (input.willRetry === true && loaded.failure._tag !== "ProviderAdapterThreadInUseError") return yield* loaded.failure;'],
    ['message: failed.message ?? startFailureMessage(failed.error),\n\t\t\t\t\t\tclass: "provider_error"',
      'message: failed.message ?? startFailureMessage(failed.error),\n\t\t\t\t\t\tcode: failed.error._tag === "ProviderAdapterThreadInUseError" ? "codexThreadInUse" : void 0,\n\t\t\t\t\t\tclass: "provider_error"'],
    ['!(source.status === "failed" && limited?.class === "usage_limit")',
      '!(source.status === "failed" && (limited?.class === "usage_limit" || codexSessionRecoveryKind(limited) !== null))'],
    ['const providerMessage = unsentResumeMessage ?? message;', `const providerMessage = unsentResumeMessage ?? message;
		const continuationSource = manualResume && providerThread.driver === "codex" && unsentResumeMessage === void 0
			? projection.runs.find((source) => source.id === run.manualContinuationOfRunId) : void 0;
		const codexRecoveryPrompt = continuationSource?.status === "failed"
			? codexSessionRecoveryPrompt(latestRootProviderFailure(continuationSource,
				yield* projectionStore.getTurnStartHistory(input.threadId, [continuationSource.id]))) : "";`],
    ['text: providerMessage.text,\n\t\t\trecords: providerMessage.context?.records ?? []',
      'text: codexRecoveryPrompt || providerMessage.text,\n\t\t\trecords: providerMessage.context?.records ?? []'],
    ['resume: manualResume && unsentResumeMessage === void 0,',
      'resume: manualResume && unsentResumeMessage === void 0 && codexRecoveryPrompt === "",'],
  ], fromRecovery('codexSessionRecoveryKind, codexSessionRecoveryPrompt, codexSessionSuffix'));
  patchFile(dist, 'server-hANTJVk5.mjs', [
    ['const CODEX_THREAD_IN_USE_MESSAGE = "This conversation is open in another Codex client, such as the Codex app, the Codex CLI, or an IDE extension. Codex lets one client write to a conversation at a time. Quit that client, then send your message again.";','const CODEX_THREAD_IN_USE_MESSAGE = "This conversation is open in another Codex client, so it is read-only here. Close the other client, then select Continue conversation.";'],
    ['const notificationCode = codexErrorInfoCode(payload.error.codexErrorInfo);',
      'const notificationCode = t3Win7CodexFailureCode(payload.error.codexErrorInfo);'],
    ['const failureCode = input.failureErrorInfo === void 0 ? void 0 : codexErrorInfoCode(input.failureErrorInfo);',
      'const failureCode = input.failureErrorInfo === void 0 ? void 0 : t3Win7CodexFailureCode(input.failureErrorInfo);'],
    ['function codexTerminalFailureClass(errorInfo, code) {',
      'function t3Win7CodexFailureCode(errorInfo) {\n\treturn codexErrorHttpStatus(errorInfo) === 503 ? "codexHttp503" : codexErrorInfoCode(errorInfo);\n}\nfunction codexTerminalFailureClass(errorInfo, code) {'],
  ]);
  patchFile(assets, 'utils-CwRPUyFv.js', [
    ['n?.status===`failed`&&t?.lastErrorClass===`usage_limit`&&rQ(n,e.turnItems)?.class===`usage_limit`?n.id:null',
      'n?.status===`failed`&&(t?.lastErrorClass===`usage_limit`&&rQ(n,e.turnItems)?.class===`usage_limit`||codexSessionRecoveryKind(rQ(n,e.turnItems))!==null)?n.id:null'],
  ], fromRecovery('codexSessionRecoveryKind', 'T3Win7CodexSessionRecovery.js'));
  patchFile(assets, '_chat-DP8lnLFE.js', [
    ['let Cr=Sr,wr=!ir||q===null?null:Qr(q,dr),Tr=q!==null&&Pi(q,wr,Cr),Dr=',
      'let Cr=Sr,wr=!ir||q===null?null:Qr(q,dr),Tr=q!==null&&Pi(q,wr,Cr),t3Win7Recovery=wr===null?null:codexSessionRecoveryKind({code:dr?.lastErrorCode,message:dr?.lastError}),Dr='],
    ['threadDetailLoading:_e,activeEnvironmentUnavailable:fo,isSendBusy:oc,sendQueuesBehindSetup:Cc',
      'threadDetailLoading:_e,activeEnvironmentUnavailable:fo||ge!==null||t3Win7Recovery==="writer",isSendBusy:oc,sendQueuesBehindSetup:Cc'],
    ['sendDisabledReason:f?od?', 'sendDisabledReason:t3Win7Recovery==="writer"?"Read-only while another Codex client owns this conversation.":ge!==null?"Synchronizing this conversation…":f?od?'],
    ['canOperateThread:f,threadDetailRef:K,entriesInput:', 'canOperateThread:f&&ge===null,threadDetailRef:K,entriesInput:'],
    ['canResume:Tr,isSendBusy:oc,isRevertingCheckpoint:Zt,threadDetailLoading:_e,activeEnvironmentUnavailable:fo,',
      'canResume:Tr,isSendBusy:oc,isRevertingCheckpoint:Zt,threadDetailLoading:_e,activeEnvironmentUnavailable:fo||ge!==null,'],
    ['children:[g_,__,(0,$.jsx)(VM,', 'children:[g_,__,Tr&&t3Win7Recovery!==null?$.jsx(T3Win7CodexRecoveryBanner,{kind:t3Win7Recovery,disabled:fo||ge!==null||Kh||oc||!f,onResume:Gh}):null,(0,$.jsx)(VM,'],
  ], fromRecovery('codexSessionRecoveryKind', 'T3Win7CodexSessionRecovery.js'), recoveryControl);
  const localePath = join(assets, 'zh-P9d3p48U.js');
  const translations = Object.fromEntries(Object.entries(locale).map(([key, value]) => ['t3-win7:' + key, value]));
  const localeText = readFileSync(localePath, 'utf8');
  const exportIndex = localeText.lastIndexOf('export{');
  if (exportIndex < 0) throw new Error('Codex session patch missing Chinese locale export');
  writeFileSync(localePath, localeText.slice(0, exportIndex) + 'Object.assign(T,' + JSON.stringify(translations) + ');' + localeText.slice(exportIndex));
}

const refreshNativeHistory = `refreshCodexHistory: fn("AgentSessionImporter.refreshCodexHistory")(function* (threadId, nativeId, messages) {
    return yield* threadCommands.withLock(threadId, gen$1(function* () {
      const current = yield* orchestrator.getThreadRecords(threadId, ["messages", "providerThreads", "runs"]);
      const native = current.providerThreads.find((item) => item.id === current.thread.activeProviderThreadId);
      if (current.thread.deletedAt !== null || native?.nativeThreadRef?.nativeId !== nativeId || current.runs.some(isActiveRun$1)) return false;
      const suffix = codexSessionSuffix({ messages, omittedMessageCount: 0 }, current.messages);
      if (suffix === null) return false;
      if (suffix.length === 0) return true;
      const afterRunOrdinal = Math.max(0, ...current.runs.map((run) => run.ordinal));
      yield* eventSink.write({
        events: suffix.flatMap(({ message, index }) => messageEvents({ threadId, message, index, afterRunOrdinal }))
      });
      return true;
    }));
  }),`;

const preserveNativeSession = `if (resumed._tag === "Failure" && (resumed.failure._tag === "ProviderAdapterThreadInUseError" || session.driver === "codex")) return yield* loadFromProvider(fail(resumed.failure));
            if (session.driver === "codex") return yield* loadFromProvider(fail(new ProviderAdapterTurnStartError({
              driver: session.driver,
              threadId: projection.thread.id,
              providerThreadId: providerThread.id,
              runId,
              cause: "Cannot fit continuation in this Codex conversation. Its native thread was preserved."
            })));`;

const recoveryControl = `
function T3Win7CodexRecoveryBanner({ kind, disabled, onResume }) {
  const translate = useT3Win7Locale();
  const title = kind === "writer" ? "This conversation is open in another Codex client."
    : kind === "unavailable" ? "Model provider is temporarily unavailable."
    : "The model stopped streaming before it finished.";
  const instruction = kind === "writer" ? "Close the other client, then continue here."
    : "Continues in a new turn of this conversation.";
  const action = kind === "writer" ? "Continue conversation" : kind === "unavailable" ? "Retry" : "Continue from here";
  return $.jsxs("div", {
    className: "flex shrink-0 flex-wrap items-center justify-between gap-2 border-b bg-background px-4 py-2 text-sm",
    role: "status",
    children: [
      $.jsxs("div", {
        children: [$.jsx("strong", { children: translate(title) }), kind === "writer" ?
          $.jsx("p", { className: "text-xs text-muted-foreground", children: translate("Read-only while another Codex client owns this conversation.") }) : null,
          $.jsx("p", { className: "text-xs text-muted-foreground", children: translate(instruction) })]
      }),
      $.jsxs("div", {
        className: "flex flex-wrap items-center gap-2",
        children: [
          $.jsx(fr, { type: "button", size: "sm", variant: "outline", disabled, onClick: onResume, children: translate(action) }),
          kind === "unavailable" ? $.jsx(fr, { type: "button", size: "sm", variant: "outline", disabled, onClick: openProviderPicker, children: translate("Switch model provider") }) : null
        ]
      })
    ]
  });
}
`;

const locale = {
  'Read-only while another Codex client owns this conversation.': '另一客户端占用此会话，当前仅可查看。',
  'Synchronizing this conversation…': '正在同步此会话…',
  'This conversation is open in another Codex client.': '此会话已在另一个 Codex 客户端打开。',
  'Close the other client, then continue here.': '请关闭另一个客户端，然后在这里继续。',
  'The model stopped streaming before it finished.': '模型回复在完成前断流。',
  'Continues in a new turn of this conversation.': '将在原会话内开启新回合。',
  'Continue conversation': '继续会话',
  'Continue from here': '从这里继续'
};
