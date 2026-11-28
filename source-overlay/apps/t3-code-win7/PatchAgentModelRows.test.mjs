import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { patchAgentModelRows } from './PatchAgentModelRows.mjs';

const [extracted] = process.argv.slice(2);
if (!extracted) throw new Error('Usage: node PatchAgentModelRows.test.mjs <unpatched-server-extracted-directory>');
const scratch = mkdtempSync(join(tmpdir(), 't3-win7-model-rows-'));
const assets = 'apps/server/dist/client/assets';
const rowAsset = 'AddProviderInstanceDialog-tcLOmk1i.js';
const settingsAsset = '_chat.settings.providers-CMJUN38O.js';
const selectionAsset = 'utils-CwRPUyFv.js';
const files = [rowAsset, settingsAsset, selectionAsset];
const model = (slug, isCustom = false) => ({ slug, name: slug, isCustom });
const json = (value) => JSON.parse(JSON.stringify(value));

try {
  mkdirSync(join(scratch, assets), { recursive: true });
  for (const file of files) copyFileSync(join(extracted, assets, file), join(scratch, assets, file));
  patchAgentModelRows(scratch);
  for (const file of files) {
    const result = spawnSync(process.execPath, ['--check', join(scratch, assets, file)], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
  }

  const read = (file) => readFileSync(join(scratch, assets, file), 'utf8');
  function between(source, first, next) {
    const start = source.indexOf(first);
    const end = source.indexOf(next, start + first.length);
    assert.ok(start >= 0 && end > start, first);
    return source.slice(start, end);
  }

  const rowSource = read(rowAsset);
  const ownershipCheck = between(rowSource, 'const managedModels=', ';let t=(0,Ut.c)(305)');
  const desktop = { t3Win7ModelConfig() {} };
  const bundled = { environmentId: 'local', instanceId: 'codex', instance: { driver: 'codex' } };
  const isManaged = (e, primary, bridge = desktop) => runInNewContext(`${ownershipCheck};managedModels`, { e, primary, ...bridge });
  assert.equal(isManaged(bundled, 'local'), true);
  assert.equal(isManaged(bundled, 'remote'), false);
  assert.equal(isManaged({ ...bundled, instanceId: 'other' }, 'local'), false);
  assert.equal(isManaged(bundled, 'local', {}), false);
  assert.equal(isManaged({ ...bundled, environmentId: undefined }, undefined), false);
  assert.ok(rowSource.includes('Qn=managedModels||i===void 0?null:'));
  const deletion = between(rowSource, 'K=async({slug,isCustom})=>{', ',t[34]=o').slice(2);
  const settingsSource = between(read(settingsAsset), 'X=(e,t,deletedSlug)=>{', ',Z=e=>').slice(2);
  const selectionSource = between(read(selectionAsset), 'const t3Win7ModelDeletionMarker=', 'function trt(');
  const apply = runInNewContext(`${selectionSource};ert`, { Ynt: (values) => values });
  const marker = runInNewContext(`${selectionSource};t3Win7ModelDeletionMarker`);
  const provider = 'codex-example';
  const preferences = { hiddenModels: ['disabled-only'], modelOrder: ['discovered', 'manual'] };
  const requests = [];
  const updateHidden = runInNewContext(settingsSource, {
    i: provider,
    S: { updateModelPreferences(patch) { requests.push(json(patch)); } },
  });
  const discovered = model('discovered');
  const custom = model('manual', true);
  const remove = runInNewContext(deletion, {
    o: true, g: true, c: preferences.hiddenModels, a: [custom, model('keep', true)],
    d: async (models) => { requests.push(json(models)); return true; },
    f: updateHidden, k: null, O() {}, t3Win7ModelDeletionMarker: marker,
  });

  assert.match(rowSource, /onClick:\(\)=>void _\(n\)[\s\S]{0,220}"Delete model"[^\n]*\n\s*A,j/u);
  assert.doesNotMatch(rowSource, /Remove custom model/u);
  await remove(discovered);
  assert.deepEqual(requests.shift(), {
    setModelsHidden: [
      { provider, model: 'discovered', hidden: true },
      { provider, model: marker('discovered'), hidden: true },
    ],
    setModelFavorites: [{ provider, model: 'discovered', favorite: false }],
  });
  await remove(custom);
  assert.deepEqual(requests.shift(), [model('keep', true)]);
  assert.ok(requests.shift().setModelsHidden.some(({ model }) => model === marker('manual')));
  const afterReload = { ...preferences, hiddenModels: [...preferences.hiddenModels, marker('discovered'), marker('manual')] };
  assert.deepEqual(json(apply([discovered, custom, model('disabled-only'), model('keep')], afterReload)), [model('keep')]);

  const pick = runInNewContext(`${selectionSource};${between(read(selectionAsset), 'function Y5(', 'function irt(')}Y5`, {
    V5: () => [{ instanceId: provider, models: [], driverKind: 'codex' }],
    q5: () => afterReload,
    J5: () => [model('keep')],
    oZ: () => null,
  });
  assert.equal(pick(provider, {}, [], 'discovered', { preserveUnavailableSelection: true }), 'discovered');
  assert.equal(pick(provider, {}, [], 'discovered'), 'keep');

  const denied = runInNewContext(deletion, {
    o: false, g: false, f: updateHidden, O() { assert.fail('read-only mutation'); },
  });
  await denied(discovered);
  await denied(custom);
  assert.deepEqual(requests, []);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
