import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { patchAgentModelRows } from './PatchAgentModelRows.mjs';

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

function replaceOnce(text, before, after) {
  if (text.split(before).length !== 2) throw new Error('T3 模型配置补丁与固定产物不匹配。');
  return text.replace(before, () => after);
}

export function patchModelConfigDesktop(scratch) {
  const directory = join(scratch, 'apps', 'desktop', 'dist-electron');
  const preload = join(directory, 'preload.cjs');
  const preloadBytes = readFileSync(preload);
  if (sha256(preloadBytes) !== '56efd80129365ee39d08cbe796384dab6fc983541ad260c656a55d7bc2b0c91b') {
    throw new Error('T3 preload 与锁定版本不符。');
  }
  // Electron 的沙箱 preload 只有受限 require，此处复用已有 contextBridge。
  writeFileSync(preload, preloadBytes.toString('utf8') + '\n' + [
    'electron.contextBridge.exposeInMainWorld("t3Win7ModelConfig", (action, payload) =>',
    '  electron.ipcRenderer.invoke("t3-win7:model-config", action, payload));',
    '',
  ].join('\n'));

  const main = join(directory, 'main.cjs');
  const marker = '\tconst backendStarted = yield* startLocalBackend.pipe(catchCause$2((cause) => fatalStartupCause("bootstrap", cause)));';
  // 单实例锁和 DPAPI 已就绪，先恢复端口及 Codex 家目录，再启动原版 T3 服务端。
  const startBridge = [
    '\tyield* promise(async () => {',
    '\t\ttry {',
    '\t\t\tconst modelConfig = node_path.join(process.resourcesPath, "runtime", "model-config", "ModelConfigRuntime.mjs");',
    '\t\t\tawait (await import(node_url.pathToFileURL(modelConfig).href)).installModelConfigRuntime(electron);',
    '\t\t} catch {',
    '\t\t\telectron.ipcMain.handle("t3-win7:model-config", () => ({ ok: false, code: "startupFailed" }));',
    '\t\t}',
    '\t});',
    marker,
  ].join('\n');
  writeFileSync(main, replaceOnce(readFileSync(main, 'utf8'), marker, startBridge));
}

export function patchModelConfigWeb(scratch) {
  const assets = join(scratch, 'apps', 'server', 'dist', 'client', 'assets');
  const providerChunk = '_chat.settings.providers-CMJUN38O.js';
  const path = join(assets, providerChunk);
  const bytes = readFileSync(path);
  if (sha256(bytes) !== '12cef002b513848965aa5bf3773dcb4b2e4f9154773eaab22c6c0a6fc405713e') {
    throw new Error('T3 Providers 路由与锁定版本不符。');
  }
  let source = bytes.toString('utf8');
  // Keep the scope selector available when no device is connected to the current scope.
  source = replaceOnce(source,
    'n=(0,$.jsx)(`p`,{className:`p-8 text-sm text-muted-foreground`,children:t}),e[0]=t,e[1]=n',
    'n=(0,$.jsx)(Et,{children:(0,$.jsx)(`p`,{className:`text-sm text-muted-foreground`,children:t})}),e[0]=t,e[1]=n');
  source = replaceOnce(source, 'export{Gn as component};',
    'export{Gn as component,T3Win7ModelProvidersPage as modelProvidersComponent};');
  const panel = readFileSync(new URL('./ModelConfigPanel.js', import.meta.url), 'utf8');
  const panelIcons = 'import { t as T3Win7Eye } from "./eye-BCsasFEn.js";\n' +
    'import { t as T3Win7EyeOff } from "./eye-off-DP3TnKkz.js";\n' +
    'import { v as T3Win7OpenAIIcon, o as T3Win7ClaudeIcon, y as T3Win7OpenRouterIcon, g as T3Win7OllamaIcon } from "./Icons-BEFcWwes.js";\n' +
    'const T3Win7ProviderIconById = { openai: T3Win7OpenAIIcon, anthropic: T3Win7ClaudeIcon, openrouter: T3Win7OpenRouterIcon, ollama: T3Win7OllamaIcon };\n' +
    'const T3Win7GeminiIcon = new URL("./gemini-CqipjzaR.png", import.meta.url).href;\n';
  writeFileSync(path, `${panelIcons}${source}\n${panel}\n${modelProvidersPage}\n`);

  const mainPath = join(assets, 'main-fgzYaqEM.js');
  let main = readFileSync(mainPath, 'utf8');
  // Reuse the original lazy chunk and its dependency preloads for the second route.
  const providerComponent = main.match(/component:rd\(\(\)=>n\(\(\)=>import\(`\.\/_chat\.settings\.providers-CMJUN38O\.js`\),__vite__mapDeps\(\[[\d,]+\]\)\),`component`\)/)?.[0];
  if (!providerComponent) throw new Error('T3 Providers 入口与锁定版本不符。');
  const modelComponent = providerComponent.replace('`component`)', '`modelProvidersComponent`)');
  main = replaceOnce(main, `${providerComponent}}),`,
    `${providerComponent}}),T3Win7ModelProvidersRoute=td(\`/_chat/settings/model-providers\`)({${modelComponent}}),`);
  const registerProviderRoute = 'fae=E9.update({id:`/providers`,path:`/providers`,getParentRoute:()=>O9}),';
  main = replaceOnce(main, registerProviderRoute, registerProviderRoute +
    'T3Win7ModelProvidersChild=T3Win7ModelProvidersRoute.update({id:`/model-providers`,path:`/model-providers`,getParentRoute:()=>O9}),');
  main = replaceOnce(main, 'ChatSettingsProvidersRoute:fae,',
    'ChatSettingsProvidersRoute:fae,ChatSettingsModelProvidersRoute:T3Win7ModelProvidersChild,');
  writeFileSync(mainPath, main);

  const settingsPath = join(assets, '_chat.settings-DQE-vk1K.js');
  let settings = readFileSync(settingsPath, 'utf8');
  settings = replaceOnce(settings, '"/settings/providers":c,', '"/settings/model-providers":b,"/settings/providers":c,');
  settings = replaceOnce(settings, 'r.pathname===`/settings/providers`?a?.environmentId',
    'r.pathname===`/settings/providers`||r.pathname===`/settings/model-providers`?a?.environmentId');
  settings = replaceOnce(settings, 'a=i===`/settings/providers`||i===`/settings/secrets`,',
    'a=i===`/settings/model-providers`||i===`/settings/providers`||i===`/settings/secrets`,');
  writeFileSync(settingsPath, settings);

  const catalogPath = join(assets, 'settingsSearch-DjR_uMu-.js');
  let catalog = readFileSync(catalogPath, 'utf8');
  catalog = replaceOnce(catalog, '"/settings/providers":q(`Providers`),',
    '"/settings/model-providers":q(`Model providers`),"/settings/providers":q(`Providers`),');
  catalog = replaceOnce(catalog, 'heading:q(`Agents`),paths:[`/settings/providers`,',
    'heading:q(`Agents`),paths:[...(typeof globalThis.t3Win7ModelConfig===`function`?[`/settings/model-providers`]:[]),`/settings/providers`,');
  writeFileSync(catalogPath, catalog);
  patchAgentModelRows(scratch);
}

const modelProvidersPage = `function T3Win7ModelProvidersPage(){
  const {environment} = jt();
  const primary = ye();
  const translate = useT3Win7Locale();
  let content;
  if (!environment) {
    content = $.jsx('p', {className: 'text-sm text-muted-foreground', children: translate('Connect an environment to set up model providers.')});
  } else if (typeof window.t3Win7ModelConfig !== 'function') {
    content = $.jsx('p', {className: 'text-sm text-muted-foreground', children: translate('Model provider settings are unavailable on this device.')});
  } else if (environment.environmentId === primary && environment.entry.target._tag === 'PrimaryConnectionTarget') {
    content = $.jsx(T3Win7ModelConfig, {environmentId: environment.environmentId}, environment.environmentId);
  } else {
    content = $.jsx(T3Win7RemoteModelProviders, {environment}, environment.environmentId);
  }
  return $.jsx(Et, {className: '@container/providers gap-8', children: content});
}

function T3Win7RemoteModelProviders({environment}){
  const id = environment.environmentId;
  const session = fe(id);
  const settings = Se(id);
  const allowedDrivers = Ge(id)?.limits?.providers?.allowedDrivers;
  const translate = useT3Win7Locale();
  const operateAccess = Ke({session: session.data, isPending: session.isPending, hasError: session.hasError});
  const access = Xe({connectionPhase: environment.connection.phase, hasServerConfig: environment.serverConfig !== null, operateAccess});
  if (access.kind === 'loading') return $.jsx(Dn, {environment, access});
  if (access.kind !== 'editable' || (allowedDrivers && !allowedDrivers.includes('claudeAgent'))) {
    return $.jsx('p', {className: 'text-sm text-muted-foreground', children: translate('Model provider settings are unavailable on this device.')});
  }
  return $.jsx(T3Win7ModelConfig, {environmentId: id, remoteInstances: settings.providerInstances ?? {}});
}`;
