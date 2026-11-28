import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// A fresh bundled home has no OpenAI login yet. Other homes and existing credentials
// still use the CLI's original authentication diagnostics.
export function isUnconfiguredCodexHome(home, env, fs, path) {
  if (!env.LOCALAPPDATA || env.OPENAI_API_KEY || env.CODEX_API_KEY) return false;
  const expected = path.join(env.LOCALAPPDATA, 'T3 Code Win7', 'codex');
  if (!home || path.resolve(home).toLowerCase() !== path.resolve(expected).toLowerCase()) return false;
  for (const name of ['auth.json', 'config.toml']) {
    try {
      fs.lstatSync(path.join(home, name));
      return false;
    } catch (error) {
      if (error.code !== 'ENOENT') return false;
    }
  }
  return true;
}

const headline = 'Sign-in or provider setup needed';
const detail = 'Open Settings → Model providers. Under Official, sign in with ChatGPT or enter an OpenAI API key. You can also add a third-party provider.';

export function patchCodexSetupStatus(scratch) {
  const dist = join(scratch, 'apps/server/dist');
  function edit(file, replacements) {
    let source = readFileSync(file, 'utf8');
    for (const [before, after] of replacements) {
      if (source.split(before).length !== 2) throw new Error('Codex initial status patch mismatch: ' + before);
      source = source.replace(before, () => after);
    }
    writeFileSync(file, source);
  }
  const probe = 'function accountProbeStatus({ account, rateLimits }, codexHome) {';
  const unauthenticated = 'if (account.requiresOpenaiAuth) return {';
  edit(join(dist, 'runtimeLayer-CMUqXtti.mjs'), [
    [probe, isUnconfiguredCodexHome.toString() + '\n' + probe.replace('codexHome)', 'codexHome, environment)')],
    ['accountProbeStatus(snapshot, codexSettings.homePath ? expandHomePath(codexSettings.homePath, yield* HomeDirectory) : void 0)',
      'accountProbeStatus(snapshot, codexSettings.homePath ? expandHomePath(codexSettings.homePath, yield* HomeDirectory) : void 0, resolvedEnvironment)'],
    [unauthenticated, 'if (account.requiresOpenaiAuth && process.platform === "win32" && isUnconfiguredCodexHome(codexHome || environment.CODEX_HOME, environment, NodeFS, NodePath)) return {status:"warning",auth:{status:"unauthenticated"},message:' + JSON.stringify(detail) + '};\n\t' + unauthenticated],
  ]);
  const assets = join(dist, 'client/assets');
  const initial = 'e?.driver==="codex" && e.enabled && e.installed && e.status==="warning" && e.auth.status==="unauthenticated" && e.message===' + JSON.stringify(detail);
  edit(join(assets, 'AddProviderInstanceDialog-tcLOmk1i.js'), [
    ['function Hn(e){', 'function t3Win7CodexSetupNeeded(e){return ' + initial + '}function Hn(e){if(t3Win7CodexSetupNeeded(e))return "neutral";'],
    ['function Un(e){', 'function Un(e){if(t3Win7CodexSetupNeeded(e))return {headline:' + JSON.stringify(headline) + ',detail:T3Win7LocaleText(e.message)};'],
    ['children:[_e.headline,$t&&tn?', 'children:[T3Win7LocaleText(_e.headline),t3Win7CodexSetupNeeded(de)?tn:$t&&tn?'],
  ]);
  const dictionary = {['t3-win7:' + headline]: '待配置', ['t3-win7:' + detail]: '打开「设置 → 模型供应商」，在「官方」中登录 ChatGPT 账号或填写 OpenAI API Key，也可以在「第三方供应商」中添加供应商。'};
  edit(join(assets, 'zh-P9d3p48U.js'), [[';export{', ';Object.assign(T,' + JSON.stringify(dictionary) + ');export{']]);
}
