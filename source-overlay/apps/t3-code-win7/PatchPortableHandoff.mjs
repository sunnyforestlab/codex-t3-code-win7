import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// ASAR 重新打包时沿用原文件表，把小型文件契约嵌入固定的服务和 CLI 模块。
export function encodePortableHandoff(value) {
  const maxBytes = 4 * 1024 * 1024;
  const format = 't3-win7-thread-handoff';
  if (!value || value.format !== format || value.version !== 1) {
    throw new Error('Unrecognized T3 portable handoff format or version.');
  }
  if (typeof value.title !== 'string' || !value.title.trim() || value.title.length > 500 ||
      !Array.isArray(value.messages) || value.messages.length === 0 || value.messages.length > 10000) {
    throw new Error('Invalid portable handoff title or message list.');
  }
  const messages = value.messages.map((entry) => {
    if (!entry || !['user', 'assistant'].includes(entry.role) || typeof entry.text !== 'string' ||
        typeof entry.createdAt !== 'string' || !Number.isFinite(Date.parse(entry.createdAt)) ||
        new Date(entry.createdAt).toISOString() !== entry.createdAt ||
        (entry.phase !== undefined && (entry.role !== 'assistant' ||
          !['commentary', 'partial_answer', 'final_answer'].includes(entry.phase))) ||
        Object.keys(entry).some((key) => !['role', 'text', 'createdAt', 'phase'].includes(key))) {
      throw new Error('Invalid portable handoff message. Only plain text history is supported.');
    }
    const { role, text, createdAt, phase } = entry;
    return { role, text, createdAt, ...(phase === undefined ? {} : { phase }) };
  });
  if (Object.keys(value).some((key) => !['format', 'version', 'title', 'messages'].includes(key))) {
    throw new Error('Unrecognized portable handoff field.');
  }
  const encoded = JSON.stringify({ format, version: 1, title: value.title, messages });
  if (Buffer.byteLength(encoded, 'utf8') > maxBytes) throw new Error('A portable handoff exceeds 4 MiB.');
  return encoded;
}

const runtimePatch = String.raw`
		exportPortableHandoff: fn("AgentSessionImporter.exportPortableHandoff")(function* (input, threads) {
			const projection = yield* threads.getThreadProjection(input.threadId);
			const thread = projection.thread;
			if (thread.deletedAt !== null || thread.lineage.parentThreadId !== null || thread.forkedFrom !== null ||
				projection.runs.some((run) => run.freshContext || run.completedAt === null || run.status === "rolled_back") ||
				projection.subagents.length > 0 || projection.runtimeRequests.some((request) => request.status === "pending")) {
				return yield* fail(new Error("Portable handoff requires a finished text thread without forks, subagents, rollbacks or context resets."));
			}
			const messages = [];
			const bodies = new Map(projection.messages.map((message) => [message.id, message]));
			for (const { item } of projection.visibleTurnItems) {
				if (item.type !== "user_message" && item.type !== "assistant_message") continue;
				const body = bodies.get(item.messageId);
				if (item.attachments?.length || body?.attachments?.length || item.context?.records?.length ||
					body?.context?.records?.length || body?.context?.guest || item.context?.guest ||
					item.workflowScript || body?.workflowScript || item.freshContext || item.idleCompaction || item.streaming) {
					return yield* fail(new Error("Portable handoff does not support attachments, attached context, workflows or context resets."));
				}
				if (item.textOmitted && body === undefined) return yield* fail(new Error("A portable handoff message body is unavailable."));
				const createdAt = body?.createdAt ?? item.startedAt ?? item.updatedAt;
				messages.push({
					role: item.type === "user_message" ? "user" : "assistant",
					text: item.textOmitted ? body.text : item.text,
					createdAt: formatIso(createdAt),
					...(item.phase === undefined ? {} : { phase: item.phase })
				});
			}
			return yield* try_({
				try: () => ({ file: encodePortableHandoff({ format: "t3-win7-thread-handoff", version: 1, title: thread.title, messages }), threadId: thread.id, messageCount: messages.length }),
				catch: (cause) => cause
			});
		}),
		importPortableHandoff: fn("AgentSessionImporter.importPortableHandoff")(function* (input) {
			const file = yield* try_({
				try: () => {
					if (Buffer.byteLength(input.file, "utf8") > 4 * 1024 * 1024) throw new Error("A portable handoff exceeds 4 MiB.");
					return encodePortableHandoff(JSON.parse(input.file));
				},
				catch: (cause) => cause
			});
			const handoff = JSON.parse(file);
			const digest = NodeCrypto.createHash("sha256").update(JSON.stringify([input.projectId, file])).digest("hex");
			const commandId = CommandId.make("portable-handoff:" + digest);
			const threadId = ThreadId.make(NodeCrypto.randomUUID());
			const project = yield* projects.getById(input.projectId);
			if (isNone(project)) return yield* fail(new Error("Target T3 project was not found."));
			const settings = yield* settingsService.getSettings;
			const modelSelection = resolveProjectSettings(settings, input.projectId, project.value).settings.defaultModelSelection;
			if (modelSelection === null) return yield* fail(new Error("Configure a default model for the target T3 project before importing."));
			const at = yield* now;
			const thread = {
				id: threadId, projectId: input.projectId, title: handoff.title,
				createdBy: "user", creationSource: "server", providerInstanceId: modelSelection.instanceId,
				modelSelection, runtimeMode: "approval-required", interactionMode: DEFAULT_PROVIDER_INTERACTION_MODE,
				branch: null, worktreePath: null, activeProviderThreadId: null, pullRequests: [],
				historyOrigin: "v1_import", lineage: { parentThreadId: null, relationshipToParent: null, rootThreadId: threadId },
				forkedFrom: null, createdAt: at, updatedAt: at, archivedAt: null, settledOverride: null,
				settledAt: null, snoozedUntil: null, snoozedAt: null, lastVisitedAt: null, deletedAt: null
			};
			// 历史和新线程同批提交。收据与历史同一事务，重试同一文件时不覆盖已有历史。
			const committed = yield* eventSink.commitCommand({
				commandId, threadId, commandType: "thread.portable-handoff.import", acceptedAt: at, effects: [],
				events: [{ id: EventId.make(commandId), type: "thread.created", threadId,
					providerInstanceId: modelSelection.instanceId, occurredAt: at, payload: thread },
					...handoff.messages.flatMap((message, index) => messageEvents({ threadId, index, message }).map((event) =>
						message.phase !== undefined && event.payload.type === "assistant_message"
							? { ...event, payload: { ...event.payload, phase: message.phase } } : event
					))]
			});
			if (committed.receipt.status !== "accepted" || committed.receipt.commandType !== "thread.portable-handoff.import") {
				return yield* fail(new Error("The portable handoff could not be committed."));
			}
			return { threadId: committed.receipt.threadId, messageCount: handoff.messages.length };
		}),`;

const cliPatch = String.raw`const portableHandoffFile = String$2("file").pipe(withDescription$2("Path to the portable handoff JSON file."));
const portableFileAction = (action) => tryPromise({
	try: action,
	catch: (cause) => new ThreadUsageError({ detail: cause instanceof Error ? cause.message : String(cause) })
});
const withPortableHandoffTools = (flags, run) => withThreadTools({ ...flags, json: true, portableHandoff: true }, run).pipe(
	timeoutOrElse({ duration: "30 seconds", orElse: () => fail(new ThreadUsageError({
		detail: "Portable handoff timed out. Check that the running T3 server is from the same Win7 release."
	})) })
);
const threadExportCommand = make$1("export", {
	...projectLocationFlags, thread: threadArgument, file: portableHandoffFile, json: jsonFlag$1
}).pipe(withDescription("Save a finished text thread to a portable handoff file."), withHandler((flags) => gen(function* () {
	const threadId = yield* decodeThreadId(flags.thread);
	const bundled = yield* withPortableHandoffTools(flags, (tools) =>
		tools.call("t3_win7_handoff_export", { threadId }, Struct({ file: String$6, threadId: ThreadId, messageCount: Int$5 })));
	const file = yield* portableFileAction(() => Promise.resolve(encodePortableHandoff(JSON.parse(bundled.file))));
	// 先写完整临时文件，再用硬链接独占发布。既有交接文件不被覆盖。
	yield* portableFileAction(async () => {
		const temporary = flags.file + "." + PortableHandoffCrypto.randomUUID() + ".tmp";
		const handle = await NodeFSP.open(temporary, "wx");
		try {
			try { await handle.writeFile(file + "\n", "utf8"); }
			finally { await handle.close(); }
			await NodeFSP.link(temporary, flags.file);
		} finally { await NodeFSP.unlink(temporary); }
	});
	const result = { threadId: bundled.threadId, messageCount: bundled.messageCount };
	yield* flags.json ? printJson(result) : log("Exported " + result.messageCount + " message(s) from " + result.threadId + ".");
}).pipe(reportThreadErrors)));
const threadImportCommand = make$1("import", {
	...projectLocationFlags, file: portableHandoffFile, json: jsonFlag$1,
	project: String$1("project").pipe(withDescription$1("Target project id or path. Defaults to this directory."), withDefault("."))
}).pipe(withDescription("Restore a portable handoff as a new thread in a target project."), withHandler((flags) => gen(function* () {
	const file = yield* portableFileAction(async () => {
		const handle = await NodeFSP.open(flags.file, "r");
		try {
			const stat = await handle.stat();
			if (!stat.isFile() || stat.size > 4 * 1024 * 1024 + 1) throw new Error("Expected a portable handoff file of at most 4 MiB.");
			const buffer = Buffer.alloc(stat.size + 1);
			let bytesRead = 0;
			while (bytesRead < buffer.length) {
				const next = await handle.read(buffer, bytesRead, buffer.length - bytesRead, bytesRead);
				if (next.bytesRead === 0) break;
				bytesRead += next.bytesRead;
			}
			if (bytesRead !== stat.size) throw new Error("The portable handoff file changed while being read.");
			const text = new TextDecoder("utf-8", { fatal: true }).decode(buffer.subarray(0, bytesRead));
			return encodePortableHandoff(JSON.parse(text));
		} finally { await handle.close(); }
	});
	const result = yield* withPortableHandoffTools(flags, fn("cli.thread.import")(function* (tools) {
		const project = yield* resolveProject(tools, flags.project);
		return yield* tools.call("t3_win7_handoff_import", { projectId: project.id, file }, Struct({ threadId: ThreadId, messageCount: Int$5 }));
	}));
	yield* flags.json ? printJson(result) : log("Restored " + result.messageCount + " message(s) to " + result.threadId + ".");
}).pipe(reportThreadErrors)));
`;

const serverTools = String.raw`const portableHandoffResult = Struct({ threadId: ThreadId, messageCount: Number$1 });
const isPortableHandoffCli = (scope) => scope?.thread === undefined && scope?.client?.portableHandoff === true &&
	scope.client.access === "full-access" && !scope.client.linked;
// MCP 在注入 T3 调用上下文前查询此标志。客户端名称只控制发现，签名凭据由处理器独立验证。
const showPortableHandoff = (profile) => profile.clientInfo?.name === "t3-win7-portable-handoff-cli";
const portableHandoffCall = (operation) => writesEnvironment((input) => gen(function* () {
	const scope = yield* McpInvocationContext;
	if (!isPortableHandoffCli(scope)) return yield* new OrchestratorMcpFailure({ code: "capability_denied", message: "Use the local T3 thread CLI for portable handoffs." });
	const threads = yield* ThreadManagementService;
	const importer = yield* AgentSessionImporter;
	return yield* importer[operation](input, threads).pipe(mapError((cause) => new OrchestratorMcpFailure({
		code: "invalid_request", message: cause?.message ?? "The portable handoff failed."
	})));
}));
`;

const toolDefinitions = String.raw`make$22("t3_win7_handoff_export", {
	description: "Export a text thread for the local Win7 CLI.", parameters: Struct({ threadId: ThreadId }),
	success: Struct({ ...portableHandoffResult.fields, file: String$1 }), failure: OrchestratorMcpFailure,
	failureMode: "return", dependencies: [...dependencies$4, AgentSessionImporter]
}).annotate(EnabledWhen, showPortableHandoff), make$22("t3_win7_handoff_import", {
	description: "Import a text thread for the local Win7 CLI.", parameters: Struct({ projectId: ProjectId, file: String$1 }),
	success: portableHandoffResult, failure: OrchestratorMcpFailure,
	failureMode: "return", dependencies: [...dependencies$4, AgentSessionImporter]
}).annotate(EnabledWhen, showPortableHandoff), `;

function replaceOnce(source, original, replacement) {
  if (source.split(original).length !== 2) {
    throw new Error(`T3 便携交接入口与固定产物不匹配：${original}`);
  }
  return source.replace(original, () => replacement);
}

export function patchPortableHandoff(scratch) {
  const dist = join(scratch, 'apps', 'server', 'dist');
  const codec = `${encodePortableHandoff.toString()}\n`;
  const patch = (file, edit) => {
    const path = join(dist, file);
    writeFileSync(path, edit(readFileSync(path, 'utf8')));
  };
  patch('runtimeLayer-CMUqXtti.mjs', (source) => {
    source = replaceOnce(source, 'function messageEvents(input) {', `${codec}function messageEvents(input) {`);
    const anchor = '\t\timportNativeHistory: fn("importNativeHistoryV2")(function* (input) {';
    return replaceOnce(source, anchor, `${runtimePatch}\n${anchor}`);
  });
  patch('server-hANTJVk5.mjs', (source) => {
    const anchor = 'const OrchestratorToolkit = make$21(';
    source = replaceOnce(source, anchor, `${serverTools}${anchor}${toolDefinitions}`);
    source = replaceOnce(source, 'label: client.label,\n\t\t\t\taccess: client.access,', 'label: client.label,\n\t\t\t\taccess: client.access,\n\t\t\t\tportableHandoff: client.portableHandoff,');
    const handler = '\tt3_thread_list: reads((input) => gen(function* () {';
    return replaceOnce(source, handler, '\tt3_win7_handoff_export: portableHandoffCall("exportPortableHandoff"),\n' +
      '\tt3_win7_handoff_import: portableHandoffCall("importPortableHandoff"),\n' + handler);
  });
  patch('binCli-BVyffdQS.mjs', (source) => {
    const marker = '// src/cli/thread.ts';
    source = replaceOnce(source, marker, `import * as PortableHandoffCrypto from "node:crypto";\n${codec}${marker}`);
    source = replaceOnce(source, 'label: "t3 thread cli",', 'label: flags.portableHandoff ? "t3 win7 portable handoff cli" : "t3 thread cli",\n\t\t\tportableHandoff: flags.portableHandoff === true,');
    source = replaceOnce(source, 'clientName: "t3-thread-cli"', 'clientName: flags.portableHandoff ? "t3-win7-portable-handoff-cli" : "t3-thread-cli"');
    // 整体超时仍需等作用域清理完成；限制交接专用 HTTP 请求也使 DELETE 清理有上限。
    source = replaceOnce(source, 'endpoint: new URL("/mcp", origin).href,', `endpoint: new URL("/mcp", origin).href,
			...(flags.portableHandoff ? { fetchImplementation: (resource, init) => fetch(resource, {
				...init, signal: AbortSignal.any([...(init?.signal ? [init.signal] : []), AbortSignal.timeout(15000)])
			}) } : {}),`);
    const group = 'const threadCommand = make$1("thread")';
    source = replaceOnce(source, group, `${cliPatch}${group}`);
    return replaceOnce(source, '\tthreadShowCommand\n]));', '\tthreadShowCommand,\n\tthreadExportCommand,\n\tthreadImportCommand\n]));');
  });
  patch('relayTracing-DzPH5i5n.mjs', (source) => {
    // 使用本机 CLI 专属的签名主体。普通 OAuth 客户端给自己起同名标签也拿不到它。
    const subject = 'const MCP_CLIENT_SUBJECT = "mcp-client";';
    source = replaceOnce(source, subject, `${subject}\nconst PORTABLE_HANDOFF_SUBJECT = "win7-portable-handoff-cli";`);
    source = replaceOnce(source, 'const rejectMcpClientAudience = (session) => session.subject === MCP_CLIENT_SUBJECT ?',
      'const rejectMcpClientAudience = (session) => (session.subject === MCP_CLIENT_SUBJECT || session.subject === PORTABLE_HANDOFF_SUBJECT) ?');
    source = replaceOnce(source, 'session.subject === MCP_CLIENT_SUBJECT && session.method === "bearer-access-token" ? succeed({',
      '(session.subject === MCP_CLIENT_SUBJECT || session.subject === PORTABLE_HANDOFF_SUBJECT) && session.method === "bearer-access-token" ? succeed({\n\t\t\tportableHandoff: session.subject === PORTABLE_HANDOFF_SUBJECT,');
    return replaceOnce(source, 'subject: MCP_CLIENT_SUBJECT,\n\t\tmethod: "bearer-access-token",',
      'subject: input.portableHandoff === true ? PORTABLE_HANDOFF_SUBJECT : MCP_CLIENT_SUBJECT,\n\t\tmethod: "bearer-access-token",');
  });
}
