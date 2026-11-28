import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const rowAsset = 'AddProviderInstanceDialog-tcLOmk1i.js';
const settingsAsset = '_chat.settings.providers-CMJUN38O.js';
const selectionAsset = 'utils-CwRPUyFv.js';

function replaceOnce(source, before, after) {
  const position = source.indexOf(before);
  if (position === -1 || source.includes(before, position + before.length)) {
    throw new Error(`T3 Agent model patch anchor mismatch: ${before}`);
  }
  return source.slice(0, position) + after + source.slice(position + before.length);
}

// The existing settings RPC persists IDs per Agent instance, including across provider refresh.
// Give deletion a separate marker so the ordinary visibility switch retains its behavior.
const deletionMarker = 'slug=>"t3-win7:deleted-model:"+slug';

function patchRows(source) {
  const replace = (before, after) => { source = replaceOnce(source, before, after); };
  // Only the bundled desktop's primary Codex uses the catalog managed on the Model Providers page.
  source = 'import{R as useWin7PrimaryEnvironmentId}from"./useSettings-vtBlhaew.js";\n' + source;
  replace('function Ai(e){let t=(0,Ut.c)(304)',
    'function Ai(e){const primary=useWin7PrimaryEnvironmentId();const managedModels=typeof globalThis.t3Win7ModelConfig==="function"&&primary!=null&&e.environmentId===primary&&e.instanceId==="codex"&&e.instance.driver==="codex";let t=(0,Ut.c)(305)');
  replace('let Qn;t[281]!==re', 'let Qn;t[304]!==managedModels||t[281]!==re');
  replace('Qn=i===void 0?null:', 'Qn=managedModels||i===void 0?null:');
  replace('t[295]=$e,t[296]=Qn', 't[295]=$e,t[296]=Qn,t[304]=managedModels');
  replace('N,P,I,L,R,z,B,te,ne;if(t[0]', `N,P,I,L,R,z,B,te,ne;
const t3Win7ModelDeletionMarker=${deletionMarker};
const t3Win7ReportedModels=i;
i=(0,Q.useMemo)(()=>i.filter(model=>!c.includes(t3Win7ModelDeletionMarker(model.slug))),[i,c]);
if(t[0]`);
  replace('let a=l.flatMap(r);N=Lr(', 'let a=l.filter(slug=>!z.has(t3Win7ModelDeletionMarker(slug))).flatMap(r);N=Lr(');
  replace('if(i.some(t=>!t.isCustom&&t.slug===e))', 'if(t3Win7ReportedModels.some(t=>!t.isCustom&&t.slug===e))');
  replace('t[30]!==i||t[31]!==d?', 't[30]!==t3Win7ReportedModels||t[31]!==d?');
  replace('t[30]=i,t[31]=d', 't[30]=t3Win7ReportedModels,t[31]=d');
  replace('C(!1),n&&t===w.current&&(ee.current=e,E(``),v(``),O(null),b(!1))',
    'C(!1),n&&await t3Win7RestoreModel(e),n&&t===w.current&&(ee.current=e,E(``),v(``),O(null),b(!1))');
  replace('const t3Win7ReportedModels=i;', `const t3Win7ReportedModels=i;
const t3Win7RestoreModel=Ve(async slug=>{
  if(!g)return;
  const marker=t3Win7ModelDeletionMarker(slug);
  if(c.includes(marker))await f(c.filter(model=>model!==marker&&model!==slug),[marker,slug]);
});`);
  replace('K=e=>{o&&(k===e&&(j.current+=1,A(null)),d(a.filter(t=>t.slug!==e)),h(u.filter(t=>t!==e)),p(l.filter(t=>t!==e)),O(null))}',
    `K=async({slug,isCustom})=>{
      if(isCustom){
        if(!o)return;
        if(!await d(a.filter(model=>model.slug!==slug)))return;
        if(k===slug){j.current+=1;A(null)}
      }else if(!g)return;
      if(g){
        const marker=t3Win7ModelDeletionMarker(slug);
        await f([...c,slug,marker],[slug,marker],slug);
      }
      O(null);
    }`);
  replace('let le=K,ue;', 'let le=Ve(K),ue;');
  replace('Se=Ve(le),Ce;', 'Se=le,Ce;');
  replace('t[34]!==o||t[35]!==a||t[36]!==k||t[37]!==l||t[38]!==u||t[39]!==d||t[40]!==p||t[41]!==h?',
    't[34]!==o||t[35]!==a||t[36]!==k||t[37]!==c||t[38]!==f||t[39]!==d||t[40]!==g?');
  replace('t[38]=u,t[39]=d,t[40]=p,t[41]=h,t[42]=K', 't[38]=f,t[39]=d,t[40]=g,t[42]=K');
  replace('t[36]=k,t[37]=l,t[38]=f', 't[36]=k,t[37]=c,t[38]=f');

  const removeStart = ',(0,$.jsxs)(z,{children:[(0,$.jsx)(E,{render:(0,$.jsx)(F,{size:`icon-micro`,variant:`ghost-muted`,disabled:!f,"aria-label":`Remove ${n.slug}`';
  const removeEnd = 'children:`Remove custom model`})]})';
  const start = source.indexOf(removeStart);
  const end = source.indexOf(removeEnd, start);
  if (start === -1 || end === -1) throw new Error('T3 custom model delete button anchor mismatch');
  replace(source.slice(start, end + removeEnd.length), '');
  replace('var Gr=(0,Q.memo)(function(e){let t=(0,Ut.c)(123)', 'var Gr=(0,Q.memo)(function(e){const t3Win7T=useT3Win7Locale();let t=(0,Ut.c)(127)');
  replace('let M;t[98]!==A||t[99]!==j?', 'let M;t[98]!==A||t[99]!==j||t[123]!==n||t[124]!==d||t[125]!==t3Win7T||t[126]!==_?');
  replace('children:[A,j]}),t[98]=A,t[99]=j,t[100]=M', `children:[
    (0,$.jsxs)(z,{children:[(0,$.jsx)(E,{render:(0,$.jsx)(F,{type:"button",size:"icon-micro",variant:"ghost-muted",disabled:n.isCustom?!f:!d,
      "aria-label":t3Win7T("Delete model {model}").replace("{model}",()=>n.name),onClick:()=>void _(n)}),
      children:(0,$.jsx)(w,{className:"size-3"})}),(0,$.jsx)(R,{side:"top",children:t3Win7T("Delete model")})]}),
    A,j
  ]}),t[98]=A,t[99]=j,t[123]=n,t[124]=d,t[125]=t3Win7T,t[126]=_,t[100]=M`);
  return source;
}

function patchSettings(source) {
  return replaceOnce(source,
    'X=(e,t)=>{let n=new Set(e);S.updateModelPreferences({setModelsHidden:t.map(e=>({provider:i,model:e,hidden:n.has(e)}))})}',
    `X=(e,t,deletedSlug)=>{
      const hidden=new Set(e);
      return S.updateModelPreferences({
        setModelsHidden:t.map(model=>({provider:i,model,hidden:hidden.has(model)})),
        ...(deletedSlug===undefined?{}:{setModelFavorites:[{provider:i,model:deletedSlug,favorite:false}]})
      });
    }`);
}

function patchSelection(source) {
  source = replaceOnce(source, 'function ert(e,t){let n=new Set(t.hiddenModels);return Ynt(e.filter(e=>e.isCustom||!n.has(e.slug))',
    `const t3Win7ModelDeletionMarker=${deletionMarker};function ert(e,t){let n=new Set(t.hiddenModels);return Ynt(e.filter(e=>!n.has(t3Win7ModelDeletionMarker(e.slug))&&(e.isCustom||!n.has(e.slug)))`);
  return replaceOnce(source, 'if(!a)return null;let o=J5(t,a,i?.preserveUnavailableSelection?r:null)',
    'if(!a)return null;if(i?.preserveUnavailableSelection&&r&&q5(t,e).hiddenModels.includes(t3Win7ModelDeletionMarker(r)))return r;let o=J5(t,a,i?.preserveUnavailableSelection?r:null)');
}

export function patchAgentModelRows(scratch) {
  const assets = join(scratch, 'apps', 'server', 'dist', 'client', 'assets');
  for (const [asset, patch] of [[rowAsset, patchRows], [settingsAsset, patchSettings], [selectionAsset, patchSelection]]) {
    const path = join(assets, asset);
    writeFileSync(path, patch(readFileSync(path, 'utf8')));
  }
}
