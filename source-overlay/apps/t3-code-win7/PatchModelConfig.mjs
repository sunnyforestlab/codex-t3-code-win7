import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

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
  const path = join(scratch, 'apps', 'server', 'dist', 'client', 'assets', '_chat.settings.providers-CMJUN38O.js');
  const bytes = readFileSync(path);
  if (sha256(bytes) !== '12cef002b513848965aa5bf3773dcb4b2e4f9154773eaab22c6c0a6fc405713e') {
    throw new Error('T3 Providers 路由与锁定版本不符。');
  }
  let source = bytes.toString('utf8');
  source = replaceOnce(source, 'function Gn(){let e=', 'function Gn(){const primaryEnvironmentId=ye();let e=');
  const original = 'o=(0,$.jsx)(On,{environmentId:n.environmentId,...i,projectIds:a,scoped:!0})';
  const nativePanel = original.slice(2);
  const bridgePanel = '$.jsx(T3Win7ModelConfig,{environmentId:n.environmentId},n.environmentId)';
  const local = 'window.t3Win7ModelConfig&&n.environmentId===primaryEnvironmentId&&n.entry.target._tag===`PrimaryConnectionTarget`';
  // 自定义供应商用本机 Codex 实例，远程环境的原版设置不触发本机代理写入。
  source = replaceOnce(source, original,
    `o=${local}?$.jsxs(Et,{className:\`gap-6\`,children:[${bridgePanel},${nativePanel}]}):${nativePanel}`);
  // 远端面板继承原版 Providers 的连接和编辑权限，只通过目标环境的 RPC 保存。
  source = replaceOnce(source, 'function In(e){let t=',
    'function In(e){const primary=ye();const settings=Se(e.environmentId);const policy=Ge(e.environmentId);' +
    'const drivers=policy?.limits?.providers?.allowedDrivers;' +
    'const panel=window.t3Win7ModelConfig&&e.environmentId!==primary&&!e.readOnly&&(!drivers||drivers.includes("claudeAgent"))' +
    '?$.jsx(T3Win7ModelConfig,{environmentId:e.environmentId,remoteInstances:settings.providerInstances??{}},e.environmentId):null;' +
    'return $.jsxs($.Fragment,{children:[panel,$.jsx(T3Win7NativeEnvironmentProviders,e)]});}' +
    'function T3Win7NativeEnvironmentProviders(e){let t=');
  const panel = readFileSync(new URL('./ModelConfigPanel.js', import.meta.url), 'utf8');
  writeFileSync(path, `${source}\n${panel}\n`);
}
