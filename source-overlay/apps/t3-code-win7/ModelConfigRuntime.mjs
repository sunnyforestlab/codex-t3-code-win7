import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { createServer, get as httpGet } from 'node:http';
import { get as httpsGet } from 'node:https';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { createInterface } from 'node:readline';
import { createResponsesHandler } from '../t3-code-win7-proxy/proxy.mjs';

const providerIdPattern = /^chat-[a-f0-9]{32}$/;
const channel = 't3-win7:model-config';
const endpointPaths = new Map([
  ['chat-completions', '/chat/completions'],
  ['responses', '/responses'],
]);
const maxModelResponseBytes = 2 * 1024 * 1024;
const maxDiscoveredModels = 1000;
const reasoningEfforts = ['none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max', 'ultra'];
const avatarIds = ['openai', 'anthropic', 'google', 'openrouter', 'ollama', 'generic'];
const officialId = 'codex';
const officialApiBase = 'https://api.openai.com/v1';
const officialAccountBase = 'https://chatgpt.com/backend-api/';
const officialAccountArgs = [
  '-c', 'model_provider="openai"',
  '-c', 'forced_login_method="chatgpt"',
  '-c', `chatgpt_base_url=${JSON.stringify(officialAccountBase)}`,
];
const officialEnvironmentNames = ['OPENAI_API_KEY', 'CODEX_API_KEY', 'OPENAI_BASE_URL', 'ACCESS_TOKEN',
  'T3CODE_CODEX_LAUNCH_ARGS', 'CODEX_LOGIN_ISSUER', 'CODEX_APP_SERVER_LOGIN_ISSUER', 'T3_WIN7_OFFICIAL_CONNECTION_REVISION',
  'T3_WIN7_OFFICIAL_CONNECTION_MODE'];

// Inverse of the T3 tokenizeCliArgs double-quoted argument rules.
export function quoteCodexLaunchArg(arg) {
  return `"${arg.replace(/[\\"]/gu, '\\$&')}"`;
}

function openOfficialCodex(home) {
  const environment = { ...process.env, CODEX_HOME: home };
  for (const name of officialEnvironmentNames) delete environment[name];
  const child = spawn(join(process.resourcesPath, 'runtime', 'bin', 'codex.exe'),
    ['app-server', ...officialAccountArgs], {
      cwd: home, env: environment, windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'],
    });
  const lines = createInterface({ input: child.stdout });
  const pending = new Map();
  let id = 0;
  let stopped = false;
  const loginNotifications = new Map();
  function fail() {
    stopped = true;
    for (const complete of pending.values()) complete(false);
  }
  child.on('error', fail);
  child.on('exit', fail);
  child.stdin.on('error', fail);
  lines.on('line', (line) => {
    let message;
    try { message = JSON.parse(line); } catch { return; }
    if (message.method === 'account/login/completed' && typeof message.params?.loginId === 'string') {
      loginNotifications.set(message.params.loginId, message.params);
    }
    pending.get(message.id)?.(!message.error, message.error ?? message.result);
  });
  const request = (method, params) => new Promise((resolve, reject) => {
    if (stopped) return reject(new ModelConfigError('officialConnectionFailed'));
    const requestId = ++id;
    const timer = setTimeout(() => pending.get(requestId)?.(false), 15000);
    pending.set(requestId, (ok, result) => {
      clearTimeout(timer);
      pending.delete(requestId);
      if (ok) resolve(result);
      else reject(new ModelConfigError(method === 'account/read' && officialAuthRejected(result)
        ? 'officialSessionExpired' : 'officialConnectionFailed'));
    });
    child.stdin.write(JSON.stringify({ id: requestId, method, params }) + '\n');
  });
  return {
    request,
    completed: (loginId) => loginNotifications.get(loginId),
    stopped: () => stopped,
    initialize: async () => {
      await request('initialize', { clientInfo: { name: 'codex-t3-win7', version: '1' } });
      child.stdin.write('{"method":"initialized"}\n');
    },
    close() { fail(); lines.close(); child.kill(); },
  };
}

function officialAuthRejected(error) {
  return error?.data?.action === 'relogin'
    || /\bworkspace routing discovery unauthorized \(401\)|\brefresh token (?:has expired|was already used|was revoked)\b/iu.test(error?.message ?? '');
}

async function officialCodexModels(client) {
  const models = new Set();
  let cursor;
  const seenCursors = new Set();
  do {
    const result = await client.request('model/list', { cursor, includeHidden: false, limit: 100 });
    for (const entry of result?.data ?? []) {
      const model = entry.model ?? entry.id;
      if (validText(model, 256)) models.add(model);
    }
    cursor = result?.nextCursor;
    if (seenCursors.has(cursor)) break;
    seenCursors.add(cursor);
  } while (cursor && models.size < maxDiscoveredModels);
  return [...models].slice(0, maxDiscoveredModels);
}

class ModelConfigError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

function validText(value, length) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= length && !/[\x00-\x1f\x7f]/u.test(value);
}

function optionalText(value, length, error) {
  if (value === undefined || value === '') return '';
  if (!validText(value, length)) throw new ModelConfigError(error);
  return value.trim();
}

function normalizeWebsite(value) {
  const website = optionalText(value, 2048, 'invalidWebsite');
  if (!website) return '';
  try {
    const url = new URL(website);
    if ((url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password) {
      return url.href;
    }
  } catch {
    // Invalid addresses are reported with the same form error as unsupported schemes.
  }
  throw new ModelConfigError('invalidWebsite');
}

function parseUpstream(address, protocol) {
  const endpoint = endpointPaths.get(protocol);
  if (!endpoint) throw new ModelConfigError('invalidProtocol');
  const invalidEndpoint = protocol === 'responses' ? 'invalidResponsesEndpoint' : 'invalidChatEndpoint';
  if (!validText(address, 2048)) throw new ModelConfigError(invalidEndpoint);
  let upstream;
  try {
    upstream = new URL(address);
  } catch {
    throw new ModelConfigError(invalidEndpoint);
  }
  const loopback = upstream.hostname === '127.0.0.1' || upstream.hostname === '[::1]';
  if ((upstream.protocol !== 'https:' && !(upstream.protocol === 'http:' && loopback)) ||
      upstream.username || upstream.password || upstream.search || upstream.hash) {
    throw new ModelConfigError(invalidEndpoint);
  }
  const path = upstream.pathname.replace(/\/$/u, '');
  if (path.endsWith('/v1')) {
    upstream.pathname = path + endpoint;
  } else if (!upstream.pathname.endsWith(endpoint)) {
    throw new ModelConfigError(invalidEndpoint);
  }
  return upstream;
}

function displayUpstream(address, protocol) {
  const upstream = new URL(address);
  const endpoint = endpointPaths.get(protocol);
  if (upstream.pathname.endsWith('/v1' + endpoint)) {
    upstream.pathname = upstream.pathname.slice(0, -endpoint.length);
  }
  return upstream.href;
}

function normalizeModelReasoning(value, models) {
  if (value === undefined) return undefined;
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new ModelConfigError('invalidModelReasoning');
  }
  const entries = [];
  for (const slug of models) {
    if (!Object.hasOwn(value, slug)) continue;
    const row = value[slug];
    if (!row || !Array.isArray(row.efforts) || row.efforts.some((effort) => !reasoningEfforts.includes(effort))) {
      throw new ModelConfigError('invalidModelReasoning');
    }
    const efforts = reasoningEfforts.filter((effort) => row.efforts.includes(effort));
    const defaultEffort = row.defaultEffort ?? null;
    if (defaultEffort !== null && !efforts.includes(defaultEffort)) {
      throw new ModelConfigError('invalidModelReasoning');
    }
    if (efforts.length) entries.push([slug, { efforts, defaultEffort }]);
  }
  return entries.length ? Object.fromEntries(entries) : undefined;
}

function normalizeProvider(input) {
  if (!validText(input.name, 100)) throw new ModelConfigError('invalidName');
  const target = input.target ?? 'codex';
  if (target !== 'codex' && target !== 'dsh') throw new ModelConfigError('invalidTarget');
  // 旧版只支持 Chat，保留已有 ID、密钥和 Codex 家目录。
  const protocol = input.protocol === undefined ? 'chat-completions' : input.protocol;
  const upstream = parseUpstream(input.upstream, protocol);
  if (!Array.isArray(input.models) || input.models.length < 1 || input.models.length > 100 ||
      input.models.some((model) => !validText(model, 256))) {
    throw new ModelConfigError('invalidModels');
  }
  const models = [...new Set(input.models.map((model) => model.trim()))];
  const defaultModel = input.defaultModel ?? models[0];
  if (!models.includes(defaultModel)) throw new ModelConfigError('invalidDefaultModel');
  const note = optionalText(input.note, 240, 'invalidNote');
  const website = normalizeWebsite(input.website);
  const avatarId = optionalText(input.avatarId, 24, 'invalidAvatar');
  if (avatarId && !avatarIds.includes(avatarId)) throw new ModelConfigError('invalidAvatar');
  const modelReasoning = target === 'codex' ? normalizeModelReasoning(input.modelReasoning, models) : undefined;
  return { name: input.name.trim(), protocol, upstream: upstream.href, models, defaultModel,
    ...(note ? { note } : {}), ...(website ? { website } : {}),
    ...(avatarId ? { avatarId } : {}), ...(modelReasoning ? { modelReasoning } : {}),
    ...(target === 'dsh' ? { target } : {}) };
}

async function requestModels(url, apiKey, signal) {
  const get = url.protocol === 'https:' ? httpsGet : httpGet;
  const started = performance.now();
  const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(8000)]);
  try {
    const response = await new Promise((resolve, reject) => {
      get(url, {
        signal: requestSignal,
        agent: false,
        headers: { accept: 'application/json', ...(apiKey ? { authorization: `Bearer ${apiKey}` } : {}) },
      }, resolve).once('error', reject);
    });
    const elapsedMs = Math.max(1, Math.round(performance.now() - started));
    // Node's HTTP client returns redirects as responses and never forwards the key to Location.
    if (response.statusCode !== 200) {
      response.destroy();
      if (response.statusCode === 401 || response.statusCode === 403) throw new ModelConfigError('modelListAuthFailed');
      if (response.statusCode === 404 || response.statusCode === 405) throw new ModelConfigError('modelListUnavailable');
      throw new ModelConfigError('modelListFailed');
    }
    let size = 0;
    const chunks = [];
    for await (const chunk of response) {
      size += chunk.length;
      if (size > maxModelResponseBytes) throw new ModelConfigError('modelListInvalid');
      chunks.push(chunk);
    }
    let data;
    try {
      ({ data } = JSON.parse(Buffer.concat(chunks).toString('utf8')));
    } catch {
      throw new ModelConfigError('modelListInvalid');
    }
    if (!Array.isArray(data)) throw new ModelConfigError('modelListInvalid');
    const unique = new Set();
    for (const row of data) {
      if (!validText(row?.id, 256) || (apiKey && row.id.includes(apiKey))) continue;
      unique.add(row.id.trim());
      if (unique.size > maxDiscoveredModels) break;
    }
    return { elapsedMs, models: [...unique].slice(0, maxDiscoveredModels), truncated: unique.size > maxDiscoveredModels };
  } catch (error) {
    if (error instanceof ModelConfigError) throw error;
    throw new ModelConfigError(requestSignal.aborted ? 'modelListTimedOut' : 'modelListFailed');
  }
}

async function writeAtomically(path, value) {
  const temporary = `${path}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, value, { flag: 'wx', mode: 0o600 });
    await rename(temporary, path);
  } finally {
    await unlink(temporary).catch(() => {});
  }
}

function publicProfile({ id, name, protocol, upstream, models, defaultModel, credential, target, note, website, avatarId, modelReasoning }) {
  return { id, name, protocol, upstream: displayUpstream(upstream, protocol), models, defaultModel, hasKey: Boolean(credential),
    ...(note ? { note } : {}), ...(website ? { website } : {}),
    ...(avatarId ? { avatarId } : {}), ...(modelReasoning ? { modelReasoning } : {}),
    ...(target ? { target } : {}) };
}

function codexCatalog(profile) {
  const { modelReasoning } = profile;
  return {
    models: modelsInDefaultOrder(profile).map((slug, priority) => {
      const reasoning = modelReasoning && Object.hasOwn(modelReasoning, slug) ? modelReasoning[slug] : undefined;
      return {
        slug,
        display_name: slug,
        base_instructions: 'You are a coding assistant. Use the available tools to work in the current project and report the result clearly.',
        ...(reasoning ? {
          default_reasoning_level: reasoning.defaultEffort ?? null,
          t3_win7_default_reasoning_effort: reasoning.defaultEffort,
        } : {}),
        supported_reasoning_levels: (reasoning?.efforts ?? []).map((effort) => ({ effort, description: effort })),
        shell_type: 'shell_command',
        visibility: 'list',
        supported_in_api: true,
        priority,
        support_verbosity: false,
        truncation_policy: { mode: 'tokens', limit: 10000 },
        input_modalities: ['text'],
        experimental_supported_tools: [],
      };
    }),
  };
}

function modelsInDefaultOrder({ defaultModel, models }) {
  return [defaultModel, ...models.filter((model) => model !== defaultModel)];
}

export async function createModelConfigRuntime(root, safeStorage, findHarness = installedHarness, officialRuntime = {}) {
  await mkdir(root, { recursive: true });
  const store = join(root, 'providers.json');
  const officialStore = join(root, 'official.json');
  let official = JSON.parse(await readFile(officialStore, 'utf8').catch((error) => {
    if (error.code === 'ENOENT') return '{"mode":"account","models":[]}';
    throw error;
  }));
  const accountHome = officialRuntime.accountHome ?? process.env.CODEX_HOME;
  const builtinCatalog = officialRuntime.catalog ?? new URL('../../codex-rs/models-manager/models.json', import.meta.url);
  const openCodex = officialRuntime.openCodex ?? openOfficialCodex;
  const requestOfficialModels = officialRuntime.requestModels ?? requestModels;
  const apiBase = officialRuntime.apiBase ?? officialApiBase;
  let accountStatus = 'unknown';
  let login;
  let loginOutcome;
  const homeRoot = join(root, 'codex-homes');
  const persisted = await readFile(store, 'utf8').catch((error) => {
    if (error.code === 'ENOENT') return '[]';
    throw error;
  });
  const providers = new Map();
  for (const input of JSON.parse(persisted)) {
    if (!providerIdPattern.test(input.id)) throw new ModelConfigError('startupFailed');
    providers.set(input.id, {
      ...normalizeProvider(input),
      id: input.id,
      credential: input.credential,
    });
  }

  const routes = new Map();
  const routeTokens = new Map();
  const handler = createResponsesHandler((path) => routes.get(path));
  const server = createServer((req, res) => {
    // 代理供本机 agent 进程使用，拒绝浏览器请求。
    if (req.headers.origin || req.headers['sec-fetch-site']) {
      res.writeHead(403).end();
      return;
    }
    void handler(req, res);
  });
  server.listen(official.port ?? 0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();

  const routeFor = (id) => {
    const token = routeTokens.get(id) ?? randomBytes(24).toString('hex');
    routeTokens.set(id, token);
    return `/${token}/v1`;
  };
  const homeFor = (id) => join(homeRoot, id);
  const harnessHomeFor = (id) => join(root, 'dsh-homes', id);
  const patchFor = (id) => join(harnessHomeFor(id), 't3-provider.patch.yml');
  const routeBase = (id) => `http://127.0.0.1:${port}${routeFor(id)}`;

  function rejectProxyLoop(url) {
    if (url.hostname === '127.0.0.1' && Number(url.port || 80) === port) {
      throw new ModelConfigError('proxyLoop');
    }
  }

  const decrypt = (credential) => credential
    ? safeStorage.decryptString(Buffer.from(credential, 'base64'))
    : undefined;

  const officialRoute = () => `${routeFor(officialId)}/responses`;
  const officialCatalog = join(root, 'official-api-models.json');
  if (/^[a-f0-9]{48}$/u.test(official.routeToken ?? '')) routeTokens.set(officialId, official.routeToken);

  function officialProfile() {
    return {
      mode: official.mode,
      endpoint: officialApiBase,
      models: official.models,
      hasKey: Boolean(official.credential),
      accountStatus,
      loginPending: Boolean(login),
      ...(loginOutcome ? { loginOutcome } : {}),
      configured: Boolean(official.managedLaunchArgs),
    };
  }

  async function apiCatalog() {
    const { models } = JSON.parse(await readFile(builtinCatalog, 'utf8'));
    return models.filter((model) => model.visibility === 'list' && model.supported_in_api === true);
  }

  async function syncOfficialRoute(profile) {
    if (profile.mode === 'api' && profile.credential) {
      const models = (await apiCatalog()).filter((model) => profile.models.includes(model.slug));
      await writeAtomically(officialCatalog, JSON.stringify({ models }));
      routes.set(officialRoute(), {
        upstream: new URL(apiBase + '/responses'),
        protocol: 'responses',
        models: profile.models,
        apiKey: decrypt(profile.credential),
      });
    } else {
      routes.delete(officialRoute());
    }
  }

  async function writeOfficial(profile) {
    await syncOfficialRoute(profile);
    try {
      await writeAtomically(officialStore, JSON.stringify(profile));
    } catch (error) {
      await syncOfficialRoute(official);
      throw error;
    }
    official = profile;
  }

  function officialInstance(profile, current) {
    const args = profile.mode === 'api' ? [
      '-c', 'model_provider="t3win7_official_api"',
      '-c', `model_catalog_json=${JSON.stringify(officialCatalog)}`,
      '-c', `model_providers.t3win7_official_api.name="OpenAI API"`,
      '-c', `model_providers.t3win7_official_api.base_url=${JSON.stringify(routeBase(officialId))}`,
      '-c', 'model_providers.t3win7_official_api.wire_api="responses"',
      '-c', 'model_providers.t3win7_official_api.requires_openai_auth=false',
      '-c', 'model_providers.t3win7_official_api.supports_websockets=false',
    ] : officialAccountArgs;
    const managedLaunchArgs = args.map(quoteCodexLaunchArg).join(' ');
    const existingArgs = current?.config?.launchArgs?.trim() ?? '';
    const previousArgs = official.managedLaunchArgs;
    const userArgs = previousArgs && existingArgs.endsWith(previousArgs)
      ? existingArgs.slice(0, -previousArgs.length).trimEnd()
      : existingArgs;
    profile.managedLaunchArgs = managedLaunchArgs;
    const environment = (current?.environment ?? []).filter((entry) =>
      !officialEnvironmentNames.includes(entry.name.toUpperCase()));
    return {
      ...current,
      driver: 'codex',
      displayName: current?.displayName || 'Codex',
      enabled: true,
      config: {
        ...current?.config,
        setupMode: current?.config?.setupMode ?? 'existing',
        homePath: current?.config?.homePath || accountHome,
        launchArgs: [userArgs, managedLaunchArgs].filter(Boolean).join(' '),
        customModels: profile.models,
      },
      environment: [...environment, ...officialEnvironmentNames.map((name) => ({
        name,
        value: name === 'T3_WIN7_OFFICIAL_CONNECTION_REVISION' ? profile.revision :
          name === 'T3_WIN7_OFFICIAL_CONNECTION_MODE' ? profile.mode : '',
        sensitive: false,
      }))],
    };
  }

  function officialHome(current) {
    const configured = current?.config?.shadowHomePath?.trim() || current?.config?.homePath?.trim();
    if (!configured) return accountHome;
    const expanded = configured === '~' ? homedir() : /^~[/\\]/u.test(configured)
      ? join(homedir(), configured.slice(2)) : configured;
    if (!isAbsolute(expanded)) throw new ModelConfigError('officialConnectionFailed');
    return expanded;
  }

  async function cancelOfficialLogin(outcome, notify = true) {
    const current = login;
    if (!current) return;
    login = undefined;
    clearTimeout(current.timer);
    loginOutcome = outcome;
    try {
      if (notify) await current.client.request('account/login/cancel', { loginId: current.id });
    } catch {
      // A child that has already stopped cannot still complete a subsequent login.
    } finally {
      current.client.close();
    }
  }

  async function settleOfficialLogin() {
    const current = login;
    if (!current) return false;
    const completion = current.client.completed(current.id);
    if (!completion) {
      if (!current.client.stopped?.()) return false;
      await cancelOfficialLogin('failed', false);
      return true;
    }

    let status = accountStatus;
    if (completion.success) {
      const read = (client) => client.request('account/read', {});
      try {
        const { account } = await (current.client.stopped?.()
          ? usingOfficialCodex(current.home, read)
          : read(current.client));
        status = account?.type === 'chatgpt' ? 'connected' : 'disconnected';
      } catch (error) {
        status = error.code === 'officialSessionExpired' || officialAuthRejected(error) ? 'expired' : 'unknown';
      }
    }
    accountStatus = status;
    await cancelOfficialLogin(completion.success && status === 'connected' ? 'connected' : 'failed', false);
    return true;
  }

  async function usingOfficialCodex(home, fn) {
    if (!home) throw new ModelConfigError('officialConnectionFailed');
    await mkdir(home, { recursive: true });
    const client = openCodex(home);
    try {
      await client.initialize();
      return await fn(client);
    } finally {
      client.close();
    }
  }

  async function refreshOfficialAccount(home, queryModels) {
    try {
      return await usingOfficialCodex(home, async (client) => {
        const { account } = await client.request('account/read', {});
        accountStatus = account?.type === 'chatgpt' ? 'connected' : 'disconnected';
        if (accountStatus !== 'connected' && loginOutcome === 'connected') loginOutcome = undefined;
        return accountStatus === 'connected' && queryModels ? officialCodexModels(client) : [];
      });
    } catch (error) {
      if (error.code === 'officialSessionExpired' || officialAuthRejected(error)) {
        accountStatus = 'expired';
        loginOutcome = undefined;
        return [];
      }
      accountStatus = 'unknown';
      throw error;
    }
  }

  async function fetchOfficialApiModels(key) {
    const result = await requestOfficialModels(new URL(apiBase + '/models'), key, diagnostics.signal);
    const allowed = new Set(result.models);
    return (await apiCatalog()).map((model) => model.slug).filter((model) => allowed.has(model));
  }

  function routeConfig({ upstream, protocol, models, credential, target, modelReasoning }) {
    const url = new URL(upstream);
    rejectProxyLoop(url);
    return {
      upstream: url,
      protocol,
      models,
      apiKey: decrypt(credential),
      omitPromptCacheKey: target !== 'dsh' && protocol === 'responses',
      configuredCodex: target !== 'dsh',
      modelReasoning,
    };
  }

  async function publishHome(profile) {
    if (profile.target === 'dsh') {
      // DSH 选择复合模型 ID，pi-ai 发送模型本身的 ID。上游密钥只留在代理内。
      const provider = 't3-win7';
      await mkdir(harnessHomeFor(profile.id), { recursive: true });
      const patch = [
        { id: 'llm-pi-ai', config: { providers: { [provider]: {
          api: 'openai-responses',
          apiKeyEnv: 'T3_WIN7_DSH_PROXY_KEY',
          baseURL: routeBase(profile.id),
          models: modelsInDefaultOrder(profile).map((id) => ({ id })),
        } } } },
        { id: 'acp', config: { provider, model: profile.defaultModel } },
      ];
      // JSON 数组也是 YAML，可避免模型 ID、路径或 Unicode 的手写转义。
      await writeAtomically(patchFor(profile.id), JSON.stringify(patch));
      return;
    }
    const home = homeFor(profile.id);
    const catalog = join(home, 'models.json');
    const configPath = join(home, 'config.toml');
    await mkdir(home, { recursive: true });
    await writeAtomically(catalog, JSON.stringify(codexCatalog(profile)));
    // Keep settings that Codex writes back to each provider home.
    const config = [
      `model = ${JSON.stringify(profile.defaultModel)}`,
      'model_provider = "t3_chat_bridge"',
      `model_catalog_json = ${JSON.stringify(catalog)}`,
      '',
      '[model_providers.t3_chat_bridge]',
      'name = "T3 Model Config"',
      `base_url = "${routeBase(profile.id)}"`,
      'wire_api = "responses"',
      'supports_websockets = false',
      'requires_openai_auth = false',
      '',
    ];
    const original = await readFile(configPath, 'utf8').catch((error) => {
      if (error.code === 'ENOENT') return '';
      throw error;
    });
    const managedFields = new Map(config.filter((line) => line.includes(' = '))
      .map((line) => [line.slice(0, line.indexOf(' = ')), line]));
    if (!original) {
      await writeAtomically(configPath, config.join('\n'));
      return;
    }
    // Codex app-server preserves these bare keys when editing other sections.
    const bridgeTable = '[model_providers.t3_chat_bridge]';
    const fieldsByTable = new Map([
      ['', ['model', 'model_provider', 'model_catalog_json']],
      [bridgeTable, ['name', 'base_url', 'wire_api', 'supports_websockets', 'requires_openai_auth']],
    ]);
    const sections = original.split(/(?=^\s*\[+[^\r\n]+\]+[\t ]*(?:#[^\r\n]*)?\r?$)/mu);
    if (sections[0].trimStart().startsWith('[')) sections.unshift('');
    const saveSection = (section, table) => {
      const keys = fieldsByTable.get(table);
      if (!keys) return section;
      fieldsByTable.delete(table);
      const lines = section.replace(/\s*$/u, '').split(/\r?\n/u);
      for (const key of keys) {
        const assignment = new RegExp(`^\\s*${key}\\s*=`);
        const index = lines.findIndex((line) => assignment.test(line));
        if (index < 0) lines.push(managedFields.get(key));
        else lines[index] = managedFields.get(key);
      }
      return `${lines.join('\n').trimStart()}\n\n`;
    };
    const updated = sections.map((section, index) => saveSection(section,
      index === 0 ? '' : section.trimStart().split(/\r?\n/u, 1)[0].split('#', 1)[0].trim()));
    if (fieldsByTable.has(bridgeTable)) updated.push(saveSection(bridgeTable, bridgeTable));
    const next = updated.join('');
    if (next !== original) await writeAtomically(configPath, next);
  }

  async function writeProvider(profile, id) {
    const next = new Map(providers);
    if (profile) next.set(id, profile);
    else next.delete(id);
    const route = `${routeFor(id)}/responses`;
    const transport = profile ? routeConfig(profile) : undefined;
    if (profile) await publishHome(profile);
    await writeAtomically(store, JSON.stringify([...next.values()], null, 2));
    if (profile) {
      providers.set(id, profile);
      routes.set(route, transport);
    } else {
      providers.delete(id);
      routes.delete(route);
      routeTokens.delete(id);
      // 保留 Codex 会话目录，已开始的流继续使用捕获的上游快照。
    }
  }

  try {
    await syncOfficialRoute(official);
    for (const profile of providers.values()) {
      await publishHome(profile);
      routes.set(`${routeFor(profile.id)}/responses`, routeConfig(profile));
    }
  } catch (error) {
    server.close();
    throw error;
  }

  let pending = Promise.resolve();
  const rollbacks = new Map();
  const serialize = (action) => {
    const job = pending.then(action);
    pending = job.catch(() => {});
    return job;
  };
  const diagnostics = new AbortController();
  let checkingModels = false;
  let officialRollback;

  async function draftOfficial(next, current) {
    if (officialRollback) throw new ModelConfigError('officialConnectionFailed');
    const operationId = randomUUID();
    next.revision = operationId;
    const instance = officialInstance(next, current);
    const previous = official;
    await writeOfficial(next);
    officialRollback = { previous, operationId };
    return { id: officialId, instance, operationId };
  }

  async function inspectModels(action, payload) {
    if (checkingModels) throw new ModelConfigError('modelListBusy');
    if (!payload || typeof payload !== 'object') throw new ModelConfigError('operationFailed');
    const { id, protocol, apiKey, clearKey } = payload;
    const old = id && providers.get(id);
    if (id && !old) throw new ModelConfigError('providerMissing');
    if (apiKey !== undefined && apiKey !== '' && !validText(apiKey, 4096)) {
      throw new ModelConfigError('invalidKey');
    }
    const url = parseUpstream(payload.upstream, protocol);
    rejectProxyLoop(url);
    // Only an unchanged, validated upstream can reuse the credential for its sibling endpoint.
    const key = clearKey ? undefined : apiKey?.trim() ||
      (url.href === old?.upstream ? decrypt(old.credential) : undefined);
    url.pathname = url.pathname.slice(0, -endpointPaths.get(protocol).length) + '/models';
    checkingModels = true;
    try {
      const result = await requestModels(url, key, diagnostics.signal);
      return action === 'testEndpoint' ? { elapsedMs: result.elapsedMs } : result;
    } finally {
      checkingModels = false;
    }
  }

  return {
    close() { diagnostics.abort(); void cancelOfficialLogin(undefined, false); server.closeAllConnections(); server.close(); },
    command(action, payload) {
      if (action === 'fetchModels' || action === 'testEndpoint') return inspectModels(action, payload);
      return serialize(async () => {
        switch (action) {
          case 'officialInspect':
          case 'officialStatus': {
            if (!(await settleOfficialLogin()) && !login && action === 'officialInspect') {
              await refreshOfficialAccount(officialHome(payload?.current), false);
            }
            return officialProfile();
          }
          case 'officialStartLogin': {
            await cancelOfficialLogin('cancelled');
            loginOutcome = undefined;
            const home = officialHome(payload?.current);
            if (!home || !officialRuntime.openBrowser) throw new ModelConfigError('officialConnectionFailed');
            await mkdir(home, { recursive: true });
            const client = openCodex(home);
            try {
              await client.initialize();
              const result = await client.request('account/login/start', { type: 'chatgpt' });
              const url = URL.parse(result?.authUrl);
              if (!url || result.type !== 'chatgpt' || typeof result.loginId !== 'string' || !result.loginId ||
                url.origin !== 'https://auth.openai.com' || url.username || url.password) {
                throw new ModelConfigError('officialConnectionFailed');
              }
              await officialRuntime.openBrowser(url.href);
              const current = { client, id: result.loginId, home };
              login = current;
              current.timer = setTimeout(() => {
                void serialize(async () => {
                  if (login === current && !(await settleOfficialLogin())) await cancelOfficialLogin('timedOut');
                });
              }, officialRuntime.loginTimeoutMs ?? 300000);
              return officialProfile();
            } catch (error) {
              client.close();
              throw error;
            }
          }
          case 'officialRevealKey':
            return decrypt(official.credential) ?? '';
          case 'officialCancelLogin':
            if (!(await settleOfficialLogin())) await cancelOfficialLogin('cancelled');
            return officialProfile();
          case 'officialLogout':
            await cancelOfficialLogin('cancelled');
            await usingOfficialCodex(officialHome(payload?.current), (client) => client.request('account/logout'));
            accountStatus = 'disconnected';
            loginOutcome = undefined;
            return officialProfile();
          case 'officialApply': {
            if (officialRollback) throw new ModelConfigError('officialConnectionFailed');
            const { mode, apiKey, current } = payload ?? {};
            if (mode !== 'account' && mode !== 'api') throw new ModelConfigError('officialConnectionFailed');
            await cancelOfficialLogin('cancelled');
            const next = { mode, credential: official.credential, models: [], port: official.port,
              routeToken: official.routeToken };
            if (mode === 'api') {
              if (apiKey && !validText(apiKey, 4096)) throw new ModelConfigError('invalidKey');
              const key = apiKey ? apiKey.trim() : decrypt(next.credential);
              if (!key) throw new ModelConfigError('invalidKey');
              if (apiKey) {
                if (!safeStorage.isEncryptionAvailable()) throw new ModelConfigError('encryptionUnavailable');
                next.credential = safeStorage.encryptString(key).toString('base64');
              }
              next.models = await fetchOfficialApiModels(key);
              routeFor(officialId);
              next.port = port;
              next.routeToken = routeTokens.get(officialId);
              if (next.models.length === 0) throw new ModelConfigError('officialNoModels');
            } else {
              next.models = await refreshOfficialAccount(officialHome(current), true);
              if (accountStatus !== 'connected') throw new ModelConfigError(accountStatus === 'expired'
                ? 'officialSessionExpired' : 'officialSignInRequired');
            }
            return draftOfficial(next, current);
          }
          case 'officialFinish':
            if (officialRollback && payload?.operationId === officialRollback.operationId) {
              if (!payload.success) await writeOfficial(officialRollback.previous);
              else if (official.mode === 'account' && loginOutcome === 'connected') loginOutcome = undefined;
              officialRollback = undefined;
            }
            return officialProfile();
          case 'officialRefresh': {
            if (officialRollback) throw new ModelConfigError('officialConnectionFailed');
            const current = payload?.current;
            let models;
            if (official.mode === 'account') {
              models = await refreshOfficialAccount(officialHome(current), true);
              if (accountStatus !== 'connected') throw new ModelConfigError(accountStatus === 'expired'
                ? 'officialSessionExpired' : 'officialSignInRequired');
            } else {
              const key = decrypt(official.credential);
              if (!key) throw new ModelConfigError('invalidKey');
              models = await fetchOfficialApiModels(key);
              if (models.length === 0) throw new ModelConfigError('officialNoModels');
            }
            return draftOfficial({ ...official, models }, current);
          }
          case 'list':
            return [...providers.values()].map(publicProfile);
          case 'revealKey': {
            if (!payload || typeof payload !== 'object') throw new ModelConfigError('operationFailed');
            const { id, upstream, protocol } = payload;
            const profile = providers.get(id);
            if (!profile) throw new ModelConfigError('providerMissing');
            if (protocol !== profile.protocol || parseUpstream(upstream, protocol).href !== profile.upstream) {
              throw new ModelConfigError('operationFailed');
            }
            return decrypt(profile.credential) ?? '';
          }
          case 'save': {
            const { id: oldId, apiKey, clearKey } = payload;
            const old = oldId && providers.get(oldId);
            if (oldId && !old) throw new ModelConfigError('providerMissing');
            const next = normalizeProvider({
              ...payload,
              avatarId: payload.avatarId === undefined ? old?.avatarId : payload.avatarId,
              modelReasoning: payload.modelReasoning === undefined ? old?.modelReasoning : payload.modelReasoning,
            });
            if (old && old.target !== next.target) throw new ModelConfigError('invalidTarget');
            const harness = next.target === 'dsh' ? await findHarness() : undefined;
            if (next.target === 'dsh' && !harness) throw new ModelConfigError('harnessUnavailable');
            const id = old?.id ?? `chat-${randomUUID().replaceAll('-', '')}`;
            if (apiKey !== undefined && apiKey !== '' && !validText(apiKey, 4096)) {
              throw new ModelConfigError('invalidKey');
            }
            // 留空保留同地址的密钥，勾选清除则优先；变更地址时不转发旧密钥。
            let credential;
            if (!clearKey) {
              if (apiKey) {
                if (!safeStorage.isEncryptionAvailable()) throw new ModelConfigError('encryptionUnavailable');
                credential = safeStorage.encryptString(apiKey.trim()).toString('base64');
              } else if (next.upstream === old?.upstream) {
                credential = old.credential;
              }
            }
            const saved = { ...next, id, credential };
            await writeProvider(saved, id);
            const operationId = randomUUID();
            rollbacks.set(operationId, { old, saved });
            return {
              id,
              operationId,
              instance: harness ? {
                driver: 'acpRegistry',
                displayName: saved.name,
                enabled: true,
                config: {
                  source: 'local',
                  commandPath: harness.executable,
                  commandArgs: [...harness.args, '--patch', patchFor(id)],
                },
                environment: Object.entries({
                  ELECTRON_RUN_AS_NODE: '1',
                  DSH_HOME: harnessHomeFor(id),
                  DSH_TELEMETRY_DISABLED: '1',
                  T3_WIN7_DSH_PROXY_KEY: 't3-local-proxy',
                }).map(([name, value]) => ({ name, value, sensitive: false })),
              } : {
                driver: 'codex',
                displayName: saved.name,
                enabled: true,
                config: { setupMode: 'existing', homePath: homeFor(id), customModels: modelsInDefaultOrder(saved) },
                // T3 watches instance settings. Invalidate its CLI probe even if the model names match.
                ...(saved.modelReasoning ? { environment: [{
                  name: 'T3_WIN7_MODEL_REASONING_REVISION',
                  value: createHash('sha256').update(JSON.stringify(saved.modelReasoning)).digest('hex'),
                  sensitive: false,
                }] } : {}),
              },
            };
          }
          case 'finish': {
            const change = rollbacks.get(payload.operationId);
            if (change && !payload.success && providers.get(change.saved.id) === change.saved) {
              await writeProvider(change.old, change.saved.id);
            }
            rollbacks.delete(payload.operationId);
            return [...providers.values()].map(publicProfile);
          }
          case 'remove':
            if (providers.has(payload.id)) await writeProvider(undefined, payload.id);
            return [...providers.values()].map(publicProfile);
          default:
            throw new ModelConfigError('operationFailed');
        }
      });
    },
  };
}

async function installedHarness() {
  if (process.platform !== 'win32') return undefined;
  const require = createRequire(import.meta.url);
  // Electron 的 fs 把 .asar 视为虚拟目录。验证落盘的安装文件时使用原始文件系统。
  const disk = require(process.versions.electron ? 'original-fs' : 'node:fs').promises;
  const { LOCALAPPDATA, ProgramFiles, ProgramW6432 } = process.env;
  const roots = [LOCALAPPDATA && join(LOCALAPPDATA, 'Programs'), ProgramW6432,
    ProgramFiles, process.env['ProgramFiles(x86)']];
  for (const root of new Set(roots.filter(Boolean))) {
    const app = join(root, 'DeepSeek Harness');
    const executable = join(app, 'DeepSeek Harness.exe');
    const archive = join(app, 'resources', 'app.asar');
    const files = await Promise.all([executable, archive].map((path) => disk.stat(path).catch(() => undefined)));
    if (!files.every((file) => file?.isFile())) continue;
    const entry = join(archive, 'dsh', 'node_modules', '@deepseek-ai', 'dsh-desktop-host', 'lib', 'cli.js');
    return { executable, args: ['--expose-internals', entry, '--profile', 'acp'] };
  }
  return undefined;
}

export async function installModelConfigRuntime(electron) {
  const runtime = await createModelConfigRuntime(join(process.env.T3CODE_HOME, 'model-config'), electron.safeStorage,
    installedHarness, { openBrowser: (url) => electron.shell.openExternal(url),
      catalog: new URL('./codex-models.json', import.meta.url) });
  electron.ipcMain.handle(channel, (event, action, payload) => {
    const frame = event.senderFrame;
    const page = frame && new URL(frame.url);
    const route = page?.pathname === '/' ? page.hash.slice(1).split('?')[0] : page?.pathname;
    if (!frame || frame !== event.sender.mainFrame || page.protocol !== 't3code:' ||
        page.host !== 'app' || route !== '/settings/model-providers') {
      return { ok: false, code: 'desktopOnly' };
    }
    // Electron 的 IPC 异常会丢失自定义属性，返回标识由界面按当前语言显示。
    return runtime.command(action, payload).then(
      (value) => ({ ok: true, value }),
      (error) => ({ ok: false, code: error instanceof ModelConfigError ? error.code : 'operationFailed' }),
    );
  });
  electron.app.once('will-quit', () => runtime.close());
}
