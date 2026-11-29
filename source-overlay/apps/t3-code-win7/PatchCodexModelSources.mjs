import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { patchCodexSessionDetails } from './PatchCodexSessionDetails.mjs';

function replaceOnce(source, before, after) {
  if (source.split(before).length !== 2) throw new Error(`Codex model source patch anchor mismatch: ${before}`);
  return source.replace(before, () => after);
}

function t3Win7IsCodexProfile(instanceId, driver) {
  return driver === 'codex' && /^chat-[a-f0-9]{32}$/.test(instanceId);
}

function t3Win7CodexDisplayGroup(instanceId, driver) {
  return t3Win7IsCodexProfile(instanceId, driver) ? 'codex' : instanceId;
}

function t3Win7CodexModelTabs(entries, canSelect) {
  const sources = entries.filter(({ instanceId, driverKind }) => t3Win7CodexDisplayGroup(instanceId, driverKind) === 'codex');
  if (sources.length === 0) return entries;
  const official = sources.find(({ instanceId }) => instanceId === 'codex');
  const representative = sources.find(canSelect) ?? official ?? sources[0];
  const tab = { ...representative, instanceId: 'codex', displayName: 'Codex' };
  return entries.flatMap((entry) => entry === (official ?? sources[0]) ? [tab] : sources.includes(entry) ? [] : [entry]);
}

function t3Win7UsesConfiguredCodexModels(instanceId, homePath) {
  if (instanceId === 'codex') return process.env.T3_WIN7_DESKTOP === '1';
  return t3Win7IsCodexProfile(instanceId, 'codex') &&
    String(homePath).replaceAll('\\', '/').toLowerCase().endsWith('/model-config/codex-homes/' + instanceId);
}

function t3Win7CodexSourceModels(models, configuredModels) {
  const bySlug = new Map(models.map((model) => [model.slug, model]));
  return configuredModels.flatMap((entry, index) => {
    const model = bySlug.get(typeof entry === 'string' ? entry : entry.slug);
    return model ? [{ ...model, isDefault: index === 0 }] : [];
  });
}

function t3Win7OfficialCodexModels(draft, configuredModels, revision, isApi) {
  const hasAccount = draft.auth.status === 'authenticated' && /^chatgpt/i.test(draft.auth.type ?? '');
  if (!isApi && !hasAccount) return [];
  if (revision || configuredModels.length > 0) return t3Win7CodexSourceModels(draft.models, configuredModels);
  return draft.models;
}

function t3Win7ReadCodexReasoning(instanceId, homePath, revision) {
  if (!revision || instanceId === 'codex' || !t3Win7UsesConfiguredCodexModels(instanceId, homePath)) return new Map();
  try {
    const { models } = JSON.parse(NodeFS.readFileSync(NodePath.join(homePath, 'models.json'), 'utf8'));
    return new Map(models.filter((model) => Object.hasOwn(model, 't3_win7_default_reasoning_effort'))
      .map((model) => [model.slug, {
        defaultEffort: model.t3_win7_default_reasoning_effort,
        efforts: model.supported_reasoning_levels.map(({ effort }) => effort),
      }]));
  } catch {
    return new Map();
  }
}

function t3Win7ConfigureCodexReasoning(model, reasoning) {
  if (!reasoning) return model;
  const capabilities = model.capabilities ?? {};
  const descriptors = capabilities.optionDescriptors ?? [];
  const native = descriptors.find(({ id }) => id === 'reasoningEffort');
  const defaultId = reasoning.defaultEffort ?? 'auto';
  const labels = { auto: 'Auto', none: 'None', minimal: 'Minimal', low: 'Low', medium: 'Medium',
    high: 'High', xhigh: 'Extra High', max: 'Max', ultra: 'Ultra' };
  const reasoningDescriptor = {
    id: 'reasoningEffort',
    label: 'Reasoning',
    type: 'select',
    currentValue: defaultId,
    options: ['auto', ...reasoning.efforts].map((id) => ({
      id,
      label: native?.options.find((entry) => entry.id === id)?.label ?? labels[id],
      ...(id === defaultId ? { isDefault: true } : {}),
    })),
  };
  return { ...model, capabilities: { ...capabilities, optionDescriptors: [
    reasoningDescriptor, ...descriptors.filter(({ id }) => id !== 'reasoningEffort'),
  ] } };
}

function t3Win7CodexTurnEffort(selection, reasoning) {
  const selected = getModelSelectionStringOptionValue(selection, 'reasoningEffort');
  if (!reasoning) return selected ?? codexDefaultReasoningEffortOverride(selection.model);
  // The loopback proxy resolves these values after Codex has applied its own effort defaults and aliases.
  if (selected === 'auto') return 't3-win7-auto';
  const effort = reasoning.efforts.includes(selected) ? selected : reasoning.defaultEffort;
  return effort === 'ultra' ? 't3-win7-ultra' : effort ?? 't3-win7-auto';
}

export function patchCodexModelSources(scratch) {
  const dist = join(scratch, 'apps/server/dist');
  function edit(name, replacements) {
    const path = join(dist, name);
    let source = readFileSync(path, 'utf8');
    for (const [before, after] of replacements) source = replaceOnce(source, before, after);
    writeFileSync(path, source);
  }

  edit('server-hANTJVk5.mjs', [
    ['function applyCodexModelCatalog(draft, catalog) {', `${t3Win7IsCodexProfile}\n${t3Win7UsesConfiguredCodexModels}\n${t3Win7CodexSourceModels}\n${t3Win7OfficialCodexModels}\n${t3Win7ReadCodexReasoning}\n${t3Win7ConfigureCodexReasoning}\n${t3Win7CodexTurnEffort}\nfunction applyCodexModelCatalog(draft, catalog) {`],
    ['const selectedEffort = getModelSelectionStringOptionValue(input.modelSelection, "reasoningEffort") ?? codexDefaultReasoningEffortOverride(input.modelSelection.model);',
      'const selectedEffort = t3Win7CodexTurnEffort(input.modelSelection, input.t3Win7ModelReasoning);'],
    ['cyberAccess: codexCyberAccess(models, turnInput.modelSelection.model),',
      'cyberAccess: codexCyberAccess(models, turnInput.modelSelection.model),\n\t\t\t\t\tt3Win7ModelReasoning: adapterOptions.t3Win7ModelReasoning?.get(turnInput.modelSelection.model),'],
    ['const continuationIdentity = codexContinuationIdentity(homeLayout);\n\t\tconst stampIdentity = withInstanceIdentity$1({',
      'const continuationIdentity = codexContinuationIdentity(homeLayout);\n\t\tconst t3Win7ModelReasoning = t3Win7ReadCodexReasoning(instanceId, config.homePath, processEnv.T3_WIN7_MODEL_REASONING_REVISION);\n\t\tconst stampIdentity = withInstanceIdentity$1({'],
    ['const continuationIdentity = codexContinuationIdentity(homeLayout);\n\t\tconst t3Win7ModelReasoning = t3Win7ReadCodexReasoning(instanceId, config.homePath, processEnv.T3_WIN7_MODEL_REASONING_REVISION);\n\t\tconst stampIdentity = withInstanceIdentity$1({\n\t\t\tinstanceId,\n\t\t\tdriverKind: DRIVER_KIND$5,\n\t\t\tdisplayName,',
      `const continuationIdentity = codexContinuationIdentity(homeLayout);
      const t3Win7ModelReasoning = t3Win7ReadCodexReasoning(instanceId, config.homePath, processEnv.T3_WIN7_MODEL_REASONING_REVISION);
      const t3Win7OfficialApi = processEnv.T3_WIN7_OFFICIAL_CONNECTION_MODE === 'api'
        || (!processEnv.T3_WIN7_OFFICIAL_CONNECTION_MODE && String(config.launchArgs).includes('t3win7_official_api'));
      const stampIdentity = withInstanceIdentity$1({
        instanceId,
        driverKind: DRIVER_KIND$5,
        displayName: instanceId === 'codex' && t3Win7UsesConfiguredCodexModels(instanceId, config.homePath)
          ? (t3Win7OfficialApi ? 'Official OpenAI API Key' : 'Official ChatGPT account') : displayName,`],
    ['models: suspend(() => snapshot.getSnapshot).pipe(map((value) => value.models)),\n\t\t\tcompatibility: installation.compatibility',
      'models: suspend(() => snapshot.getSnapshot).pipe(map((value) => value.models)),\n\t\t\tt3Win7ModelReasoning,\n\t\t\tcompatibility: installation.compatibility'],
    ['\t\tconst checkProvider = modelCatalog.refreshInBackground.pipe(andThen(zipWith(checkCodexProviderStatus(effectiveConfig, void 0, processEnv), currentCatalog, (draft, catalog) => stampIdentity(applyCodexModelCatalog(draft, catalog)),',
      `\t\tconst stampCatalog = (draft, catalog) => stampIdentity(t3Win7UsesConfiguredCodexModels(instanceId, config.homePath)
      ? {...draft, models: instanceId === "codex"
        ? t3Win7OfficialCodexModels(draft, config.customModels, processEnv.T3_WIN7_OFFICIAL_CONNECTION_REVISION, t3Win7OfficialApi)
        : t3Win7CodexSourceModels(draft.models, config.customModels)
          .map((model) => t3Win7ConfigureCodexReasoning(model, t3Win7ModelReasoning.get(model.slug)))}
      : applyCodexModelCatalog(draft, catalog));
\t\tconst checkProvider = modelCatalog.refreshInBackground.pipe(andThen(zipWith(checkCodexProviderStatus(effectiveConfig, void 0, processEnv), currentCatalog, stampCatalog,`],
    ['initialSnapshot: (settings) => zipWith(makePendingCodexProvider(settings.provider), currentCatalog, (draft, catalog) => stampIdentity(applyCodexModelCatalog(draft, catalog))),',
      'initialSnapshot: (settings) => zipWith(makePendingCodexProvider(settings.provider), currentCatalog, stampCatalog),'],
  ]);

  edit('client/assets/_chat.settings.providers-CMJUN38O.js', [
    ['for(let[e,t]of Object.entries(Be)){let n=t.driver,',
      `for(let[e,t]of Object.entries(Be)){if((${t3Win7IsCodexProfile})(e,t.driver)&&String(t.config.homePath).replaceAll("\\\\","/").toLowerCase().endsWith("/model-config/codex-homes/"+e))continue;let n=t.driver,`],
  ]);

  edit('client/assets/ProviderModelPicker-B7CXEIAV.js', [
    ['function We(e){', `${t3Win7IsCodexProfile}\n${t3Win7CodexDisplayGroup}\n${t3Win7CodexModelTabs}\nfunction We(e){`],
    ['let[L,R]=(0,Z.useState)(F),z=e.workspaceCwd??null,te=L===`favorites`?void 0:L,',
      'let[t3Win7Tab,R]=(0,Z.useState)(F),L=t3Win7CodexDisplayGroup(t3Win7Tab,a.find(entry=>entry.instanceId===t3Win7Tab)?.driverKind),z=e.workspaceCwd??null,te=L===`favorites`?void 0:L===`codex`&&t3Win7CodexDisplayGroup(e.activeInstanceId,a.find(entry=>entry.instanceId===e.activeInstanceId)?.driverKind)===L?e.activeInstanceId:L,'],
    ['[e.activeInstanceId]:[])),se=d(I)', '[t3Win7CodexDisplayGroup(e.activeInstanceId,a.find(entry=>entry.instanceId===e.activeInstanceId)?.driverKind)]:[])),se=d(I)'],
    ['instanceDisplayName:r.displayName,', 'instanceDisplayName:t===`codex`&&r.driverKind===`codex`?t3Win7T(r.snapshot?.displayName??r.displayName):r.displayName,'],
    ['Ce===null?e=L===`favorites`?e.filter(e=>W.has(y(e.instanceId,e.slug))):e.filter(e=>e.instanceId===L):(e=e.filter(e=>Y(e)),e=L===`favorites`?e.filter(e=>W.has(y(e.instanceId,e.slug))):e.filter(e=>e.instanceId===L)),',
      'if(Ce!==null)e=e.filter(Y);e=L===`favorites`?e.filter(e=>W.has(y(e.instanceId,e.slug))):e.filter(e=>t3Win7CodexDisplayGroup(e.instanceId,e.driverKind)===L);'],
    ['let Je=Ke,Ye=!$&&Je.length>0,', `const t3Win7CodexSources=Ke.filter(entry=>t3Win7CodexDisplayGroup(entry.instanceId,entry.driverKind)===\`codex\`);
const t3Win7SelectableCodex=t3Win7CodexSources.filter(entry=>Y(entry)&&(T(entry)||Oe?.has(entry.instanceId)));
let Je=t3Win7CodexModelTabs(Ke,entry=>t3Win7SelectableCodex.includes(entry));
if(t3Win7SelectableCodex.length>0){
  if(Ge?.has(\`codex\`))Ge=new Set([...Ge].filter(id=>id!==\`codex\`));
  if(t3Win7SelectableCodex.some(entry=>Oe?.has(entry.instanceId))&&!Oe?.has(\`codex\`))Oe=new Set([...(Oe??[]),\`codex\`]);
}else if(t3Win7CodexSources.length>0&&Ce!==null&&t3Win7CodexSources.every(entry=>!Y(entry))){
  Ge=new Set([...(Ge??[]),\`codex\`]);
}
let Ye=!$&&Je.length>0,`],
    ['e.isLegacy&&!t?He.add(e.instanceId):Ve(e.instanceId)', 'e.isLegacy&&!t?He.add(t3Win7CodexDisplayGroup(e.instanceId,e.driverKind)):Ve(t3Win7CodexDisplayGroup(e.instanceId,e.driverKind))'],
  ]);

  edit('client/assets/utils-CwRPUyFv.js', [
    ['function Y5(e,t,n,r,i){', `${t3Win7IsCodexProfile}\nfunction Y5(e,t,n,r,i){`],
    ['if(!a)return null;if(i?.preserveUnavailableSelection&&r&&q5(t,e).hiddenModels.includes(t3Win7ModelDeletionMarker(r)))return r;let o=J5(t,a,i?.preserveUnavailableSelection?r:null),s=oZ(a.driverKind,r,o);',
      'if(i?.preserveUnavailableSelection&&typeof r===`string`&&r.trim()&&(e===`codex`||t3Win7IsCodexProfile(e,a?.driverKind??`codex`)))return r;if(!a)return null;if(i?.preserveUnavailableSelection&&r&&q5(t,e).hiddenModels.includes(t3Win7ModelDeletionMarker(r)))return r;let o=J5(t,a,i?.preserveUnavailableSelection?r:null),s=t3Win7IsCodexProfile(e,a.driverKind)?o.find(model=>model.slug===r)?.slug:oZ(a.driverKind,r,o);'],
  ]);

  edit('client/assets/useTimelineFollow-LhvEtkdi.js', [
    ['function Vl(e){let t=e.candidateInstanceIds.find(e=>e!=null&&e!==ge.instanceId),n=',
      `${t3Win7IsCodexProfile}
function Vl(e){let t=e.candidateInstanceIds.find(e=>e!=null&&e!==ge.instanceId);
const scopedId=e.lockedProvider===\`codex\`?e.lockedInstanceId:t;
const scoped=e.entries.find(entry=>entry.instanceId===scopedId);
if((e.lockedProvider===\`codex\`&&scopedId===\`codex\`)||t3Win7IsCodexProfile(scopedId,scoped?.driverKind??e.lockedProvider??\`codex\`)){
  const selectedProviderEntry=scoped?.enabled&&scoped.isAvailable?scoped:void 0;
  const lockedContinuationGroupKey=e.lockedProvider?(scoped?.continuationGroupKey??\`t3-win7:missing:\`+scopedId):null;
  return {selectedProviderEntry,requestedInstanceId:scopedId,requestedDriverKind:\`codex\`,lockedContinuationGroupKey,unavailableProviderInstanceId:selectedProviderEntry?void 0:scopedId};
}
let n=`],
  ]);

  patchCodexSessionDetails(edit);
}
