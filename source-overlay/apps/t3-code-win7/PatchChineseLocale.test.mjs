import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';
import { patchChineseLocale } from './PatchChineseLocale.mjs';
import { patchModelConfigWeb } from './PatchModelConfig.mjs';

const [asarModule, archive] = process.argv.slice(2);
if (!asarModule || !archive) throw new Error('Usage: node PatchChineseLocale.test.mjs <asarModule> <server.asar>');
const asar = await import(pathToFileURL(asarModule).href);
const scratch = mkdtempSync(join(tmpdir(), 't3-win7-zh-'));
const assetPath = 'apps/server/dist/client/assets';
const files = [
  'main-fgzYaqEM.js', 'zh-P9d3p48U.js', 'welcome-Kik81_s2.js', '_chat-DP8lnLFE.js',
  '_chat.settings-DQE-vk1K.js', 'SettingsPanels-C-TkVbjc.js', '_chat.settings.providers-CMJUN38O.js',
  'AddProviderInstanceDialog-tcLOmk1i.js', 'ProviderSettingsForm-BcrF3pSC.js', 'settingsLayout-D9_N_FEf.js',
  'ProviderModelPicker-B7CXEIAV.js',
  'utils-CwRPUyFv.js', 'settingsSearch-DjR_uMu-.js',
];

try {
  mkdirSync(join(scratch, assetPath), { recursive: true });
  const read = (name) => readFileSync(join(scratch, assetPath, name), 'utf8');
  const originals = new Map(files.map((name) => [name, asar.extractFile(archive, join(assetPath, name)).toString()]));
  for (const [name, source] of originals) writeFileSync(join(scratch, assetPath, name), source);
  const provider = '_chat.settings.providers-CMJUN38O.js';
  patchModelConfigWeb(scratch);
  const augmentedProvider = read(provider);
  patchChineseLocale(scratch);
  for (const name of files) {
    const check = spawnSync(process.execPath, ['--check', join(scratch, assetPath, name)], { encoding: 'utf8' });
    assert.equal(check.status, 0, check.stderr);
    assert.notEqual(read(name), originals.get(name));
  }
  const sourceMapMarker = `\n//# sourceMappingURL=${provider}.map`;
  const suffix = (source) => source.slice(source.indexOf(sourceMapMarker));
  assert.equal(suffix(read(provider)), suffix(augmentedProvider));
  assert.match(read(provider), /n=\(0,\$\.jsx\)\(Et,\{children:\(0,\$\.jsx\)\(`p`,\{className:`text-sm text-muted-foreground`,children:t\}\)\}\)/);
  assert.match(read(provider), /T3Win7LocaleText\("Add provider"\)/);
  assert.match(read(provider), /onClick:\(\)=>se\(!0\),"aria-label":t3Win7AddLabel/);
  assert.match(read(provider), /title:t3Win7T\("Providers"\),variant:`plain`,titleAction:xt/);
  assert.match(read(files[9]), /if\(!c.some\(\(option\)=>option.value===s\)\)a=t3Win7T\(a\)/);
  const catalog = await import(pathToFileURL(join(scratch, assetPath, files[1])).href);
  assert.equal(catalog.default['2632f324dc2d9c48'], 'Agent');
  assert.equal(catalog.default['6d9bf91f0d4b7ba3'], '会话');
  const originalCatalog = await import(`data:text/javascript;base64,${Buffer.from(originals.get(files[1])).toString('base64')}`);
  for (const [key, value] of Object.entries(originalCatalog.default)) {
    if (key !== '2632f324dc2d9c48') assert.equal(catalog.default[key], value.replaceAll('线程', '会话'), key);
  }

  const main = read(files[0]);
  const confirmationSource = main.slice(main.indexOf('function c5('), main.indexOf('function l5('));
  const parseConfirmation = runInNewContext(`${confirmationSource};c5`);
  const confirmation = parseConfirmation('删除供应商「测试模型」？\n将删除已保存的 API 配置和模型项。');
  assert.equal(confirmation.title, '删除供应商「测试模型」？');
  assert.equal(confirmation.description, '将删除已保存的 API 配置和模型项。');
  assert.match(main, /children:T3Win7LocaleText\("Confirm"\)/);
  assert.match(main, /"aria-label":t3Win7ThreadLabel,resizable:/);
  assert.match(main, /"aria-label":t3Win7T\("Thread search results"\)/);
  assert.match(read(files[3]), /ariaLabel:t3Win7T\("Thread breadcrumb"\)/);
  assert.match(read(files[4]), /i=useT3Win7Locale\(be\(\)\)/);
  const runtime = main.slice(main.indexOf('function useT3Win7Locale(fallback)'), main.indexOf('\nfunction B9(e)'));
  const snapshots = { current: { locale: 'en', translations: {} } };
  const context = {
    X: { useSyncExternalStore: (_, get) => get(), useCallback: (fn) => fn },
    $ae: () => snapshots.current,
    Qae: () => {},
    Z: { jsx: (component, props) => ({ component, props }) },
  };
  const { render, translate } = runInNewContext(`${runtime}\n({render:T3Win7LocaleText,translate:(source,fallback)=>useT3Win7Locale(fallback)(source)})`, context);
  const english = ['Welcome to T3 Code', 'What should we work on?', 'Add provider', 'Providers', 'Threads', 'Applying settings for', 'All projects', 'Codex', 'Claude Code', 'DeepSeek Harness', 'Thread search results', 'Thread breadcrumb', 'Thread title instructions'];
  const labels = english.map(render);
  const values = () => labels.map(({ component, props }) => component(props));
  assert.deepEqual(values(), english);

  const addControl = read(provider).match(/let xt;t\[58\].*?;let St/)[0];
  const providerMemo = [];
  let addOpened = false;
  const jsx = (element, props) => ({ element, ...props });
  const renderAdd = runInNewContext(`(t3Win7AddLabel,_)=>{${addControl};return xt}`, {
    t: providerMemo, $: { jsx, jsxs: jsx }, N: 'tooltip', u: 'trigger', j: 'button', M: 'popup', o: 'plus',
    T3Win7LocaleText: render, se: (open) => { addOpened = open; },
  });
  const addControlChildren = () => renderAdd(translate('Add provider'), true).children;
  const addButton = () => addControlChildren()[0].render;
  const tooltipText = () => {
    const { component, props } = addControlChildren()[1].children;
    return component(props);
  };
  assert.equal(addButton()['aria-label'], 'Add provider');
  assert.equal(tooltipText(), 'Add provider');
  const modelRows = read('AddProviderInstanceDialog-tcLOmk1i.js');
  assert.equal([...modelRows.matchAll(/import\{[^}]*\buseT3Win7Locale\b[^}]*\}from"\.\/main-fgzYaqEM\.js"/g)].length, 1);
  const deleteLabel = modelRows.match(/"aria-label":(t3Win7T\("Delete model \{model\}"\)\.replace\("\{model\}",\(\)=>n\.name\))/)[1];
  const deleteTooltip = modelRows.match(/children:(t3Win7T\("Delete model"\))/)[1];
  const renderDelete = runInNewContext(`(n, t3Win7T) => ({ label: ${deleteLabel}, tooltip: ${deleteTooltip} })`);
  const model = { name: 'Custom $& model' };
  const verifyDelete = (label, tooltip) => {
    const button = renderDelete(model, translate);
    assert.equal(button.label, label);
    assert.equal(button.tooltip, tooltip);
  };
  verifyDelete('Delete model Custom $& model', 'Delete model');
  snapshots.current = { locale: 'zh', translations: { zh: catalog.default } };
  verifyDelete('删除模型 Custom $& model', '删除模型');
  assert.deepEqual(values(), ['欢迎使用 T3 Code', '想做些什么？', '添加 Agent 实例', 'Agent 实例', '会话', '设置范围：', '所有项目', 'Codex', 'Claude Code', 'DeepSeek Harness', '会话搜索结果', '会话导航路径', '会话标题指令']);
  assert.equal(translate('Projects', () => 'unused'), '项目');
  assert.deepEqual(['Search models...', 'Reasoning', 'Show more', 'Standard', 'Fast', 'Full access'].map(translate), [
    '搜索模型…', '推理强度', '显示更多', '标准', '快速', '完全访问',
  ]);
  const modelPicker = read('ProviderModelPicker-B7CXEIAV.js');
  assert.match(modelPicker, /children:\[` · `,e.providerDisplayName\]/);
  assert.match(modelPicker, /pe=e.triggerLabel\?\?n\?\?\[j,T\?\.displayName\]/);
  assert.equal(translate('Appearance', () => '外观'), '外观');
  const searchChunk = read('settingsSearch-DjR_uMu-.js');
  const searchSource = searchChunk.slice(searchChunk.indexOf('function ro('), searchChunk.indexOf('var io='));
  const threadSetting = { id: 'thread-title-instructions', to: '/settings/threads', title: 'Thread title instructions' };
  const search = runInNewContext(`${searchSource};ro`, {
    l: (value) => value.trim().toLowerCase(),
    no: (items) => items,
    La: { '/settings/threads': 'Threads' },
  });
  assert.equal(search('会话', [threadSetting], translate)[0], threadSetting);
  assert.equal(search('会话标题指令', [threadSetting], translate)[0], threadSetting);
  assert.equal(search('thread title', [threadSetting], translate)[0], threadSetting);
  assert.equal(addButton()['aria-label'], '添加 Agent 实例');
  assert.equal(tooltipText(), '添加 Agent 实例');
  addButton().onClick();
  assert.equal(addOpened, true);
  assert.equal(renderAdd(translate('Add provider'), false), null);
  snapshots.current = { locale: 'en', translations: { zh: catalog.default } };
  verifyDelete('Delete model Custom $& model', 'Delete model');
  assert.deepEqual(values(), english);
  assert.equal(search('会话', [threadSetting], translate).length, 0);
  assert.equal(addButton()['aria-label'], 'Add provider');
  assert.equal(tooltipText(), 'Add provider');

  const route = read(provider);
  const declaration = (start, end) => route.slice(route.indexOf(start), route.indexOf(end, route.indexOf(start)));
  const renderProviders = runInNewContext(
    `let selection; const jt = () => selection;${declaration('function On(', 'function kn(')}${declaration('function Gn(', 'export{Gn as component,')};` +
      '({ environment, scope }) => { selection = { environment, scope }; const { element, ...props } = Gn(); return element === On ? On(props) : { element, ...props }; }',
    {
      $: { jsx },
      Qt: { c: (length) => Array(length).fill(Symbol.for('react.memo_cache_sentinel')) },
      Et: 'settings-page',
      kn: 'native-agent-instances',
      gt: { useSearch: () => ({ instanceId: 'selected-instance' }) },
      ye: () => 'local',
      Kn: ({ id }) => id,
      useT3Win7Locale: () => translate,
    },
  );
  const local = { environmentId: 'local', entry: { target: { _tag: 'PrimaryConnectionTarget' } } };
  const remote = { environmentId: 'remote', entry: { target: { _tag: 'PairedConnectionTarget' } } };
  const members = [
    { id: 'local-project', environmentId: 'local' },
    { id: 'remote-project', environmentId: 'remote' },
  ];
  const verifyScope = (environment, kind, projectIds) => {
    const page = renderProviders({ environment, scope: { kind, members } });
    assert.equal(page.element, 'settings-page');
    const instances = page.children;
    assert.equal(instances.element, 'native-agent-instances');
    assert.equal(instances.environmentId, environment.environmentId);
    assert.equal(instances.instanceId, 'selected-instance');
    assert.equal(instances.projectIds.join(','), projectIds);
  };
  verifyScope(local, 'environment', '');
  verifyScope(local, 'project', 'local-project');
  verifyScope(remote, 'checkout', 'remote-project');
  assert.match(main, /ChatSettingsProvidersRoute:fae,ChatSettingsModelProvidersRoute:T3Win7ModelProvidersChild/);
  assert.match(main, /T3Win7ModelProvidersRoute=td\(`\/_chat\/settings\/model-providers`\)\(\{component:rd\(\(\)=>n\(\(\)=>import\(`\.\/_chat\.settings\.providers-CMJUN38O\.js`\),__vite__mapDeps\(\[[\d,]+\]\)\),`modelProvidersComponent`\)\}\)/);
  assert.match(route, /export\{Gn as component,T3Win7ModelProvidersPage as modelProvidersComponent\}/);
  assert.match(searchChunk, /`\/settings\/model-providers`\]:\[\]\),`\/settings\/providers`/);
  assert.equal(catalog.default['t3-win7:Model providers'], '模型供应商');
  const renderModelProviders = runInNewContext(
    `let selection, window;const jt = () => ({ environment: selection });` +
      `${declaration('function T3Win7ModelProvidersPage(', 'function T3Win7RemoteModelProviders(')};` +
      '(environment, hasBridge = true) => { selection = environment; window = { t3Win7ModelConfig: hasBridge ? () => {} : undefined }; return T3Win7ModelProvidersPage(); }',
    {
      $: { jsx }, ye: () => 'local', Et: 'settings-page', useT3Win7Locale: () => translate,
      T3Win7ModelConfig: 'model-providers', T3Win7RemoteModelProviders: 'remote-model-providers',
    },
  );
  const localPanel = renderModelProviders(local);
  assert.equal(localPanel.element, 'settings-page');
  assert.equal(localPanel.children.element, 'model-providers');
  assert.equal(localPanel.children.environmentId, 'local');
  const remotePanel = renderModelProviders(remote);
  assert.equal(remotePanel.children.element, 'remote-model-providers');
  assert.equal(remotePanel.children.environment, remote);
  assert.equal(renderModelProviders().children.children, 'Connect an environment to set up model providers.');
  assert.equal(renderModelProviders(local, false).children.children, 'Model provider settings are unavailable on this device.');
  assert.equal(renderProviders({ scope: { kind: 'all' } }).children.children, 'Connect an environment to set up its providers.');
  snapshots.current = { locale: 'zh', translations: { zh: catalog.default } };
  assert.equal(renderModelProviders().children.children, '连接一个环境后即可配置其模型供应商。');
  assert.equal(renderModelProviders(local, false).children.children, '此设备上的模型供应商设置不可用。');
  const offline = renderProviders({ scope: { kind: 'environment', label: 'Offline $& device' } });
  assert.equal(offline.element, 'settings-page');
  assert.equal(offline.children.children, '重新连接「Offline $& device」以配置其 Agent 实例。');
  console.log(`${files.length} release chunks parsed and verified with locale switching, settings labels, Agent model deletion labels, and the Model Providers route.`);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
