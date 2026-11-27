import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { createResponsesHandler } from '../t3-code-win7-proxy/proxy.mjs';

const providerIdPattern = /^chat-[a-f0-9]{32}$/;
const channel = 't3-win7:model-config';
const endpointPaths = new Map([
  ['chat-completions', '/chat/completions'],
  ['responses', '/responses'],
]);

class ModelConfigError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

function validText(value, length) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= length && !/[\x00-\x1f\x7f]/u.test(value);
}

function normalizeProvider(input) {
  if (!validText(input.name, 100)) throw new ModelConfigError('invalidName');
  const target = input.target ?? 'codex';
  if (target !== 'codex' && target !== 'dsh') throw new ModelConfigError('invalidTarget');
  // 旧版只支持 Chat，保留已有 ID、密钥和 Codex 家目录。
  const protocol = input.protocol === undefined ? 'chat-completions' : input.protocol;
  const endpoint = endpointPaths.get(protocol);
  if (!endpoint) throw new ModelConfigError('invalidProtocol');
  const invalidEndpoint = protocol === 'responses' ? 'invalidResponsesEndpoint' : 'invalidChatEndpoint';
  if (!validText(input.upstream, 2048)) throw new ModelConfigError(invalidEndpoint);
  let upstream;
  try {
    upstream = new URL(input.upstream);
  } catch {
    throw new ModelConfigError(invalidEndpoint);
  }
  const loopback = upstream.hostname === '127.0.0.1' || upstream.hostname === '[::1]';
  if ((upstream.protocol !== 'https:' && !(upstream.protocol === 'http:' && loopback)) ||
      upstream.username || upstream.password || upstream.search || upstream.hash ||
      !upstream.pathname.endsWith(endpoint)) {
    throw new ModelConfigError(invalidEndpoint);
  }
  if (!Array.isArray(input.models) || input.models.length < 1 || input.models.length > 100 ||
      input.models.some((model) => !validText(model, 256))) {
    throw new ModelConfigError('invalidModels');
  }
  const models = [...new Set(input.models.map((model) => model.trim()))];
  return { name: input.name.trim(), protocol, upstream: upstream.href, models,
    ...(target === 'dsh' ? { target } : {}) };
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

function publicProfile({ id, name, protocol, upstream, models, credential, target }) {
  return { id, name, protocol, upstream, models, hasKey: Boolean(credential),
    ...(target ? { target } : {}) };
}

function codexCatalog(models) {
  return {
    models: models.map((slug, priority) => ({
      slug,
      display_name: slug,
      base_instructions: 'You are a coding assistant. Use the available tools to work in the current project and report the result clearly.',
      supported_reasoning_levels: [],
      shell_type: 'shell_command',
      visibility: 'list',
      supported_in_api: true,
      priority,
      support_verbosity: false,
      truncation_policy: { mode: 'tokens', limit: 10000 },
      input_modalities: ['text'],
      experimental_supported_tools: [],
    })),
  };
}

export async function createModelConfigRuntime(root, safeStorage, findHarness = installedHarness) {
  await mkdir(root, { recursive: true });
  const store = join(root, 'providers.json');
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
  server.listen(0, '127.0.0.1');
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

  function routeConfig(profile) {
    const { upstream, protocol, models, credential } = profile;
    const url = new URL(upstream);
    if (url.hostname === '127.0.0.1' && Number(url.port || 80) === port) {
      throw new ModelConfigError('proxyLoop');
    }
    return {
      upstream: url,
      protocol,
      models,
      apiKey: credential ? safeStorage.decryptString(Buffer.from(credential, 'base64')) : undefined,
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
          models: profile.models.map((id) => ({ id })),
        } } } },
        { id: 'acp', config: { provider, model: profile.models[0] } },
      ];
      // JSON 数组也是 YAML，可避免模型 ID、路径或 Unicode 的手写转义。
      await writeAtomically(patchFor(profile.id), JSON.stringify(patch));
      return;
    }
    const home = homeFor(profile.id);
    const catalog = join(home, 'models.json');
    await mkdir(home, { recursive: true });
    await writeAtomically(catalog, JSON.stringify(codexCatalog(profile.models)));
    // 此目录属于独立实例，原版 Codex 的配置、登录和历史目录继续沿用。
    const config = [
      `model = ${JSON.stringify(profile.models[0])}`,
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
    await writeAtomically(join(home, 'config.toml'), config.join('\n'));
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

  return {
    close() { server.closeAllConnections(); server.close(); },
    command(action, payload) {
      return serialize(async () => {
        switch (action) {
          case 'list':
            return [...providers.values()].map(publicProfile);
          case 'save': {
            const { id: oldId, apiKey, clearKey } = payload;
            const old = oldId && providers.get(oldId);
            if (oldId && !old) throw new ModelConfigError('providerMissing');
            const next = normalizeProvider(payload);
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
                config: { setupMode: 'existing', homePath: homeFor(id), customModels: saved.models },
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
  const roots = [
    process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Programs'),
    process.env.ProgramFiles,
    process.env['ProgramFiles(x86)'],
  ];
  for (const root of new Set(roots)) {
    if (!root) continue;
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
  const runtime = await createModelConfigRuntime(join(process.env.T3CODE_HOME, 'model-config'), electron.safeStorage);
  electron.ipcMain.handle(channel, (event, action, payload) => {
    const frame = event.senderFrame;
    const page = frame && new URL(frame.url);
    const route = page?.pathname === '/' ? page.hash.slice(1).split('?')[0] : page?.pathname;
    if (!frame || frame !== event.sender.mainFrame || page.protocol !== 't3code:' ||
        page.host !== 'app' || route !== '/settings/providers') {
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
