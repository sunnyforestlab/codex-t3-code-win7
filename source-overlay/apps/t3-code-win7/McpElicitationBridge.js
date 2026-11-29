import { mcpElicitationForm, mcpElicitationContent, mcpElicitationUrl } from './T3Win7McpElicitation.mjs';

const t3Win7PendingMcp = new Map();
const t3Win7FinishedMcp = new Map();
const t3Win7McpTimeout = '15 minutes';

function finishT3Win7Mcp(requestId, status) {
  if (!t3Win7PendingMcp.has(requestId)) return;
  t3Win7PendingMcp.delete(requestId);
  t3Win7FinishedMcp.set(requestId, status);
  setTimeout(() => t3Win7FinishedMcp.delete(requestId), 15 * 60 * 1000).unref();
}

function skipT3Win7McpProtocolLog(event, requests) {
  if (event.stage !== 'decoded') return false;
  const envelope = event.payload;
  if (event.direction === 'incoming' && envelope?.method === 'mcpServer/elicitation/request') {
    requests.add(envelope.id);
    return true;
  }
  if (event.direction === 'incoming' && envelope?.method === 'serverRequest/resolved') {
    requests.delete(envelope.params?.requestId);
    return false;
  }
  return event.direction === 'outgoing' && requests.delete(envelope?.id);
}

const t3Win7McpElicitationRoute = unwrap(gen(function* () {
  const auth = yield* EnvironmentAuth;
  return add$2('POST', '/api/t3-win7/mcp-elicitation', gen(function* () {
    const request = yield* HttpServerRequest;
    const response = (payload, status = 200) => text$4(JSON.stringify(payload), {
      status, contentType: 'application/json', headers: { 'cache-control': 'no-store' },
    });
    // Desktop assets use t3code://app; authorize against the primary backend using its existing bearer session.
    if (!DESKTOP_RENDERER_ORIGINS.includes(request.headers.origin) ||
        !request.headers['content-type']?.startsWith('application/json') ||
        !/^Bearer\s+\S+$/i.test(request.headers.authorization ?? '')) return response({ status: 'forbidden' }, 403);
    const session = yield* auth.authenticateHttpRequest(request).pipe(option);
    if (session._tag === 'None') return response({ status: 'forbidden' }, 401);
    if (!session.value.scopes.includes(AuthOrchestrationOperateScope)) return response({ status: 'forbidden' }, 403);
    const input = getOrUndefined(yield* request.json.pipe(provideService(MaxBodySize, bytes(65536)), option));
    if (!input || typeof input.requestId !== 'string') return response({ status: 'invalid' }, 400);
    const entry = t3Win7PendingMcp.get(input.requestId);
    if (!entry) return response({ status: t3Win7FinishedMcp.get(input.requestId) ?? 'expired' }, 410);
    if (input.action === 'read') {
      const identity = { threadId: entry.threadId, providerTurnId: entry.providerTurnId };
      const status = entry.submitted ? 'submitted' : entry.state;
      return response(entry.url
        ? { ...identity, status, mode: 'url', destination: entry.url.host, message: entry.message }
        : { ...identity, status, mode: entry.desktop ? 'desktop' : 'form', fields: entry.fields, message: entry.message });
    }
    if (input.threadId !== entry.threadId || input.providerTurnId !== entry.providerTurnId) return response({ status: 'invalid' }, 422);
    if (entry.submitted) return response({ status: 'submitted' });
    if (input.action === 'open' && entry.url) {
      return response({ status: entry.state, url: entry.url.href });
    }
    if (input.action === 'opened' && entry.url) {
      entry.state = 'waiting';
      return response({ status: 'waiting' });
    }
    let result;
    if (input.action === 'accept') {
      if (entry.url && entry.state === 'waiting') result = { action: 'accept' };
      else if (entry.desktop) result = { action: 'accept', content: {} };
      else if (!entry.url) {
        const content = mcpElicitationContent(entry.fields, input.content);
        if (content !== null) result = { action: 'accept', content };
      }
    } else if (['decline', 'cancel', 'failed'].includes(input.action)) {
      result = { action: input.action === 'decline' ? 'decline' : 'cancel' };
    }
    if (!result) return response({ status: 'invalid' }, 422);
    const status = { accept: 'accepted', decline: 'declined', cancel: 'cancelled', failed: 'failed' }[input.action];
    entry.submitted = status;
    if (!(yield* succeed$3(entry.decision, { result, status }))) return response({ status: 'expired' }, 410);
    return response({ status: 'submitted' });
  }));
}));
