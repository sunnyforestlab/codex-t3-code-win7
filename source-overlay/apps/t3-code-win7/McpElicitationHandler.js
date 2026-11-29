			const t3Win7McpNativeRequests = new Map();
			yield* client.handleServerNotification("serverRequest/resolved", ({ requestId, threadId }) => gen(function* () {
				const pending = t3Win7McpNativeRequests.get(requestId);
				const entry = pending ? t3Win7PendingMcp.get(pending) : undefined;
				if (entry && entry.nativeThreadId === threadId) yield* succeed$3(entry.decision, { result: { action: "cancel" }, status: "expired" });
			}));
			yield* client.handleServerRequest("mcpServer/elicitation/request", (payload, wireId) => gen(function* () {
				const context = payload.turnId == null
					? yield* awaitRegisteredTurn(findActiveTurnByNativeThreadId(payload.threadId))
					: yield* awaitActiveTurn(payload.turnId);
				if (!context || context.providerThread.nativeThreadRef?.nativeId !== payload.threadId) return { action: "cancel" };
				const described = describeMcpElicitation(payload);
				const approval = toMcpElicitationResponse(payload, "accept");
				const url = payload.mode === "url" ? mcpElicitationUrl(payload.url, payload.serverName === "codex_apps") : null;
				const fields = payload.mode === "url" ? null : mcpElicitationForm(payload.requestedSchema);
				if (!url && !fields) return { action: "cancel" };
				const desktop = fields?.length === 0 && payload.message.startsWith("Win7 Computer Use request\n");

				// Preserve Codex's established once/session/always connector approval.
				const accessPrompt = /^Allow ChatGPT to use .+\?$/i.test(payload.message);
				const legacyApproval = !desktop && fields && approval.action === "accept" && (accessPrompt || fields.length === 0) && fields.every((field) => {
					const choice = Object.hasOwn(approval.content ?? {}, field.name) ? approval.content[field.name] : undefined;
					if (accessPrompt && field.type === "boolean") return typeof choice === "boolean" &&
						t3Win7IsMcpPersistenceField(field.name, field);
					return typeof choice === "string" && field.options?.some((option) => option.value === choice) &&
						/^(?:once|accept|approve|allow)(?:[_\s-]*(?:once(?:[_\s-]*only)?|this[_\s-]*time))?$/i.test(choice);
				});
				if (legacyApproval && context.input.runtimePolicy.runtimeMode === "full-access") return approval;
				const nativeRequestId = "mcp-elicitation:" + NodeCrypto.randomUUID();
				const artifacts = yield* buildApprovalRequestArtifacts({
					context,
					nativeItemId: nativeRequestId,
					nativeRequestId,
					requestKind: "mcp-elicitation",
					prompt: desktop ? "Desktop action approval" : legacyApproval ? payload.message : url ? "MCP browser authorization" : "MCP form",
					appName: legacyApproval ? described.appName : payload.serverName,
					options: legacyApproval ? described.options : [{ decision: "cancel", label: "Cancel", warning: "t3-win7-mcp-elicitation" }]
				});
				const decision = yield* make$90();
				const requestId = String(artifacts.request.id);
				const threadId = artifacts.node.threadId;
				const updateArtifact = (type, artifact, value) => emitProviderEvent({
					type, driver: CODEX_PROVIDER, threadId, [artifact]: value
				});
				const publish = gen(function* () {
					yield* updateArtifact("node.updated", "node", artifacts.node);
					yield* updateArtifact("turn_item.updated", "turnItem", artifacts.turnItem);
					yield* updateArtifact("runtime_request.updated", "runtimeRequest", artifacts.request);
				});
				if (legacyApproval) {
					yield* update$1(pendingRuntimeRequests, (current) => new Map(current).set(requestId, {
						type: "approval", requestKind: "mcp-elicitation", decision, threadId,
						providerTurnId: artifacts.request.providerTurnId,
						allowedDecisions: new Set(described.options?.map((option) => option.decision))
					}));
					return yield* publish.pipe(andThen(_await(decision)), map((resolved) => toMcpElicitationResponse(payload, resolved)),
						ensuring(update$1(pendingRuntimeRequests, (current) => {
							const updated = new Map(current);
							updated.delete(requestId);
							return updated;
						})));
				}
				const expired = { result: { action: "cancel" }, status: "expired" };
				const complete = (resolved) => gen(function* () {
					finishT3Win7Mcp(requestId, resolved.status);
					const completedAt = yield* now;
					const status = resolved.status === "accepted" ? "completed" : resolved.status === "failed" ? "failed" : "cancelled";
					const reason = {
						accepted: desktop ? "One desktop action approved." : url ? "Authorization confirmed by the user." : "Form submitted.",
						declined: "Request declined.",
						cancelled: "Request cancelled.",
						failed: "Authorization failed.",
						expired: "Request expired."
					}[resolved.status];
					yield* updateArtifact("node.updated", "node", { ...artifacts.node, status, completedAt });
					yield* updateArtifact("runtime_request.updated", "runtimeRequest", {
						...artifacts.request, status: resolved.status === "expired" ? "expired" : "resolved",
						...(resolved.status === "expired" ? { responseCapability: { type: "not_resumable", reason } } : {}),
						decision: resolved.result.action, resolvedAt: completedAt
					});
					yield* updateArtifact("turn_item.updated", "turnItem", {
						...artifacts.turnItem, options: [], status, completedAt, updatedAt: completedAt, reason
					});
				});
				t3Win7PendingMcp.set(requestId, {
					fields, url, decision, nativeThreadId: payload.threadId, desktop,
					threadId, providerTurnId: artifacts.request.providerTurnId,
					message: desktop ? payload.message.slice("Win7 Computer Use request\n".length) : payload.message,
					state: "ready"
				});
				if (wireId != null) t3Win7McpNativeRequests.set(wireId, requestId);
				return yield* gen(function* () {
					yield* publish;
					const resolved = yield* _await(decision).pipe(timeoutOrElse({
						duration: desktop ? "45 seconds" : t3Win7McpTimeout,
						orElse: () => succeed(expired)
					}));
					yield* complete(resolved);
					return resolved.result;
				}).pipe(ensuring(gen(function* () {
					if (wireId != null) t3Win7McpNativeRequests.delete(wireId);
					if (t3Win7PendingMcp.has(requestId)) yield* complete(expired);
				})));
			}).pipe(orDie));
