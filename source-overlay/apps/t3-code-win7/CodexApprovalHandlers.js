			const t3Win7NativeApprovals = new Map();
			yield* client.handleServerNotification("serverRequest/resolved", ({ requestId, threadId }) => gen(function* () {
				const pending = t3Win7NativeApprovals.get(requestId);
				if (pending && pending.nativeThreadId === threadId) yield* succeed$3(pending.decision, null);
			}));
			const requestNativeApproval = (kind, payload, wireId) => gen(function* () {
				const context = yield* awaitActiveTurn(payload.turnId);
				const cancelled = kind === "permissions" ? { permissions: {}, scope: "turn" } : { decision: "cancel" };
				if (!context || context.providerThread.nativeThreadRef?.nativeId !== payload.threadId) return cancelled;
				const nativeRequestId = payload.approvalId ?? `${payload.itemId}:${wireId}`;
				const requestKind = kind === "permissions" ? providerRequestKindFromPermissions(payload.permissions) : kind;
				const offered = kind === "command" ? payload.availableDecisions ?? ["accept", "decline", "cancel"]
					: kind === "permissions" ? ["accept", "acceptForSession", "decline"]
					: ["accept", "acceptForSession", "decline", "cancel"];
				const labels = {
					accept: kind === "command" ? payload.kind === "writeStdin" ? "Allow this terminal input" : "Allow this command"
						: kind === "permissions" ? "Grant for this turn" : "Allow this file change",
					acceptForSession: kind === "file-change" ? "Allow these files for this session"
						: kind === "permissions" ? "Grant for this session" : "Allow this command for this session",
					decline: "Decline",
					cancel: "Cancel turn"
				};
				const options = [...new Set(offered)].filter((decision) => typeof decision === "string" && Object.hasOwn(labels, decision))
					.map((decision) => ({ decision, label: labels[decision] }));
				const operation = kind === "file-change" ? codexFileChangeApprovalPrompt({
					...payload, reason: undefined, fileChanges: context.fileChangeKindsByItem.get(payload.itemId) ?? {}
				}) : payload.command ?? payload.networkApprovalContext?.host;
				const directory = payload.cwd ?? payload.grantRoot ?? context.input.runtimePolicy.cwd;
				const filesystem = kind === "permissions" ? payload.permissions?.fileSystem : undefined;
				const paths = filesystem?.entries?.map((entry) => entry.path?.path ?? entry.path?.value?.kind).filter(Boolean)
					?? [...filesystem?.read ?? [], ...filesystem?.write ?? []];
				const artifacts = yield* buildApprovalRequestArtifacts({
					context, nativeItemId: payload.itemId, nativeRequestId, requestKind,
					prompt: [...new Set([directory, operation, ...paths, payload.reason].filter(Boolean))].join("\n") || "Codex approval",
					appName: "Codex", options
				});
				const decision = yield* make$90();
				const pending = {
					type: "approval", requestKind, decision, allowedDecisions: new Set(options.map((option) => option.decision)),
					nativeThreadId: payload.threadId, threadId: artifacts.node.threadId, providerTurnId: artifacts.request.providerTurnId
				};
				const requestId = String(artifacts.request.id);
				if ((yield* get$2(pendingRuntimeRequests)).has(requestId)) return cancelled;
				t3Win7NativeApprovals.set(wireId, pending);
				yield* update$1(pendingRuntimeRequests, (current) => new Map(current).set(requestId, pending));
				const emitApproval = (type, field, value) => emitProviderEvent({
					type, driver: CODEX_PROVIDER, threadId: artifacts.node.threadId, [field]: value
				});
				let completed = false;
				return yield* gen(function* () {
					yield* emitApproval("node.updated", "node", artifacts.node);
					yield* emitApproval("turn_item.updated", "turnItem", artifacts.turnItem);
					yield* emitApproval("runtime_request.updated", "runtimeRequest", artifacts.request);
					const resolved = yield* _await(decision);
					if (resolved === null) return cancelled;
					completed = true;
					return kind === "permissions" ? permissionsResponseFromDecision({ decision: resolved, permissions: payload.permissions })
						: { decision: resolved };
				}).pipe(ensuring(gen(function* () {
					t3Win7NativeApprovals.delete(wireId);
					yield* update$1(pendingRuntimeRequests, (current) => {
						const updated = new Map(current);
						updated.delete(requestId);
						return updated;
					});
					if (completed) return;
					const completedAt = yield* now;
					yield* emitApproval("node.updated", "node", { ...artifacts.node, status: "cancelled", completedAt });
					yield* emitApproval("runtime_request.updated", "runtimeRequest", {
						...artifacts.request, status: "expired", resolvedAt: completedAt,
						responseCapability: { type: "not_resumable", reason: "Codex approval expired when the original request closed." }
					});
					yield* emitApproval("turn_item.updated", "turnItem", {
						...artifacts.turnItem, options: [], status: "cancelled", completedAt, updatedAt: completedAt,
						reason: "Codex approval expired when the original request closed."
					});
				})));
			}).pipe(orDie);
			yield* client.handleServerRequest("item/commandExecution/requestApproval", (payload, wireId) => requestNativeApproval("command", payload, wireId));
			yield* client.handleServerRequest("item/fileChange/requestApproval", (payload, wireId) => requestNativeApproval("file-change", payload, wireId));
			yield* client.handleServerRequest("item/permissions/requestApproval", (payload, wireId) => requestNativeApproval("permissions", payload, wireId));
