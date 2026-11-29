import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { networkInterfaces, tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createModelConfigRuntime, quoteCodexLaunchArg } from './ModelConfigRuntime.mjs';

// 用假凭据封装运行测试，不依赖用户账户或系统实际密钥。
const safeStorage = {
  isEncryptionAvailable: () => true,
  encryptString: (value) => Buffer.from(value).map((byte) => byte ^ 0xff),
  decryptString: (value) => Buffer.from(value).map((byte) => byte ^ 0xff).toString(),
};

async function startUpstream(t, label, host = '127.0.0.1') {
  const requests = [];
  const gates = new Map();
  const server = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks));
    requests.push({ model: body.model, key: req.headers.authorization });
    const gate = gates.get(body.model);
    if (gate) {
      gate.received();
      await gate.wait;
    }
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.end(`data: ${JSON.stringify({ choices: [{ delta: { content: `${label} ${body.model}` }, finish_reason: 'stop' }] })}\n\ndata: [DONE]\n\n`);
  });
  server.listen(0, host);
  await once(server, 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); });
  return {
    upstream: `http://${host}:${server.address().port}/v1/chat/completions`,
    requests,
    hold(model) {
      const { promise: seen, resolve: received } = Promise.withResolvers();
      const { promise: wait, resolve: release } = Promise.withResolvers();
      gates.set(model, { received, wait });
      return { seen, release };
    },
  };
}

async function startResponsesUpstream(t, host = '127.0.0.1') {
  const requests = [];
  const modelRequests = [];
  const { promise: cancelled, resolve: onCancel } = Promise.withResolvers();
  const frame = Buffer.from([
    ': heartbeat',
    'id: fixture-event',
    'event: response.output_text.delta',
    'data: {"type":"response.output_text.delta","delta":"原生流"}',
    '',
    'event: response.completed',
    'data: {"type":"response.completed","response":{"id":"resp_raw","output":[]}}',
    '',
    '',
  ].join('\r\n'));
  const server = createServer(async (req, res) => {
    if (req.method === 'GET' && req.url === '/v1/models') {
      modelRequests.push({ path: req.url, key: req.headers.authorization });
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ data: [{ id: 'gpt-5.5' }] }));
      return;
    }
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks));
    requests.push({ path: req.url, body, key: req.headers.authorization });
    if (body.input === 'reject') {
      res.writeHead(429, { 'content-type': 'application/json', 'x-request-id': 'req-fixture-429' });
      res.end(JSON.stringify({ error: { code: 'rate_limit', message: 'fixture-new rejected' } }));
      return;
    }
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const split = frame.indexOf('原生流') + 1;
    res.write(frame.subarray(0, split));
    if (body.input === 'cancel') {
      res.once('close', onCancel);
    } else {
      res.end(frame.subarray(split));
    }
  });
  server.listen(0, host);
  await once(server, 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); });
  return { upstream: `http://${host}:${server.address().port}/v1/responses`, requests, modelRequests, frame, cancelled };
}

async function save(runtime, profile, success = true) {
  const draft = await runtime.command('save', profile);
  await runtime.command('finish', { operationId: draft.operationId, success });
  return draft;
}

test('官方 API 只使用内置 Codex 目录与密钥可见模型的交集，切换失败保留原连接', async (t) => {
  const root = await mkdtemp(join(tmpdir(), "t3-O'Brien 模型-"));
  const home = join(root, 'codex');
  const requests = [];
  const credentials = ['new-fixture-key', 'invalid-fixture-key'];
  let available = ['gpt-6.2-sol', 'gpt-5.5', 'gpt-6.2-sol-realtime', 'codex-auto-review'];
  const options = {
    accountHome: home,
    requestModels: async (url, key) => {
      requests.push({ url: url.href, key });
      if (key === credentials[1]) throw new Error('modelListAuthFailed');
      return { models: available };
    },
  };
  let runtime = await createModelConfigRuntime(root, safeStorage, undefined, options);
  t.after(async () => { runtime.close(); await rm(root, { recursive: true, force: true }); });
  const current = { driver: 'codex', displayName: 'My Codex', config: {
    launchArgs: '--disable hooks', homePath: home, binaryPath: 'custom-codex',
  }, environment: [{ name: 'CUSTOM', value: 'kept' }, { name: 'OPENAI_API_KEY', valueRedacted: true },
    { name: 'CODEX_APP_SERVER_LOGIN_ISSUER', value: 'https://issuer.example.invalid' }] };
  const draft = await runtime.command('officialApply', { mode: 'api', apiKey: credentials[0], current });
  assert.equal(draft.id, 'codex');
  assert.equal(draft.instance.displayName, 'My Codex');
  assert.equal(draft.instance.config.homePath, home);
  assert.equal(draft.instance.environment.find(({ name }) => name === 'CODEX_APP_SERVER_LOGIN_ISSUER').value, '');
  assert.equal(draft.instance.config.binaryPath, 'custom-codex');
  assert.equal(draft.instance.environment[0].value, 'kept');
  assert.equal(draft.instance.environment.find((entry) => entry.name === 'OPENAI_API_KEY').value, '');
  assert.deepEqual(draft.instance.config.customModels, ['gpt-6.2-sol', 'gpt-5.5']);
  const catalogPath = join(root, 'official-api-models.json');
  assert.ok(draft.instance.config.launchArgs.includes(quoteCodexLaunchArg(`model_catalog_json=${JSON.stringify(catalogPath)}`)));
  assert.deepEqual(requests[0], { url: 'https://api.openai.com/v1/models', key: credentials[0] });
  assert.ok(!JSON.stringify(draft).includes(credentials[0]));
  const applied = await runtime.command('officialFinish', { operationId: draft.operationId, success: true });
  assert.equal(applied.mode, 'api');
    assert.equal(await runtime.command('officialRevealKey'), credentials[0]);
  assert.ok(applied.hasKey);
  const { models } = JSON.parse(await readFile(catalogPath, 'utf8'));
  assert.deepEqual(models.map((model) => model.slug), applied.models);
  assert.ok(models[0].supported_reasoning_levels.length > 0);
  const store = join(root, 'official.json');
  assert.ok(!(await readFile(store, 'utf8')).includes(credentials[0]));

  available = ['gpt-5.5'];
  const refresh = await runtime.command('officialRefresh', { current: draft.instance });
  assert.deepEqual(refresh.instance.config.customModels, ['gpt-5.5']);
  assert.equal(refresh.instance.config.launchArgs, draft.instance.config.launchArgs);
  assert.notDeepEqual(refresh.instance.environment, draft.instance.environment);
  const rolledBack = await runtime.command('officialFinish', { operationId: refresh.operationId, success: false });
  assert.deepEqual(rolledBack.models, applied.models);
  await assert.rejects(runtime.command('officialApply', { mode: 'api', apiKey: credentials[1], current: draft.instance }),
    { message: 'modelListAuthFailed' });
  assert.deepEqual(await runtime.command('officialStatus'), applied);
  const { port, routeToken } = JSON.parse(await readFile(store, 'utf8'));
  runtime.close();
  runtime = await createModelConfigRuntime(root, safeStorage, undefined, options);
  const restored = await runtime.command('officialStatus');
  assert.deepEqual(restored, applied);
  assert.ok(draft.instance.config.launchArgs.includes(`http://127.0.0.1:${port}/${routeToken}/v1`));
});

test('官方 API 密钥独立调用 Responses，ChatGPT 凭据不参与转发', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 't3-official-responses-'));
  const fixture = await startResponsesUpstream(t);
  const credential = 'fixture-only-official-key';
  const runtime = await createModelConfigRuntime(root, safeStorage, undefined, {
    accountHome: join(root, 'codex-home'), apiBase: new URL('./', fixture.upstream).href.replace(/\/$/u, ''),
    openCodex() { throw new Error('The API key path must not start the ChatGPT account process'); },
  });
  t.after(async () => { runtime.close(); await rm(root, { recursive: true, force: true }); });
  const draft = await runtime.command('officialApply', { mode: 'api', apiKey: credential });
  assert.deepEqual(fixture.modelRequests, [{ path: '/v1/models', key: `Bearer ${credential}` }]);
  await runtime.command('officialFinish', { operationId: draft.operationId, success: true });
  const { port, routeToken } = JSON.parse(await readFile(join(root, 'official.json'), 'utf8'));
  const responses = `http://127.0.0.1:${port}/${routeToken}/v1/responses`;
  const body = { model: 'gpt-5.5', input: 'fixture', stream: true };
  const send = (input) => fetch(responses, {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer downstream-only' },
    body: JSON.stringify(input), signal: AbortSignal.timeout(5000),
  });
  const reply = await send(body);
  assert.equal(reply.status, 200);
  assert.deepEqual(Buffer.from(await reply.arrayBuffer()), fixture.frame);
  assert.deepEqual(fixture.requests, [{ path: '/v1/responses', body, key: `Bearer ${credential}` }]);
  const rejected = await send({ ...body, input: 'reject' });
  assert.equal(rejected.status, 429);
  assert.equal(rejected.headers.get('x-request-id'), 'req-fixture-429');
  assert.equal((await rejected.json()).error.code, 'rate_limit');
});

test('ChatGPT 登录回调限制域名并使用同一个官方 Codex 的会话目录', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 't3-official-account-'));
  const requests = [];
  const homes = [];
  const opened = [];
  let signedIn = false;
  let authUrl = 'https://auth.openai.com.evil.test/authorize';
  let closed = 0;
  const openCodex = (home) => {
    homes.push(home);
    return {
      initialize: async () => {},
      close: () => { closed++; },
      completed: (loginId) => signedIn && loginId === 'test-login' ? { success: true } : undefined,
      request: async (method, params) => {
        requests.push({ method, params });
        if (method === 'account/login/start') return { type: 'chatgpt', loginId: 'test-login', authUrl };
        if (method === 'account/read') return { account: signedIn ? { type: 'chatgpt' } : null };
        if (method === 'model/list') return params.cursor ? { data: [{ model: 'second' }, { model: 'first' }] }
          : { data: [{ model: 'first' }], nextCursor: 'next' };
        throw new Error(method);
      },
    };
  };
  const shared = join(root, 'existing-codex');
  const current = { config: { homePath: shared } };
  const options = { accountHome: join(root, 'fallback'), openCodex, openBrowser: async (url) => opened.push(url) };
  const runtime = await createModelConfigRuntime(root, safeStorage, undefined, options);
  t.after(async () => { runtime.close(); await rm(root, { recursive: true, force: true }); });
  await assert.rejects(runtime.command('officialStartLogin', { current }), { code: 'officialConnectionFailed' });
  assert.deepEqual(opened, []);
  assert.equal(closed, 1);
  authUrl = 'https://auth.openai.com/authorize';
  assert.equal((await runtime.command('officialStartLogin', { current })).loginPending, true);
  assert.deepEqual(opened, [authUrl]);
  assert.deepEqual(requests.at(-1).params, { type: 'chatgpt' });
  signedIn = true;
  assert.equal((await runtime.command('officialStatus')).accountStatus, 'connected');
  const draft = await runtime.command('officialApply', { mode: 'account', current });
  assert.equal(draft.id, 'codex');
  assert.equal(draft.instance.config.homePath, shared);
  assert.deepEqual(draft.instance.config.customModels, ['first', 'second']);
  assert.deepEqual(homes, [shared, shared, shared]);
  assert.equal((await runtime.command('officialFinish', { operationId: draft.operationId, success: true })).mode, 'account');
  assert.equal(closed, 3);
});

test('ChatGPT 登录取消、过期、进程退出及退出账号后重新打开的状态', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 't3-official-lifecycle-'));
  const sessions = [];
  let account = { type: 'chatgpt' };
  let accountError;
  const options = {
    accountHome: join(root, 'codex-home'), loginTimeoutMs: 25, openBrowser: async () => {},
    openCodex() {
      const session = { id: `login-${sessions.length}`, requests: [], closed: false };
      sessions.push(session);
      return {
        initialize: async () => {},
        stopped: () => session.exited,
        completed: (id) => session.completion?.loginId === id ? session.completion : undefined,
        close: () => { session.closed = true; },
        request: async (method, params) => {
          session.requests.push([method, params]);
          if (method === 'account/login/start') return { type: 'chatgpt', loginId: session.id, authUrl: 'https://auth.openai.com/authorize' };
          if (method === 'account/login/cancel') return { status: 'canceled' };
          if (method === 'account/read') {
            if (accountError) throw accountError;
            return { account };
          }
          if (method === 'account/logout') { account = null; accountError = undefined; return {}; }
          throw new Error(method);
        },
      };
    },
  };
  const runtime = await createModelConfigRuntime(root, safeStorage, undefined, options);
  t.after(async () => { runtime.close(); await rm(root, { recursive: true, force: true }); });
  assert.equal((await runtime.command('officialInspect')).accountStatus, 'connected');
  await runtime.command('officialStartLogin');
  const canceled = sessions.at(-1);
  assert.equal((await runtime.command('officialCancelLogin')).loginOutcome, 'cancelled');
  assert.deepEqual(canceled.requests.at(-1), ['account/login/cancel', { loginId: canceled.id }]);
  assert.equal(canceled.closed, true);
  canceled.completion = { loginId: canceled.id, success: true };
  await runtime.command('officialStartLogin');
  const failed = sessions.at(-1);
  failed.completion = canceled.completion;
  assert.equal((await runtime.command('officialStatus')).loginPending, true);
  failed.exited = true;
  assert.equal((await runtime.command('officialStatus')).loginOutcome, 'failed');
  await runtime.command('officialStartLogin');
  const expired = sessions.at(-1);
  await new Promise((resolve) => setTimeout(resolve, 55));
  assert.equal((await runtime.command('officialStatus')).loginOutcome, 'timedOut');
  assert.equal(expired.closed, true);
  accountError = new Error('Your access token could not be refreshed because your refresh token has expired.');
  assert.equal((await runtime.command('officialInspect')).accountStatus, 'expired');
  await assert.rejects(runtime.command('officialApply', { mode: 'account' }), { code: 'officialSessionExpired' });
  accountError = new Error('workspace routing discovery timed out');
  await assert.rejects(runtime.command('officialInspect'), accountError);
  assert.equal((await runtime.command('officialStatus')).accountStatus, 'unknown');
  assert.equal((await runtime.command('officialLogout')).accountStatus, 'disconnected');
  assert.equal(sessions.at(-1).requests.at(-1)[0], 'account/logout');
  runtime.close();
  const reopened = await createModelConfigRuntime(root, safeStorage, undefined, options);
  t.after(() => reopened.close());
  assert.equal((await reopened.command('officialInspect')).accountStatus, 'disconnected');
  await reopened.command('officialStartLogin');
  const completed = sessions.at(-1);
  account = { type: 'chatgpt' };
  completed.completion = { loginId: completed.id, success: true };
  completed.exited = true;
  await new Promise((resolve) => setTimeout(resolve, 55));
  const completedStatus = await reopened.command('officialStatus');
  assert.equal(completedStatus.loginOutcome, 'connected');
  assert.equal(completedStatus.accountStatus, 'connected');
  assert.equal(completed.requests.some(([method]) => method === 'account/login/cancel'), false);
  reopened.close();

  const afterAuthorization = await createModelConfigRuntime(root, safeStorage, undefined, options);
  t.after(() => afterAuthorization.close());
  assert.equal((await afterAuthorization.command('officialInspect')).accountStatus, 'connected');
});

test('模型列表与测速使用当前地址的同源 GET，并保护已保存的密钥', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 't3-model-config-'));
  const runtime = await createModelConfigRuntime(root, safeStorage);
  const requests = [];
  const upstream = createServer((req, res) => {
    requests.push({ method: req.method, url: req.url, key: req.headers.authorization });
    if (req.url === '/redirect/models') {
      res.writeHead(302, { location: '/leak/models' }).end();
    } else if (req.url === '/missing/models') {
      res.writeHead(404).end();
    } else if (req.url === '/unauthorized/models') {
      res.writeHead(401).end();
    } else if (req.url === '/too-large/models') {
      res.end('0'.repeat(2 * 1024 * 1024 + 1));
    } else {
      res.end(JSON.stringify({ data: [{ id: 'model-a' }, { id: 'model-a' }, { id: ' SDK/model-b ' }, { id: null },
        { id: 'Bearer diagnostic-secret' }, { id: '\u0000bad' }] }));
    }
  });
  upstream.listen(0, '127.0.0.1');
  await once(upstream, 'listening');
  t.after(async () => {
    runtime.close();
    upstream.closeAllConnections();
    upstream.close();
    await rm(root, { recursive: true, force: true });
  });
  const base = `http://127.0.0.1:${upstream.address().port}`;
  const profile = { name: 'Diagnostics', models: ['model-a'], protocol: 'responses', upstream: base + '/custom/v1/responses' };
  const { id } = await save(runtime, { ...profile, apiKey: 'diagnostic-secret' });
  const query = { ...profile, id, upstream: base + '/custom/v1/' };
  assert.equal((await runtime.command('list'))[0].upstream, base + '/custom/v1');
  const result = await runtime.command('fetchModels', query);
  assert.deepEqual(result.models, ['model-a', 'SDK/model-b']);
  assert.ok(result.elapsedMs > 0);
  assert.equal(result.truncated, false);
  assert.deepEqual(requests.at(-1), { method: 'GET', url: '/custom/v1/models', key: 'Bearer diagnostic-secret' });
  const latency = await runtime.command('testEndpoint', { ...query, clearKey: true });
  assert.deepEqual(Object.keys(latency), ['elapsedMs']);
  assert.ok(latency.elapsedMs > 0);
  assert.equal(requests.at(-1).key, undefined);
  await runtime.command('fetchModels', { ...query, upstream: base + '/changed/v1' });
  assert.equal(requests.at(-1).key, undefined);
  await runtime.command('fetchModels', { ...query, protocol: 'chat-completions' });
  assert.equal(requests.at(-1).key, undefined);
  await runtime.command('fetchModels', { ...query, protocol: 'chat-completions', apiKey: 'edited' });
  assert.deepEqual(requests.at(-1), { method: 'GET', url: '/custom/v1/models', key: 'Bearer edited' });
  for (const [path, code] of [
    ['/redirect', 'modelListFailed'], ['/missing', 'modelListUnavailable'], ['/unauthorized', 'modelListAuthFailed'],
    ['/too-large', 'modelListInvalid'],
  ]) {
    await assert.rejects(runtime.command('fetchModels', { ...query, upstream: base + path + '/responses' }), { code });
  }
  assert(!requests.some(({ url }) => url === '/leak/models'));
  await assert.rejects(runtime.command('fetchModels', { ...query, upstream: base.replace('http:', 'ftp:') + '/responses' }),
    { code: 'invalidResponsesEndpoint' });
  assert.deepEqual((await runtime.command('list'))[0].models, ['model-a']);
});

test('供应商默认模型与本地资料可恢复并回退，旧资料沿用第一项', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 't3-model-config-'));
  const id = 'chat-' + 'a'.repeat(32);
  const profile = { id, name: 'old', upstream: 'https://localhost/v1/responses', protocol: 'responses',
    models: ['first', 'second'] };
  const store = join(root, 'providers.json');
  const harness = { executable: 'harness.exe', args: [] };
  await writeFile(store, JSON.stringify([profile]));
  let runtime = await createModelConfigRuntime(root, safeStorage, () => harness);
  t.after(async () => { runtime.close(); await rm(root, { recursive: true, force: true }); });
  assert.equal((await runtime.command('list'))[0].defaultModel, 'first');
  const input = { ...profile, defaultModel: 'second', note: ' 公司账号 ', website: 'https://example.test' };
  const change = await save(runtime, input);
  const home = change.instance.config.homePath;
  const configPath = join(home, 'config.toml');
  const unrelatedConfig = '\n[features]\nmemories = true\n\n[plugins."qa@local"]\nenabled = false\n';
  await writeFile(configPath, (await readFile(configPath, 'utf8')) + unrelatedConfig);
  assert.deepEqual(change.instance.config.customModels, ['second', 'first']);
  assert.match(await readFile(join(home, 'config.toml'), 'utf8'), /^model = "second"$/m);
  const catalog = JSON.parse(await readFile(join(home, 'models.json'), 'utf8'));
  assert.deepEqual(catalog.models.map(({ slug }) => slug), ['second', 'first']);
  await save(runtime, { ...input, defaultModel: 'first', note: '', website: '' }, false);
  assert.match(await readFile(join(home, 'config.toml'), 'utf8'), /^model = "second"$/m);
  await assert.rejects(save(runtime, { ...input, defaultModel: 'absent' }), { code: 'invalidDefaultModel' });
  await assert.rejects(save(runtime, { ...input, note: 'n'.repeat(241) }), { code: 'invalidNote' });
  for (const website of ['javascript:alert(1)', 'https://user:password@example.test']) {
    await assert.rejects(save(runtime, { ...input, website }), { code: 'invalidWebsite' });
  }
  const dsh = await save(runtime, { ...input, id: undefined, target: 'dsh' });
  const patch = JSON.parse(await readFile(dsh.instance.config.commandArgs.at(-1), 'utf8'));
  assert.equal(patch.find(({ id }) => id === 'acp').config.model, 'second');
  runtime.close();
  runtime = await createModelConfigRuntime(root, safeStorage, () => harness);
  const [restored] = await runtime.command('list');
  assert.deepEqual(restored.models, ['first', 'second']);
  assert.equal(restored.defaultModel, 'second');
  assert.equal(restored.note, '公司账号');
  assert.ok((await readFile(configPath, 'utf8')).includes(unrelatedConfig));
  assert.equal(restored.website, 'https://example.test/');
  const cleared = await save(runtime, { ...input, note: '', website: '' });
  const [updated] = await runtime.command('list');
  assert.equal(cleared.id, id);
  assert.equal(updated.note, undefined);
  assert.equal(updated.website, undefined);
});

test('只有明确请求同一供应商的已保存地址和协议才返回密钥', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 't3-model-config-'));
  const runtime = await createModelConfigRuntime(root, safeStorage);
  t.after(async () => { runtime.close(); await rm(root, { recursive: true, force: true }); });
  const profile = { name: 'Reveal', upstream: 'http://[2001:db8::10]:8080/v1/responses', protocol: 'responses', models: ['model-a'] };
  const { id } = await save(runtime, { ...profile, apiKey: 'test-key' });
  const [saved] = await runtime.command('list');
  assert.equal(saved.hasKey, true);
  assert.equal(saved.apiKey, undefined);
  assert.equal(saved.upstream, 'http://[2001:db8::10]:8080/v1');
  assert.equal(await runtime.command('revealKey', { ...saved, upstream: `${saved.upstream}/` }), 'test-key');
  await assert.rejects(runtime.command('revealKey', { ...saved, id: 'missing' }), { code: 'providerMissing' });
  await assert.rejects(runtime.command('revealKey', { ...saved, upstream: 'https://other.test/v1' }), { code: 'operationFailed' });
  await assert.rejects(runtime.command('revealKey', { ...saved, protocol: 'chat-completions' }), { code: 'operationFailed' });
  await save(runtime, { ...saved, clearKey: true });
  assert.equal(await runtime.command('revealKey', saved), '');
});

test('DeepSeek Harness 使用独立 ACP 启动参数，恢复与回滚更新同一个模型地址', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 't3-model-config-'));
  const harness = { executable: 'test-harness.exe', args: ['--profile', 'acp'] };
  const findHarness = () => harness;
  const first = await startResponsesUpstream(t);
  const second = await startResponsesUpstream(t);
  let runtime = await createModelConfigRuntime(root, safeStorage, findHarness);
  t.after(async () => { runtime?.close(); await rm(root, { recursive: true, force: true }); });
  const profile = { name: 'DeepSeek Harness', target: 'dsh', protocol: 'responses', upstream: first.upstream,
    models: ['model-甲'], apiKey: 'fixture-first' };
  const draft = await save(runtime, profile);
  const instance = draft.instance;
  assert.equal(instance.driver, 'acpRegistry');
  assert.equal(instance.config.source, 'local');
  assert.equal(instance.config.commandPath, harness.executable);
  assert.deepEqual(instance.config.commandArgs.slice(0, 3), ['--profile', 'acp', '--patch']);
  const path = instance.config.commandArgs[3];
  assert.equal(path, join(instance.environment.find(({ name }) => name === 'DSH_HOME').value, 't3-provider.patch.yml'));
  async function patch() {
    const contents = await readFile(path, 'utf8');
    assert(!contents.includes('fixture-first'));
    return JSON.parse(contents);
  }
  const [plugin, acp] = await patch();
  assert.deepEqual(acp.config, { provider: 't3-win7', model: 'model-甲' });
  const endpoint = plugin.config.providers['t3-win7'].baseURL + '/responses';
  assert.equal((await request(endpoint, 'model-甲')).status, 200);
  const failed = await save(runtime, { ...profile, id: draft.id, upstream: second.upstream, models: ['model-乙'] }, false);
  assert.equal(failed.instance.config.commandArgs[3], path);
  assert.deepEqual(await patch(), [plugin, acp]);
  assert.equal((await request(endpoint, 'model-甲')).status, 200);
  assert.equal(second.requests.length, 0);
  await assert.rejects(save(runtime, { ...profile, id: draft.id, target: 'codex' }), { code: 'invalidTarget' });
  runtime.close();
  runtime = await createModelConfigRuntime(root, safeStorage, () => undefined);
  const [profileAfterRestart] = await runtime.command('list');
  assert.equal(profileAfterRestart.target, 'dsh');
  const [restored] = await patch();
  assert.equal((await request(restored.config.providers['t3-win7'].baseURL + '/responses', 'model-甲')).status, 200);
  await assert.rejects(save(runtime, profile), { code: 'harnessUnavailable' });
});

async function responsesUrl(draft) {
  const config = await readFile(join(draft.instance.config.homePath, 'config.toml'), 'utf8');
  return `${config.match(/^base_url = "([^"]+)"/mu)[1]}/responses`;
}

function request(url, model, headers = {}) {
  return fetch(url, {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify({ model, stream: true, input: [{ role: 'user', content: 'fixture' }] }),
    signal: AbortSignal.timeout(5000),
  });
}

test('非回环 HTTP 供应商支持模型列表、测速、聊天流和重启恢复', async (t) => {
  const endpoint = Object.values(networkInterfaces()).flat().find(({ internal, family, address }) =>
    !internal && family === 'IPv4' && !address.startsWith('169.254.'));
  if (!endpoint) return t.skip('没有非回环 IPv4 地址');
  const root = await mkdtemp(join(tmpdir(), 't3-model-config-'));
  let runtime = await createModelConfigRuntime(root, safeStorage);
  t.after(async () => { runtime.close(); await rm(root, { recursive: true, force: true }); });
  const chat = await startUpstream(t, 'HTTP Chat', endpoint.address);
  const native = await startResponsesUpstream(t, endpoint.address);
  const chatProfile = { name: 'HTTP Chat', upstream: chat.upstream, models: ['shared'] };
  const nativeProfile = { name: 'HTTP Responses', upstream: native.upstream, protocol: 'responses', models: ['shared'] };
  const chatDraft = await save(runtime, chatProfile);
  const nativeDraft = await save(runtime, { ...nativeProfile, apiKey: 'fixture-lan' });
  const query = { ...nativeProfile, id: nativeDraft.id };
  assert.deepEqual((await runtime.command('fetchModels', query)).models, ['gpt-5.5']);
  assert.ok((await runtime.command('testEndpoint', query)).elapsedMs > 0);
  assert.deepEqual(native.modelRequests.map(({ key }) => key), ['Bearer fixture-lan', 'Bearer fixture-lan']);

  runtime.close();
  runtime = await createModelConfigRuntime(root, safeStorage);
  const chatUrl = await responsesUrl(chatDraft);
  const nativeUrl = await responsesUrl(nativeDraft);
  assert.match(await (await request(chatUrl, 'shared')).text(), /HTTP Chat shared/u);
  assert.deepEqual(Buffer.from(await (await request(nativeUrl, 'shared')).arrayBuffer()), native.frame);
  assert.equal(native.requests.at(-1).key, 'Bearer fixture-lan');
});

test('保存的模型独立路由，编辑和删除保留进行中的流', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 't3-model-config-'));
  const first = await startUpstream(t, '甲');
  const second = await startUpstream(t, '乙');
  let runtime = await createModelConfigRuntime(root, safeStorage);
  t.after(async () => { runtime?.close(); await rm(root, { recursive: true, force: true }); });

  const a = await save(runtime, { name: '前端甲', upstream: first.upstream, models: ['org/甲', 'shared'], apiKey: 'fixture-a' });
  const bBase = second.upstream.replace('/chat/completions', '');
  const b = await save(runtime, { name: '前端乙', upstream: bBase, models: ['shared'], apiKey: 'fixture-b' });
  assert(!JSON.stringify(a).includes('fixture-a'));
  assert(!(await readFile(join(root, 'providers.json'), 'utf8')).includes('fixture-a'));
  const aUrl = await responsesUrl(a);
  const bUrl = await responsesUrl(b);

  const [aReply, bReply] = await Promise.all([request(aUrl, 'shared'), request(bUrl, 'shared')]);
  assert.match(await aReply.text(), /甲 shared/u);
  assert.match(await bReply.text(), /乙 shared/u);
  assert.equal((await request(aUrl, 'not-listed')).status, 400);
  assert.equal((await request(aUrl, 'shared', { origin: 'https://example.test' })).status, 403);

  const held = first.hold('org/甲');
  const initial = request(aUrl, 'org/甲');
  await held.seen;
  await save(runtime, { id: a.id, name: '地址改变', upstream: second.upstream, models: ['shared'] });
  assert.match(await (await request(aUrl, 'shared')).text(), /乙 shared/u);
  assert.equal(second.requests.at(-1).key, undefined);
  await runtime.command('remove', { id: a.id });
  assert.equal((await request(aUrl, 'shared')).status, 404);
  held.release();
  assert.match(await (await initial).text(), /甲 org\/甲/u);
  assert.equal(first.requests.at(-1).key, 'Bearer fixture-a');

  runtime.close();
  runtime = await createModelConfigRuntime(root, safeStorage);
  assert.deepEqual(await runtime.command('list'), [{ id: b.id, name: '前端乙', protocol: 'chat-completions',
    upstream: bBase, models: ['shared'], defaultModel: 'shared', hasKey: true }]);
  assert.match(await (await request(await responsesUrl(b), 'shared')).text(), /乙 shared/u);
  assert.equal(second.requests.at(-1).key, 'Bearer fixture-b');
});

test('旧版配置完整恢复，原生与 Chat 同时使用且可在同一实例切换', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 't3-model-config-'));
  const chat = await startUpstream(t, 'Chat');
  const native = await startResponsesUpstream(t);
  const oldId = 'chat-00000000000000000000000000000000';
  const oldHome = join(root, 'codex-homes', oldId);
  await mkdir(oldHome, { recursive: true });
  await writeFile(join(oldHome, 'history.jsonl'), 'fixture history');
  await writeFile(join(root, 'providers.json'), JSON.stringify([{
    id: oldId, name: '旧版', upstream: chat.upstream, models: ['shared'],
    credential: safeStorage.encryptString('fixture-legacy').toString('base64'),
  }]));
  let runtime = await createModelConfigRuntime(root, safeStorage);
  t.after(async () => { runtime?.close(); await rm(root, { recursive: true, force: true }); });

  const [old] = await runtime.command('list');
  assert.equal(old.protocol, 'chat-completions');
  assert.equal(old.hasKey, true);
  const chatDraft = await save(runtime, { ...old, apiKey: '' });
  const nativeDraft = await save(runtime, {
    name: '原生', protocol: 'responses', upstream: native.upstream.replace('/responses', '/'), models: ['shared'], apiKey: '',
  });
  assert.equal(chatDraft.id, oldId);
  assert.equal(chatDraft.instance.config.homePath, oldHome);
  assert.equal(await readFile(join(oldHome, 'history.jsonl'), 'utf8'), 'fixture history');
  for (const draft of [chatDraft, nativeDraft]) {
    assert.equal(draft.instance.driver, 'codex');
    assert.match(await readFile(join(draft.instance.config.homePath, 'config.toml'), 'utf8'), /^wire_api = "responses"$/mu);
  }

  const chatUrl = await responsesUrl(chatDraft);
  const nativeUrl = await responsesUrl(nativeDraft);
  const [chatResult, nativeResult] = await Promise.all([request(chatUrl, 'shared'), request(nativeUrl, 'shared')]);
  assert.match(await chatResult.text(), /Chat shared/u);
  assert.deepEqual(Buffer.from(await nativeResult.arrayBuffer()), native.frame);
  assert.equal(chat.requests.at(-1).key, 'Bearer fixture-legacy');
  assert.equal(native.requests.at(-1).key, undefined);

  const held = chat.hold('shared');
  const stream = request(chatUrl, 'shared');
  await held.seen;
  t.after(held.release);
  const switched = await save(runtime, { ...old, protocol: 'responses', upstream: native.upstream, apiKey: '' });
  assert.equal(switched.id, oldId);
  assert.equal(await responsesUrl(switched), chatUrl);
  assert.deepEqual(Buffer.from(await (await request(chatUrl, 'shared')).arrayBuffer()), native.frame);
  assert.equal(native.requests.at(-1).key, undefined);
  held.release();
  assert.match(await (await stream).text(), /Chat shared/u);

  runtime.close();
  runtime = await createModelConfigRuntime(root, safeStorage);
  const profiles = await runtime.command('list');
  assert.deepEqual(profiles.map(({ protocol, hasKey }) => ({ protocol, hasKey })), [
    { protocol: 'responses', hasKey: false }, { protocol: 'responses', hasKey: false },
  ]);
  assert.deepEqual(Buffer.from(await (await request(await responsesUrl(switched), 'shared')).arrayBuffer()), native.frame);
});

test('两个协议都支持新增、保留和显式清除可选密钥', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 't3-model-config-'));
  const chat = await startUpstream(t, 'Chat');
  const native = await startResponsesUpstream(t);
  const runtime = await createModelConfigRuntime(root, safeStorage);
  t.after(async () => { runtime.close(); await rm(root, { recursive: true, force: true }); });

  for (const [protocol, server] of [['chat-completions', chat], ['responses', native]]) {
    const profile = { name: protocol, protocol, upstream: server.upstream, models: ['shared'], apiKey: '' };
    const draft = await save(runtime, profile);
    const url = await responsesUrl(draft);
    const check = async (expectedKey) => {
      const result = await request(url, 'shared', { authorization: 'Bearer downstream-only' });
      assert.equal(result.status, 200);
      await result.arrayBuffer();
      assert.equal(server.requests.at(-1).key, expectedKey);
      const stored = (await runtime.command('list')).find(({ id }) => id === draft.id);
      assert.equal(stored.hasKey, expectedKey !== undefined);
    };
    await check(undefined);
    const update = { ...profile, id: draft.id };
    await save(runtime, { ...update, apiKey: 'fixture-new' });
    await check('Bearer fixture-new');
    await save(runtime, update);
    await check('Bearer fixture-new');
    await save(runtime, { ...update, clearKey: true });
    await check(undefined);
  }
});

test('原生 Responses 保留请求和 SSE，沿用校验、上游错误及取消', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 't3-model-config-'));
  const native = await startResponsesUpstream(t);
  const runtime = await createModelConfigRuntime(root, safeStorage);
  t.after(async () => { runtime.close(); await rm(root, { recursive: true, force: true }); });
  const profile = { name: '原生', protocol: 'responses', upstream: native.upstream, models: ['shared'], apiKey: 'fixture-new' };
  await assert.rejects(runtime.command('save', { ...profile, protocol: 'wrong' }), { code: 'invalidProtocol' });
  await assert.rejects(runtime.command('save', { ...profile, upstream: native.upstream.replace('/responses', '/chat/completions') }), { code: 'invalidResponsesEndpoint' });
  const draft = await save(runtime, profile);
  const url = await responsesUrl(draft);
  const post = (body, headers = {}, signal = AbortSignal.timeout(5000)) => fetch(url, {
    method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify(body), signal,
  });
  const requestBody = {
    model: 'shared',
    stream: true,
    input: [{ type: 'function_call_output', call_id: 'tool_call', output: '结果' }],
    tools: [{ name: 'fixture_tool', type: 'function', parameters: { type: 'object' } }],
    reasoning: { effort: 'medium' },
    previous_response_id: 'resp_fixture',
    metadata: { key: 'value' },
  };
  assert.equal((await post({ ...requestBody, model: 'unlisted' })).status, 400);
  assert.equal((await post({ ...requestBody, stream: false })).status, 400);
  assert.equal((await post(requestBody, { origin: 'https://example.test' })).status, 403);
  assert.equal((await post(requestBody, { 'sec-fetch-site': 'same-origin' })).status, 403);
  assert.equal(native.requests.length, 0);
  const result = await post({ ...requestBody, prompt_cache_key: 'session-derived-key' }, { authorization: 'Bearer downstream-only' });
  assert.equal(result.status, 200);
  assert.deepEqual(Buffer.from(await result.arrayBuffer()), native.frame);
  assert.deepEqual(native.requests.at(-1), { path: '/v1/responses', body: requestBody, key: 'Bearer fixture-new' });

  const limited = await post({ model: 'shared', input: 'reject' });
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('x-request-id'), 'req-fixture-429');
  assert.deepEqual((await limited.json()).error, { code: 'rate_limit', message: '[redacted] rejected', type: 'invalid_request_error' });
  assert.equal(native.requests.at(-1).body.stream, true);

  const controller = new AbortController();
  const streaming = await post({ model: 'shared', input: 'cancel', stream: true }, {}, controller.signal);
  assert.equal(streaming.status, 200);
  controller.abort();
  await Promise.race([
    native.cancelled,
    once(AbortSignal.timeout(5000), 'abort').then(() => assert.fail('停止后上游连接仍未关闭')),
  ]);
});

test('T3 保存失败时回退供应商资料与原模型路由', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 't3-model-config-'));
  const upstream = await startUpstream(t, '甲');
  const runtime = await createModelConfigRuntime(root, safeStorage);
  t.after(async () => { runtime.close(); await rm(root, { recursive: true, force: true }); });
  const original = { name: '旧名称', upstream: upstream.upstream, models: ['old-model'] };
  await save(runtime, original, false);
  assert.deepEqual(await runtime.command('list'), []);
  const draft = await save(runtime, original);
  await save(runtime, { ...original, id: draft.id, name: '新名称', models: ['new-model'] }, false);
  const [profile] = await runtime.command('list');
  assert.equal(profile.name, original.name);
  const url = await responsesUrl(draft);
  assert.match(await (await request(url, 'old-model')).text(), /甲 old-model/u);
  assert.equal((await request(url, 'new-model')).status, 400);
});
