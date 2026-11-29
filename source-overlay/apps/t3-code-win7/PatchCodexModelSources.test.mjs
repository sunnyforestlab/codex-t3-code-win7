import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';
import { patchChineseLocale } from './PatchChineseLocale.mjs';
import { patchCodexModelSources } from './PatchCodexModelSources.mjs';
import { patchModelConfigWeb } from './PatchModelConfig.mjs';

const [asarModule, archive] = process.argv.slice(2);
if (!asarModule || !archive) throw new Error('Usage: node PatchCodexModelSources.test.mjs <asarModule> <server.asar>');
const asar = await import(pathToFileURL(asarModule).href);
const build = join(import.meta.dirname, '../../build');
mkdirSync(build, { recursive: true });
const scratch = mkdtempSync(join(build, 't3-win7-model-sources-'));
const dist = 'apps/server/dist';
const asset = (name) => join(dist, 'client/assets', name);
const server = join(dist, 'server-hANTJVk5.mjs');
const providers = asset('_chat.settings.providers-CMJUN38O.js');
const picker = asset('ProviderModelPicker-B7CXEIAV.js');
const utils = asset('utils-CwRPUyFv.js');
const timeline = asset('useTimelineFollow-LhvEtkdi.js');
const chat = asset('_chat-DP8lnLFE.js');
const metadataContract = join(dist, 'ManagedEndpointRuntime-BwLSmT4D.mjs');
const files = [
  server, providers, picker, utils, timeline, metadataContract,
  ...['main-fgzYaqEM.js', 'zh-P9d3p48U.js', 'welcome-Kik81_s2.js', '_chat-DP8lnLFE.js',
    '_chat.settings-DQE-vk1K.js', 'SettingsPanels-C-TkVbjc.js',
    'AddProviderInstanceDialog-tcLOmk1i.js', 'ProviderSettingsForm-BcrF3pSC.js',
    'settingsLayout-D9_N_FEf.js', 'settingsSearch-DjR_uMu-.js'].map(asset),
];

try {
  for (const file of files) {
    const path = join(scratch, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, asar.extractFile(archive, file));
  }
  patchModelConfigWeb(scratch);
  patchChineseLocale(scratch);
  patchCodexModelSources(scratch);
  for (const file of [server, providers, picker, utils, timeline, chat, metadataContract]) {
    const result = spawnSync(process.execPath, ['--check', join(scratch, file)], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
  }

  const read = (file) => readFileSync(join(scratch, file), 'utf8');
  const portion = (source, first, next) => {
    const start = source.indexOf(first);
    const end = source.indexOf(next, start + first.length);
    assert.ok(start >= 0 && end > start, `${first} → ${next}`);
    return source.slice(start, end);
  };
  const profileId = 'chat-' + 'a'.repeat(32);
  const secondId = 'chat-' + 'b'.repeat(32);
  const official = { instanceId: 'codex', driverKind: 'codex', ready: false, continuationGroupKey: 'official' };
  const profile = { instanceId: profileId, driverKind: 'codex', ready: true, continuationGroupKey: 'third-party' };
  const harness = { instanceId: secondId, driverKind: 'acpRegistry', ready: true };
  const pickerSource = read(picker);
  const pickerHelpers = portion(pickerSource, 'function t3Win7IsCodexProfile', 'function We(');
  const { group, tabs } = runInNewContext(`${pickerHelpers};({group:t3Win7CodexDisplayGroup,tabs:t3Win7CodexModelTabs})`);
  assert.equal(group(profileId, 'codex'), 'codex');
  assert.equal(group(secondId, 'acpRegistry'), secondId);
  assert.equal(tabs([official, profile, harness], (entry) => entry.ready).length, 2);
  assert.equal(tabs([official, profile, harness], (entry) => entry.ready)[0].continuationGroupKey, 'third-party');
  assert.equal(tabs([official, profile, harness], (entry) => entry.ready)[1], harness);
  const tabState = portion(pickerSource, 'const t3Win7CodexSources=', 'let Ye=');
  const getTabState = runInNewContext(`${pickerHelpers};(Ke,Ce,Y,T,Ge,Oe)=>{${tabState};return {tabs:Je,blocked:Ge,available:Oe}}`);
  const ready = (entry) => entry.ready;
  const keepProfile = (entry) => entry.continuationGroupKey === 'third-party';
  const locked = getTabState([official, profile], 'codex', keepProfile, ready, new Set(['codex']), undefined);
  assert.equal(locked.tabs[0].ready, true);
  assert.equal(locked.blocked.has('codex'), false);
  const limitedProfile = { ...profile, ready: false };
  const limited = getTabState([official, limitedProfile], 'codex', keepProfile, ready, new Set(['codex']), new Set([profileId]));
  assert.equal(limited.available.has('codex'), true);
  assert.equal(limited.blocked.has('codex'), false);
  const lockedAway = getTabState([profile], 'acpRegistry', () => false, ready, new Set([profileId]), undefined);
  assert.equal(lockedAway.blocked.has('codex'), true);
  const modelState = portion(pickerSource, 'if(Ce!==null)e=e.filter(Y);', 'Qe=h(e,');
  const getRows = runInNewContext(`${pickerHelpers};(e,Ce,Y,L)=>{${modelState};return e}`);
  const sameSlug = [official, profile, harness].map((entry) => ({ ...entry, slug: 'same-slug' }));
  assert.deepEqual(Array.from(getRows(sameSlug, null, null, 'codex'), ({ instanceId }) => instanceId), ['codex', profileId]);
  assert.deepEqual(Array.from(getRows(sameSlug, 'codex', keepProfile, 'codex'), ({ instanceId }) => instanceId), [profileId]);

  const serverHelpers = portion(read(server), 'function t3Win7IsCodexProfile', 'function applyCodexModelCatalog');
  const environment = {};
  const { scoped, models, officialModels } = runInNewContext(
    `${serverHelpers};({scoped:t3Win7UsesConfiguredCodexModels,models:t3Win7CodexSourceModels,officialModels:t3Win7OfficialCodexModels})`,
    { process: { env: environment } });
  assert.equal(scoped('codex', ''), false);
  environment.T3_WIN7_DESKTOP = '1';
  assert.equal(scoped('codex', ''), true);
  assert.equal(scoped(profileId, `C:\\T3\\model-config\\codex-homes\\${profileId}`), true);
  assert.equal(scoped(profileId, 'C:\\other'), false);
  const upstreamModels = [{ slug: 'generic', isDefault: true }, { slug: 'two' }, { slug: 'one' }];
  assert.deepEqual(Array.from(models(upstreamModels, [])), []);
  assert.deepEqual(Array.from(models(upstreamModels, [{ slug: 'one' }, 'two']), ({ slug, isDefault }) => [slug, isDefault]),
    [['one', true], ['two', false]]);
  const legacy = { auth: { status: 'authenticated', type: 'chatgpt' }, models: upstreamModels };
  assert.equal(officialModels(legacy, [], ''), upstreamModels);
  assert.deepEqual(Array.from(officialModels(legacy, [], 'managed')), []);
  assert.deepEqual(Array.from(officialModels({ ...legacy, auth: { status: 'unauthenticated' } }, [], '')), []);
  const signedOut = { ...legacy, auth: { status: 'unauthenticated' } };
  assert.deepEqual(Array.from(officialModels(signedOut, ['one'], 'managed')), []);
  assert.deepEqual(Array.from(officialModels(signedOut, ['one'], 'managed', true), ({ slug }) => slug), ['one']);

  const identityHelper = portion(read(server), 'function t3Win7CodexSessionMetadata', 'function providerThreadFromCodexThread');
  const identity = runInNewContext(`${identityHelper};t3Win7CodexSessionMetadata`);
  const currentIdentity = identity({ cwd: 'C:\\repo', model: 'same-slug', effort: 'high',
    modelProvider: 't3win7_official_api', sandboxPolicy: { type: 'workspaceWrite' }, approvalPolicy: 'on-request',
    activePermissionProfile: { id: 'project-restricted' } });
  assert.equal(currentIdentity.modelProvider, 't3win7_official_api');
  assert.equal(currentIdentity.effort, 'high');
  assert.equal(currentIdentity.sandbox, 'workspaceWrite');
  assert.equal(currentIdentity.permissionProfile, 'project-restricted');
  const sessionView = runInNewContext(`${portion(read(chat), 'function T3Win7CurrentCodexSession', 'function oU(')};
      T3Win7CurrentCodexSession`, { useT3Win7Locale: () => (key) => key,
    $: { jsx: (tag, props) => ({ tag, props }) }, tH: 'section' });
  const view = sessionView({ settings: currentIdentity, source: 'Official ChatGPT account', draftCwd: 'wrong' });
  assert.equal(view.props.title, 'Current session');
  assert.deepEqual(Array.from(view.props.children.props.children, (row) => row.props.children),
    ['Working directory', 'C:\\repo', 'Model', 'same-slug', 'Model source', 'Official OpenAI API Key',
      'Reasoning', 'High', 'Permissions', 'project-restricted · Workspace write · On request']);
  const external = sessionView({ settings: { modelProvider: 'cli_provider' }, source: 'Official ChatGPT account' });
  assert.match(JSON.stringify(external), /cli_provider/);
  assert.doesNotMatch(JSON.stringify(external), /Official ChatGPT account/);
  assert.match(JSON.stringify(sessionView({})), /Not provided/);

  const selection = portion(read(utils), 'function t3Win7IsCodexProfile', 'function irt');
  const resolveMissing = runInNewContext(`${selection};Y5`, { V5: () => [] });
  assert.equal(resolveMissing(profileId, {}, [], 'old-model', { preserveUnavailableSelection: true }), 'old-model');
  assert.equal(resolveMissing(profileId, {}, [], 'old-model'), null);
  assert.equal(resolveMissing('codex', {}, [], 'old-model', { preserveUnavailableSelection: true }), 'old-model');

  const selectProvider = runInNewContext(`${portion(read(timeline), 'function t3Win7IsCodexProfile', 'function Hl')};Vl`, {
    ge: { instanceId: 'unconfigured' },
    Rn: (entries) => entries.find((entry) => entry.enabled && entry.isAvailable),
    Un: { make: (value) => value },
  });
  const usableOfficial = { ...official, enabled: true, isAvailable: true };
  const usableProfile = { ...profile, enabled: true, isAvailable: true };
  const lockedProfile = { candidateInstanceIds: [profileId, 'codex'], lockedProvider: 'codex', lockedInstanceId: profileId };
  const deleted = selectProvider({ ...lockedProfile, entries: [usableOfficial] });
  assert.equal(deleted.selectedProviderEntry, undefined);
  assert.equal(deleted.unavailableProviderInstanceId, profileId);
  assert.notEqual(deleted.lockedContinuationGroupKey, usableOfficial.continuationGroupKey);
  const disabled = selectProvider({ ...lockedProfile, entries: [usableOfficial, { ...usableProfile, enabled: false }] });
  assert.equal(disabled.selectedProviderEntry, undefined);
  assert.equal(disabled.unavailableProviderInstanceId, profileId);
  assert.equal(selectProvider({ ...lockedProfile, entries: [usableOfficial, usableProfile] }).selectedProviderEntry, usableProfile);
  assert.equal(selectProvider({ ...lockedProfile, entries: [usableProfile], lockedInstanceId: 'codex' }).selectedProviderEntry, undefined);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
