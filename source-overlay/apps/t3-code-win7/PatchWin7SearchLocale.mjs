import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const messages = {
  'Project Search: Toggle': '切换项目搜索',
  'Search project contents': '搜索项目内容',
  'Go to file': '转到文件',
  'Open settings': '打开设置',
  'Search commands, projects, and threads...': '搜索命令、项目和会话…',
  'Change theme': '切换主题',
  'No project': '无项目',
  Actions: '命令',
  Browser: '浏览器',
  Keybindings: '快捷键',
  'New thread in ': '新建会话 · ',
  'New thread in...': '选择项目新建会话…',
  'New thread without a project': '新建无项目会话',
  'Triage an issue': '排查问题',
  'An agent investigates a T3 Code problem and helps file an issue': '由 Agent 排查 T3 Code 问题并协助提交报告',
  'Search in {project}': '在 {project} 中搜索',
  'Search file contents in {project}': '搜索 {project} 中的文件内容',
  'Checking file access…': '正在检查文件访问权限…',
  'No results found.': '没有找到结果。',
  'Type to search across your project.': '输入关键词以搜索项目内容。',
  'Invalid regular expression': '正则表达式无效',
  'Match case': '区分大小写',
  'Match whole word': '全词匹配',
  'Use regular expression': '使用正则表达式',
  'No matching actions.': '没有匹配的命令。',
  'No matching commands, projects, or threads.': '没有匹配的命令、项目或会话。',
};

export function patchWin7SearchLocale(scratch) {
  const assets = join(scratch, 'apps/server/dist/client/assets');
  function edit(name, edits) {
    const path = join(assets, name);
    let source = readFileSync(path, 'utf8');
    for (const [before, after] of edits) {
      if (source.split(before).length !== 2) throw new Error(`T3 search locale anchor mismatch in ${name}: ${before}`);
      source = source.replace(before, () => after);
    }
    writeFileSync(path, source);
  }

  edit('settingsSearch-DjR_uMu-.js', [
    ['function Oa(e,t){', 'function Oa(e,t,translate=label=>label){'],
    ['Q(e.command).toLowerCase().includes(n)||e.key', 'Q(e.command).toLowerCase().includes(n)||translate(Q(e.command)).toLowerCase().includes(n)||e.key'],
  ]);
  edit('_chat.settings.keybindings-Cn367i8-.js', [
    ['function ft(){let e=(0,G.c)(74)', 'function ft(){const translateCommand=useT3Win7Locale();let e=(0,G.c)(75)'],
    ['if(e[9]!==z||e[10]!==T){let t=me(z,T);', 'if(e[74]!==translateCommand||e[9]!==z||e[10]!==T){let t=me(z,T,translateCommand);e[74]=translateCommand;'],
    ['children:[i,a]}),t[5]=i,t[6]=a,t[7]=o', 'children:[T3Win7LocaleText(i),a]}),t[5]=i,t[6]=a,t[7]=o'],
    ['className:`truncate`,children:U(e)', 'className:`truncate`,children:T3Win7LocaleText(U(e))'],
  ]);

  edit('main-fgzYaqEM.js', [
    ['function $2(){let e=(0,Q.c)(38)', 'function $2(){const t3Win7ThemeTitle=useT3Win7Locale()("Change theme");let e=(0,Q.c)(39)'],
    ['let p;e[18]===f?p=e[19]:(p={kind:`submenu`,value:`action:change-theme`,searchTerms:l,title:`Change theme`,icon:u,addonIcon:d,shortcutCommand:`theme.select`,groups:[{value:`themes`,label:`Change theme`,items:f}]},e[18]=f,e[19]=p)',
      'let p;e[18]===f&&e[38]===t3Win7ThemeTitle?p=e[19]:(p={kind:`submenu`,value:`action:change-theme`,searchTerms:l,title:t3Win7ThemeTitle,icon:u,addonIcon:d,shortcutCommand:`theme.select`,groups:[{value:`themes`,label:t3Win7ThemeTitle,items:f}]},e[18]=f,e[19]=p,e[38]=t3Win7ThemeTitle)'],
    ['function x6(e){switch(e?.kind)', 'function x6(e,translate){switch(e?.kind)'],
    ['groups:[{value:`themes`,label:`Change theme`,items:[]}]}', 'groups:[{value:`themes`,label:translate("Change theme"),items:[]}]}'],
    ['let t=e.initialContext?null:x6(e.openIntent);', 'let t=e.initialContext?null:x6(e.openIntent,t3Win7T);'],
    ['searchTerms:[`no project`,`without project`,`none`],title:`No project`,icon:c', 'searchTerms:[`no project`,`without project`,`none`],title:t3Win7T("No project"),icon:c'],
    ['children:[`New thread in `,(0,Z.jsx)(`span`,{className:`font-semibold`,children:e})]',
      'children:[T3Win7LocaleText("New thread in "),(0,Z.jsx)(`span`,{className:`font-semibold`,children:e})]'],
    ['title:`New thread in...`,icon:n,addonIcon:r', 'title:t3Win7T(`New thread in...`),icon:n,addonIcon:r'],
    ['title:`New thread without a project`,icon:e', 'title:t3Win7T(`New thread without a project`),icon:e'],
    ['title:`Triage an issue`,description:`An agent investigates a T3 Code problem and helps file an issue`',
      'title:t3Win7T(`Triage an issue`),description:t3Win7T(`An agent investigates a T3 Code problem and helps file an issue`)'],
    ['searchTerms:[`search project`,`find in files`,`grep`,`content search`,`text search`],title:`Search project contents`',
      'searchTerms:[`Search project contents`,`search project`,`find in files`,`grep`,`content search`,`text search`,t3Win7T(`Project Search: Toggle`)],title:t3Win7T(`Search project contents`)'],
    ['searchTerms:[`go to file`,`open file`,`file picker`,`find file`,`quick open`],title:`Go to file`',
      'searchTerms:[`go to file`,`open file`,`file picker`,`find file`,`quick open`],title:t3Win7T(`Go to file`)'],
    ['searchTerms:[`settings`,`preferences`,`configuration`,`keybindings`],title:`Open settings`',
      'searchTerms:[`open settings`,`settings`,`preferences`,`configuration`,`keybindings`],title:t3Win7T(`Open settings`)'],
    ['className:`py-10 text-center text-sm text-muted-foreground`,children:n}),t[0]=n,t[1]=r),r}function r2',
      'className:`py-10 text-center text-sm text-muted-foreground`,children:T3Win7LocaleText(n)}),t[0]=n,t[1]=r),r}function r2'],
    ['searchTerms:[e.title,label,title,translated,...e.searchTerms??[]]',
      'searchTerms:[e.title,label,title,translated,...(e.searchTerms??[]),...(e.searchTerms??[]).map(t3Win7T)]'],
    // The native event can report key 229 or clear isComposing before a candidate's Enter reaches React.
    ['function D6(e){const t3Win7T=useT3Win7Locale();',
      'function D6(e){const composition=(0,X.useRef)({active:false,recentlyEnded:false});const t3Win7T=useT3Win7Locale();'],
    ['la=function(e){if(e.key===`Enter`&&(e.nativeEvent.isComposing||e.keyCode===229)){e.preventBaseUIHandler?.();return}',
      'la=function(e){if(composition.current.active||e.nativeEvent.isComposing||e.keyCode===229||e.key===`Enter`&&composition.current.recentlyEnded){e.preventBaseUIHandler?.();e.stopPropagation();return}if(e.key===`Enter`&&(w!==O||e.currentTarget.value!==w)){e.preventBaseUIHandler?.();e.preventDefault();e.stopPropagation();return}'],
    ['...Sa,onKeyDown:la},t[157]=la',
      '...Sa,onCompositionStart:()=>{composition.current={active:true,recentlyEnded:false}},onCompositionEnd:event=>{const input=event.currentTarget;const ended={active:false,recentlyEnded:true};composition.current=ended;setTimeout(()=>{ended.recentlyEnded=false},0);if(input.value!==w)$n(input.value,input)},onKeyDown:la},t[157]=la'],
    ['let Ni=Np(Mi),Pi=!q&&!Ut&&at===null,Fi=',
      'let Ni=Np(Mi),Pi=!q&&!Ut&&at===null;const visibleSelection=w!==O?null:Ni.itemValues.includes(j)?j:Pi?Ni.itemValues[0]??null:null;let Fi='],
    ['t[185]!==j||t[186]!==A||t[187]!==He', 't[185]!==visibleSelection||t[186]!==A||t[187]!==He'],
    ['rows:Ni.rows,listRef:N,highlightedItemValue:j,isActionsOnly:A', 'rows:Ni.rows,listRef:N,highlightedItemValue:visibleSelection,isActionsOnly:A'],
    ['t[185]=j,t[186]=A,t[187]=He', 't[185]=visibleSelection,t[186]=A,t[187]=He'],
    ['let t=_p(Mi,j??a??null);t&&(e.preventBaseUIHandler?.(),e.preventDefault(),e.stopPropagation(),ua(t))',
      'let t=_p(Mi,visibleSelection);e.preventBaseUIHandler?.(),e.preventDefault(),e.stopPropagation(),t&&ua(t)'],
    ['function u6(e){let t=(0,Q.c)(71)', 'function u6(e){const translateSearch=useT3Win7Locale();let t=(0,Q.c)(72)'],
    ['t[7]!==y||t[8]!==s||t[9]!==b', 't[71]!==translateSearch||t[7]!==y||t[8]!==s||t[9]!==b'],
    ['t[7]=y,t[8]=s,t[9]=b,t[10]=e', 't[71]=translateSearch,t[7]=y,t[8]=s,t[9]=b,t[10]=e'],
    ['V=`Search in ${n.projectName}`', 'V=translateSearch("Search in {project}").replace("{project}",()=>n.projectName)'],
    ['"aria-label":`Search file contents in ${n.projectName}`,escapeLabel:', '"aria-label":translateSearch("Search file contents in {project}").replace("{project}",()=>n.projectName),escapeLabel:'],
    ['function s6(e){let t=(0,Q.c)(15),n;t[0]!==e.active||t[1]!==e.disabled||t[2]!==e.label||t[3]!==e.onClick?(n=(0,Z.jsx)(um,{"aria-label":e.label,disabled:e.disabled,pressed:e.active,size:`segmented`,variant:`segmented`,onClick:e.onClick}),t[0]=e.active,t[1]=e.disabled,t[2]=e.label',
      'function s6(e){const label=useT3Win7Locale()(e.label);let t=(0,Q.c)(15),n;t[0]!==e.active||t[1]!==e.disabled||t[2]!==label||t[3]!==e.onClick?(n=(0,Z.jsx)(um,{"aria-label":label,disabled:e.disabled,pressed:e.active,size:`segmented`,variant:`segmented`,onClick:e.onClick}),t[0]=e.active,t[1]=e.disabled,t[2]=label'],
    ['t[10]===e.label?a=t[11]:(a=(0,Z.jsx)(qn,{side:`top`,children:e.label}),t[10]=e.label,t[11]=a)',
      't[10]===label?a=t[11]:(a=(0,Z.jsx)(qn,{side:`top`,children:label}),t[10]=label,t[11]=a)'],
    ['children:v.isCheckingAccess?`Checking file access…`:v.canReadFiles?v.hasQuery&&!v.isPending&&!v.error?`No results found.`:`Type to search across your project.`:v.error',
      'children:T3Win7LocaleText(v.isCheckingAccess?`Checking file access…`:v.canReadFiles?v.hasQuery&&!v.isPending&&!v.error?`No results found.`:`Type to search across your project.`:v.error)'],
    ['children:`Invalid regular expression`', 'children:T3Win7LocaleText("Invalid regular expression")'],
  ]);

  // SettingsSidebarNav already uses the locale-aware translator for its index and result rows.
  const catalog = Object.fromEntries(Object.entries(messages).map(([source, translation]) => [`t3-win7:${source}`, translation]));
  edit('zh-P9d3p48U.js', [[';export{', `;Object.assign(T,${JSON.stringify(catalog)});export{`]]);
}
