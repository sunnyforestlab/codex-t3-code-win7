import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { patchAppearanceBrowserWorktreesLocale } from './PatchAppearanceBrowserWorktreesLocale.mjs';
import { patchSettingsLocale } from './PatchSettingsLocale.mjs';

const main = 'main-fgzYaqEM.js';
const translations = {
  'Sources': '项目来源',
  'New project': '新建项目',
  'Local folder': '本地文件夹',
  'Git URL': 'Git 地址',
  'GitHub repository': 'GitHub 仓库',
  'Start a new Git repository from a name': '按名称创建 Git 仓库',
  'Browse a folder on disk': '浏览磁盘上的文件夹',
  'Clone from a remote URL': '从远程地址克隆',
  'Clone GitHub owner/repo': '克隆 GitHub owner/repo',
  'Setup Required': '需要设置',
  'Directories': '目录',
  'Navigate': '移动',
  'Select': '选择',
  'Add': '添加',
  'Create': '创建',
  'Search...': '搜索…',
  'Enter project path (e.g. ~/projects/my-app)': '输入项目路径（例如 ~/projects/my-app）',
  'Enter path (e.g. ~/projects/my-app)': '输入路径（例如 ~/projects/my-app）',
  'Open in File Explorer': '在文件资源管理器中打开',
  'Command palette': '命令面板',
  'What should we work on?': '想做些什么？',
  'Add a project to start your first thread.': '添加项目以开始第一个会话。',
  'Add a project, or start without one.': '添加项目或直接开始。',
  'Start without a project': '不选项目，直接开始',
  'Thinking': '思考中',
  'Thought': '已思考',
  'You': '你',
  'now': '刚刚',
  'Regenerating title': '正在重新生成标题',
  'Use {theme} light mode': '使用「{theme}」的浅色模式',
  'Use {theme} dark mode': '使用「{theme}」的深色模式',
  'Use for light mode only': '仅用于浅色模式',
  'Use for dark mode only': '仅用于深色模式',
  'Request': '等待处理',
  'Woke': '已恢复',
  'Failed': '失败',
  'Limited': '受限',
  'Toggle Sidebar': '切换侧边栏',
  'Working for ': '已运行 ',
  'Working...': '正在生成…',
  'Setting up worktree…': '正在准备工作树…',
  'Settled': '已处理',
  'Settle': '标记为已处理',
  'Send message': '发送消息',
  'Off': '关闭',
  'Notifications only': '仅通知',
  'Sound only': '仅声音',
  'Notifications with sound': '通知和声音',
  'Available': '可用',
  'Disabled': '已禁用',
  'Checking...': '正在检查…',
  'Checked just now': '刚刚检查',
  'Checked unavailable': '检查时间不可用',
  'Checked ': '已检查 · ',
  'Sign in to T3 Connect': '登录 T3 Connect',
  'Retry T3 Connect': '重试连接 T3 Connect',
};

const label = (source) => `T3Win7LocaleText(${JSON.stringify(source)})`;
const translated = (source) => `t3Win7T(${JSON.stringify(source)})`;

export function patchRemainingLocale(scratch) {
  const assets = join(scratch, 'apps/server/dist/client/assets');
  function edit(name, apply) {
    const path = join(assets, name);
    let source = readFileSync(path, 'utf8');
    function replace(before, after, count = 1) {
      if (source.split(before).length !== count + 1) throw new Error(`T3 locale anchor mismatch in ${name}: ${before}`);
      source = source.replaceAll(before, () => after);
    }
    apply(replace);
    if (name !== main && !name.startsWith('zh-')) {
      const existing = [...source.matchAll(/\bimport\{([^}]+)\}from["']\.\/main-fgzYaqEM\.js["']/g)]
        .flatMap((match) => match[1].split(',').map((specifier) => specifier.trim()));
      const imports = ['T3Win7LocaleText', 'useT3Win7Locale'].filter((identifier) =>
        source.includes(`${identifier}(`) && !existing.includes(identifier));
      if (imports.length) source = `import{${imports.join(',')}}from"./${main}";${source}`;
    }
    writeFileSync(path, source);
  }

  edit(main, (replace) => {
    replace('children:n.label})}):n.itemIndex', 'children:T3Win7LocaleText(n.label)})}):n.itemIndex');
    replace('className:`truncate`,dir:i,children:r', 'className:`truncate`,dir:i,children:n.value.startsWith(`action:add-project:`)||n.value===`action:new-project`?T3Win7LocaleText(r):r');
    replace('className:`min-w-0 text-muted-foreground/70 text-xs`,children:e.item.description', 'className:`min-w-0 text-muted-foreground/70 text-xs`,children:e.item.value.startsWith(`action:add-project:`)?T3Win7LocaleText(e.item.description):e.item.description', 2);
    replace('children:`Setup Required`', `children:${label('Setup Required')}`);
    replace('children:`Navigate`', `children:${label('Navigate')}`);
    replace('children:`Backspace`}),(0,Z.jsx)(`span`,{children:`Back`', `children:\`Backspace\`}),(0,Z.jsx)(\`span\`,{children:${label('Back')}`);
    replace('children:i})]}),t[25]=i,t[26]=w', 'children:T3Win7LocaleText(i)})]}),t[25]=i,t[26]=w');
    replace('children:p})]}),t[30]=p,t[31]=D', 'children:T3Win7LocaleText(p)})]}),t[30]=p,t[31]=D');
    replace('children:`Open in ${na}`', 'children:T3Win7LocaleText(`Open in ${na}`)');
    replace('"aria-label":`Command palette`,autoHighlight:ya', '"aria-label":t3Win7T("Command palette"),autoHighlight:ya');
    replace('let Ca;t[157]!==la||t[158]!==Fi', 'const localizedPlaceholder=t3Win7T(Fi);let Ca;t[157]!==la||t[158]!==localizedPlaceholder');
    replace('placeholder:Fi,"aria-describedby":xa,...Sa,onKeyDown:la},t[157]=la,t[158]=Fi', 'placeholder:localizedPlaceholder,"aria-describedby":xa,...Sa,onKeyDown:la},t[157]=la,t[158]=localizedPlaceholder');
    replace('let r;t[5]===e.label?r=t[6]:(r=(0,Z.jsx)(`span`,{children:e.label})', 'let r;t[5]===e.label?r=t[6]:(r=(0,Z.jsx)(`span`,{children:T3Win7LocaleText(e.label)})');
    replace('accessory:l,children:e.label', 'accessory:l,children:T3Win7LocaleText(e.label)');
    replace('className:`size-3`}),`Settle`', `className:\`size-3\`}),${label('Settle')}`);
    replace('className:`size-3.5`}),`Settle`', `className:\`size-3.5\`}),${label('Settle')}`);
    replace('children:`Sign in to T3 Connect`', `children:${label('Sign in to T3 Connect')}`);
    replace('children:`Regenerating title`', `children:${label('Regenerating title')}`, 2);
    replace('className:`size-3`}),De.label]}', 'className:`size-3`}),T3Win7LocaleText(De.label)]}');
    replace('role:`status`,children:De.label', 'role:`status`,children:T3Win7LocaleText(De.label)');
    replace('className:`size-4`}),De.label,ye===', 'className:`size-4`}),T3Win7LocaleText(De.label),ye===');
    replace('function J2(e){let t=(0,Q.c)(11),{label:n,activeModes:r,onSelectMode:i,previews:a}=e,o;if(t[0]!==r||t[1]!==n||t[2]!==i||t[3]!==a){let e;t[5]!==r||t[6]!==n||t[7]!==i?',
      'function J2(e){const translate=useT3Win7Locale();let t=(0,Q.c)(13),{label:n,activeModes:r,onSelectMode:i,previews:a}=e,o;if(t[11]!==translate||t[0]!==r||t[1]!==n||t[2]!==i||t[3]!==a){let e;t[12]!==translate||t[5]!==r||t[6]!==n||t[7]!==i?');
    replace('"aria-label":`Use ${n} ${t} mode`', '"aria-label":translate(t===`light`?"Use {theme} light mode":"Use {theme} dark mode").replace("{theme}",()=>n)');
    replace('children:t===`light`?`Use for light mode only`:`Use for dark mode only`',
      'children:translate(t===`light`?"Use for light mode only":"Use for dark mode only")');
    replace('t[8]=e):e=t[8],o=a.map(e),t[0]=r,t[1]=n,t[2]=i,t[3]=a,t[4]=o',
      't[8]=e,t[12]=translate):e=t[8],o=a.map(e),t[0]=r,t[1]=n,t[2]=i,t[3]=a,t[4]=o,t[11]=translate');
    replace('function uV(e){let t=(0,Q.c)(3),n=LN(),r;return t[0]!==n||t[1]!==e.timestamp?(r=e.timestamp===null?null:lV(Jd(e.timestamp,Date.parse(`${n}:00.000Z`))),t[0]=n,t[1]=e.timestamp,t[2]=r):r=t[2],r}',
      'function uV(e){const t=useT3Win7Locale(),n=LN();if(e.timestamp===null)return null;const value=lV(Jd(e.timestamp,Date.parse(`${n}:00.000Z`)));return value===`now`?t(value):value}');
  });

  edit('NoProjectsHero-CphUbPc8.js', (replace) => {
    replace('children:`What should we work on?`', `children:${label('What should we work on?')}`);
    replace('children:E}),e[6]=E', 'children:T3Win7LocaleText(E)}),e[6]=E');
    for (const caption of ['Add project', 'Start without a project']) {
      replace('}),`' + caption + '`]}', `}),${label(caption)}]}`);
    }
  });

  edit('sidebar-CS_nclfl.js', (replace) => {
    replace('className:`sr-only`,children:`Toggle Sidebar`', `className:\`sr-only\`,children:${label('Toggle Sidebar')}`);
  });
  edit('_chat-DP8lnLFE.js', (replace) => {
    const breadcrumb = 'const t3Win7T=useT3Win7Locale();let t=(0,Q.c)(82),{activeThreadEnvironmentId:n,activeThreadId:r,activeThreadTitle:i,';
    replace(breadcrumb, breadcrumb.replace('activeThreadTitle:i,', 'activeThreadTitle:rawTitle,'));
    replace('parentThreadLink:c,onOpenThread:l,rightPanelOpen:u,onNewThreadInProject:d,onOpenProjectSettings:f,onFindInThread:p}=e,m=',
      'parentThreadLink:c,onOpenThread:l,rightPanelOpen:u,onNewThreadInProject:d,onOpenProjectSettings:f,onFindInThread:p}=e,i=!o&&rawTitle===`New thread`?t3Win7T(rawTitle):rawTitle,m=');
    replace('`Open composer to compact and send`:`Send message`,Do=', '`Open composer to compact and send`:t3Win7T("Send message"),Do=');
  });
  edit('useTimelineFollow-LhvEtkdi.js', (replace) => {
    replace('(0,$.jsx)(mg,{children:`You`})', `(0,$.jsx)(mg,{children:${label('You')}})`);
    replace('children:T?M:w.guestName===void 0?`You`:', `children:T?M:w.guestName===void 0?${label('You')}:`);
    replace('c=i?`Setting up worktree…`:o?', `c=i?${label('Setting up worktree…')}:o?`);
    replace('children:[`Working for `,', `children:[${label('Working for ')},`);
    replace('}):`Working...`,t[0]=o', `}):${label('Working...')},t[0]=o`);
    replace('className:v,children:n}),t[13]=n', 'className:v,children:T3Win7LocaleText(n)}),t[13]=n');
  });
  edit('SettingsPanels-C-TkVbjc.js', (replace) => {
    replace('"aria-label":`Thread notifications`,children:(0,Q.jsx)(be,{children:u})', '"aria-label":t3Win7T("Thread notifications"),children:(0,Q.jsx)(be,{children:T3Win7LocaleText(u)})');
    replace('let u=jt[t],d;e[3]===u?d=e[4]', 'const t3Win7T=useT3Win7Locale();let u=jt[t],d;e[3]===u&&e[14]===t3Win7T?d=e[4]');
    replace('e[3]=u,e[4]=d);let f;', 'e[3]=u,e[4]=d,e[14]=t3Win7T);let f;');
    replace('function $r(){let e=(0,$.c)(14)', 'function $r(){let e=(0,$.c)(15)');
    replace('{...s,description:c,control:p}', `{...s,title:${label('Thread notifications')},description:c,control:p}`);
    replace('value:t,children:n},t)}function ti', 'value:t,children:T3Win7LocaleText(n)},t)}function ti');
  });
  edit('_chat.settings.providers-CMJUN38O.js', (replace) => {
    replace('children:`Checked unavailable`', `children:${label('Checked unavailable')}`);
    replace('children:[`Checked `,', `children:[${label('Checked ')},`, 2);
    replace('children:[T3Win7LocaleText("Checked "),a.value]', 'children:a.value===`just now`?T3Win7LocaleText("Checked just now"):[T3Win7LocaleText("Checked "),a.value]');
  });
  edit('AddProviderInstanceDialog-tcLOmk1i.js', (replace) => {
    replace('children:_e.headline', 'children:T3Win7LocaleText(_e.headline)');
    replace('children:p.headline', 'children:T3Win7LocaleText(p.headline)');
    replace('children:`Checking...`', `children:${label('Checking...')}`);
  });
  edit('T3ConnectSidebarSignIn-dmlJG9Lv.js', (replace) => {
    replace('children:`Sign in to T3 Connect`', `children:${label('Sign in to T3 Connect')}`);
    replace('children:`Retry T3 Connect`', `children:${label('Retry T3 Connect')}`);
  });
  edit('zh-P9d3p48U.js', (replace) => {
    replace('`Working 分区`', '`进行中分区`');
    replace('`将进行中和监控中的会话收进 Working 分区。需要你处理时，它们会回到收件箱顶部。Labs 中的 boring sidebar 没有 Working 分区。`',
      '`将运行中和监控中的会话收进进行中分区。需要你处理时，它们会回到收件箱顶部。实验功能中的简洁侧边栏没有进行中分区。`');
    replace('T3 Code 打开期间', 'Codex T3 Win 7 打开期间');
    const catalog = Object.fromEntries(Object.entries(translations).map(([key, value]) => [`t3-win7:${key}`, value]));
    replace(';export{', `;Object.assign(T,${JSON.stringify(catalog)});export{`);
  });
  patchSettingsLocale(assets);
  patchAppearanceBrowserWorktreesLocale(assets);
}
