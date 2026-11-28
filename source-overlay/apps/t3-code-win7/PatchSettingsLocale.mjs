import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const main = 'main-fgzYaqEM.js';
const zh = 'zh-P9d3p48U.js';
const chat = '_chat-DP8lnLFE.js';
const models = 'AddProviderInstanceDialog-tcLOmk1i.js';
const layout = 'settingsLayout-D9_N_FEf.js';

const text = (source) => `T3Win7LocaleText(${JSON.stringify(source)})`;
const t = (source) => `t3Win7T(${JSON.stringify(source)})`;

const messages = {
  'Rich text composer': '富文本输入框',
  'Show formatted Markdown as you type.': '输入时显示格式化的 Markdown。',
  'Send shortcut': '发送快捷键',
  'Choose when Enter sends a prompt or inserts a new line': '选择按 Enter 时发送消息还是换行。',
  'Show skills in slash menu': '在斜杠菜单中显示技能',
  'Also include skills in the / command menu. Skills always appear when you type $.': '在 / 命令菜单中也显示技能。输入 $ 时始终显示技能。',
  'Follow-up behavior': '后续消息处理方式',
  'Queue': '排队',
  'Steer': '引导当前回合',
  'Tool calls in chat': '聊天中的工具调用',
  'Hide the commands, edits, and searches agents run. Hide successful keeps failures. Zen shows only final answers. Approvals, questions, and errors always show.': '可隐藏 Agent 执行的命令、编辑和搜索。「隐藏成功项」保留失败项。「专注模式」仅显示最终回复。审批、提问和错误始终显示。',
  'Show all': '全部显示',
  'Hide successful': '隐藏成功项',
  'Hide all': '全部隐藏',
  'Zen': '专注模式',
  'Screen reader announcements': '屏幕阅读器播报',
  'Screen reader window title': '屏幕阅读器窗口标题',
  'Status only': '仅状态',
  'Status and messages': '状态和消息',
  'Everything': '全部',
  'What a screen reader hears from the open thread: a turn starting, needing you, and ending. Status and messages adds what the agent writes before its last message. Everything adds each step.': '播报打开会话中的回合开始、需要操作和结束状态。「状态和消息」还会播报 Agent 在最终回复前发送的消息。「全部」会播报每个步骤。',
  "Start the window title with the thread's status, like Needs approval, and its name, so screen readers read them first when you switch apps. Taskbars, shared screens, and time trackers see it too.": '在窗口标题开头显示会话状态（如「等待审批」）和名称，方便切换应用时先听到这些信息。任务栏、共享屏幕和时间记录工具也会看到这些信息。',
  'Diff colors': '差异配色',
  'Red & green (default)': '红色和绿色（默认）',
  'Blue & orange': '蓝色和橙色',
  'Choose colors for additions and deletions, including change counts.': '设置新增和删除的颜色，包括变更计数的颜色。',
  'Diff layout': '差异布局',
  'Show diffs stacked or side by side. The toggle in the diff toolbar changes this too.': '上下或并排显示差异。也可用差异工具栏中的按钮切换。',
  'Hide whitespace changes by default': '默认隐藏空白字符变更',
  'Set whether the diff panel ignores whitespace-only edits by default.': '设置差异面板是否默认忽略仅涉及空白字符的修改。',
  'Default diff file state': '差异文件的默认展开状态',
  'Expanded': '展开',
  'Collapsed': '折叠',
  "Start with files expanded or collapsed when opening diffs or a pull request's Code tab.": '打开差异或拉取请求的代码页时，默认展开或折叠文件。',
  'Open pull requests and changes panels proactively': '自动打开拉取请求和变更面板',
  'Open linked pull requests first. Otherwise, open Changes for edits to at least 3 files or 50 lines.': '优先打开关联的拉取请求。否则，在至少修改 3 个文件或 50 行时打开变更面板。',
  'Add project base directory': '添加项目的基础目录',
  'Clones go to github.com/owner/repo under the folder above, like ghq.': '克隆时在上方目录下按 github.com/owner/repo 创建目录，类似 ghq。',
  'Keep awake while agents work': 'Agent 工作时保持唤醒',
  'Stop the computer from going to sleep while agents are working, and let it sleep once they finish. Closing a laptop lid still puts it to sleep.': 'Agent 工作期间阻止电脑休眠，完成后恢复。合上笔记本电脑仍会休眠。',
  'Auto-settle': '自动收起会话',
  'Usage limits': '用量限制',
  'Text generation model': '文本生成模型',
  'No text generation providers available.': '没有可用的文本生成供应商。',
  'Connect an environment to choose its text generation model.': '连接环境后即可选择其文本生成模型。',
  'For thread titles and other generated text. Source control has its own setting. Text generators from Providers also appear here.': '用于生成会话标题等文本。源代码管理有单独的设置。Agent 实例中配置的文本生成器也会显示在这里。',
  'Check provider versions': '检查 Agent 版本',
  'Check installed provider CLIs for newer available versions and fetch model catalog updates. When off, new models may not appear.': '检查已安装的 Agent CLI 是否有新版本，同时更新模型列表。关闭后可能看不到新模型。',
  'Refresh remote branch status in the background.': '在后台刷新远程分支状态。',
  'Provider health interval': 'Agent 状态检查间隔',
  'Refresh provider availability, versions, and auth state. Model catalog updates follow Provider update checks.': '刷新 Agent 的可用性、版本和登录状态。模型列表根据 Agent 更新检查同步。',
  'Refresh provider availability, installed versions, and sign-in status.': '刷新 Agent 的可用性、已安装版本和登录状态。',
  'Host power monitor': '主机电源监控',
  'Poll host power state while clients are active.': '客户端活跃时定期检查主机电源状态。',
  'Idle host monitor': '空闲主机监控',
  'Poll host power state when no foreground client is active.': '前台没有活跃客户端时定期检查主机电源状态。',
  'Shared policy': '共享策略',
  'Shared background policy': '共享后台策略',
  'Background Activity': '后台活动',
  'Background activity profile': '后台活动方案',
  'Configure advanced background activity': '配置高级后台活动',
  'Configure background activity': '配置后台活动',
  'Controls whether background work may run after a subscribed interval fires.': '控制设定间隔到期后是否允许后台任务运行。',
  'Tune the shared power policy and the background intervals that feed it.': '设置共享电源策略及各后台任务的运行间隔。',
  'This shared policy gates background work such as Git refreshes and provider health probes after their individual intervals elapse.': 'Git 刷新、Agent 状态检查等后台任务各自到期后，由此共享策略决定是否运行。',
  'Version': '版本',
  'Preferences': '偏好设置',
  'More': '更多',
  'Labs': '实验功能',
  'Copy version': '复制版本号',
  'Could not copy version': '无法复制版本号',
  'Current version of the application.': '应用的当前版本。',
  'App': '应用',
  't3 command': 't3 命令',
  "Run T3 Code's CLI as `t3` from any terminal.": '在任意终端运行 t3 命令以使用 T3 Code CLI。',
  'Add to PATH': '添加到 PATH',
  'Install': '安装',
  'Remove': '移除',
  'iPhone and iPad': 'iPhone 和 iPad',
  'Mobile app': '移动应用',
  'Welcome page': '欢迎页',
  'Privacy policy': '隐私政策',
  'Open source licenses': '开源许可证',
  'How we handle your data, including the anonymous usage data T3 Code collects.': '了解我们如何处理数据，包括 T3 Code 收集的匿名使用数据。',
  'Connect to your server from your phone or tablet.': '用手机或平板连接服务器。',
  'Scan with your phone camera.': '使用手机相机扫码。',
  'See your agents, import projects, and set up your phone.': '查看 Agent、导入项目和设置手机。',
  'Notices for dependencies, assets, and optional tools used by T3 Code.': 'T3 Code 使用的依赖项、资源和可选工具的许可声明。',
  'Legal': '法律信息',
  'Open': '打开',
  'View policy': '查看政策',
  'Settings breadcrumb': '设置导航路径',
  'Reset to inherited value': '恢复继承的值',
  'Background policy details': '后台策略详情',
  'Setting not saved': '设置未保存',
  'Same on all machines': '在所有设备上相同',
  'Default permissions': '默认权限',
  'Default workspace': '默认工作区',
  'No providers available': '没有可用的 Agent 实例',
  "Used for new threads when the default model's provider is out of usage.": '默认模型的供应商用量耗尽时，新会话会使用此模型。',
  'Automatically pull': '自动拉取',
  'Default automatic pull': '默认自动拉取',
  'Reset automatic pull to off': '恢复为关闭自动拉取',
  'Default pull request merge method': '拉取请求的默认合并方式',
  'Last selected': '上次选择',
  'Reset to last selected': '恢复上次选择',
  'Worktree submodules': '工作树子模块',
  'Remove agent credits when merging': '合并时移除 Agent 署名',
  'Keep agent credits': '保留 Agent 署名',
  'Remove recognized agent credit lines from merge and squash messages on hosts that support it, keeping human co-authors. Includes auto-merge. Excludes merge queues, stack merges, and existing commits.': '在支持的托管平台上，从合并或压缩合并的提交消息中移除可识别的 Agent 署名，保留人类共同作者。适用于自动合并，合并队列、堆叠合并和已有提交除外。',
  'Choose an agent': '选择 Agent',
  'Provider instance added': '已添加 Agent 实例',
  'Could not add provider instance': '无法添加 Agent 实例',
  'Could not update provider instance': '无法保存 Agent 实例',
  'Could not delete provider instance': '无法删除 Agent 实例',
  'Could not reset provider instance': '无法重置 Agent 实例',
  'Provider deleted, but managed files remain': '已删除 Agent 实例，托管文件仍保留',
  'More providers': '更多 Agent',
  'Provider default': '供应商默认设置',
  'Sign-in method': '登录方式',
  'Open browser': '打开浏览器',
  'Open docs': '打开文档',
  'Copy sign-in link': '复制登录链接',
  'Cancel sign-in': '取消登录',
  'Loading sign-in terminal…': '正在加载登录终端…',
  'Reconnect ChatGPT': '重新连接 ChatGPT',
  'Continue with ChatGPT': '使用 ChatGPT 继续',
  'Use a different account': '使用其他账号',
  'Use existing CLI': '使用现有 CLI',
  'More info': '更多信息',
  'Finish later': '稍后完成',
  'Shown in the provider list and model picker.': '显示在 Agent 实例列表和模型选择器中。',
  'Shown in the provider list.': '显示在 Agent 实例列表中。',
  'Optional marker shown in the picker.': '在选择器中显示的可选标记。',
  'This driver has no required configuration. You can add the instance now.': '此驱动没有必填配置。现在即可添加实例。',
  'Preparing managed setup.': '正在准备托管配置。',
  'Preparing sign-in.': '正在准备登录。',
  'If sign-in doesn\'t return to T3 Code, paste the URL from the final localhost page.': '若登录后未返回 T3 Code，请粘贴最终 localhost 页面的网址。',
  'Open sign-in page': '打开登录页面',
  'ChatGPT account': 'ChatGPT 账号',
  'ChatGPT account to connect': '要连接的 ChatGPT 账号',
  'ChatGPT sign-in redirect URL': 'ChatGPT 登录重定向网址',
  'Paste the URL from the sign-in tab': '粘贴登录标签页中的网址',
  'Other ways to connect': '其他连接方式',
  'Account name': '账号名称',
  'Change account': '更换账号',
  'Disconnect': '断开连接',
  'Binary path': '可执行文件路径',
  'Codex binary path': 'Codex 可执行文件路径',
  'CODEX_HOME path': 'CODEX_HOME 路径',
  'Codex home path': 'Codex 主目录路径',
  'Shared Codex config, sessions, and state.': '共享的 Codex 配置、会话和状态。',
  'Codex runtime': 'Codex 运行时',
  'Codex setup': 'Codex 设置',
  'Selected by T3 Code.': '由 T3 Code 选择。',
  'Unavailable': '不可用',
  'Loading…': '正在加载…',
  'Connecting…': '正在连接…',
  'Searching the registry...': '正在搜索注册表…',
  'No compatible agents found': '未找到兼容的 Agent',
  'Try a broader search.': '试试扩大搜索范围。',
  'Search agents…': '搜索 Agent…',
  'Search ACP Registry': '搜索 ACP Registry',
  'Enter manually': '手动输入',
  'Local ACP command': '本地 ACP 命令',
  'Model preferences and custom models are saved on the selected environment and shared across connected devices.': '模型偏好和自定义模型保存在所选环境中，在已连接的设备间共享。',
  'Filter models': '筛选模型',
  'Enable all': '全部启用',
  'Disable all': '全部停用',
  'Add custom model': '添加自定义模型',
  'No models reported for this provider yet.': '此供应商尚未返回模型。',
  'Fast mode': '快速模式',
  'No reasoning': '无推理',
  'Move up': '上移',
  'Move down': '下移',
  'Move {model} up': '上移 {model}',
  'Move {model} down': '下移 {model}',
  'Edit name and options': '编辑名称和选项',
  'Options shown in the composer': '输入框中显示的选项',
  'Copy options from a built-in model': '从内置模型复制选项',
  'No custom options. The composer uses the provider\'s default options.': '暂无自定义选项。输入框会使用供应商的默认选项。',
  'Add to favorites': '添加到收藏',
  'Remove from favorites': '取消收藏',
  '{count} model': '{count} 个模型',
  '{count} models': '{count} 个模型',
  '{count} favorite': '{count} 个收藏',
  '{count} favorites': '{count} 个收藏',
  '{count} hidden': '{count} 个已隐藏',
  'just now': '刚刚',
  '{count}m ago': '{count} 分钟前',
  '{count}h ago': '{count} 小时前',
  '{count}d ago': '{count} 天前',
  'Permission mode: {mode}': '权限：{mode}',
  'Supervised': '受监督',
  'Auto-accept edits': '自动批准编辑',
  'Auto': '自动',
  'Full access': '完全访问',
  'Ask before commands and file changes.': '运行命令或更改文件前先征求批准。',
  'Auto-approve edits, ask before other actions.': '自动批准编辑，执行其他操作前征求批准。',
  'Supported providers approve routine actions; others still ask.': '支持此模式的供应商会自动批准常规操作，其他供应商仍会征求批准。',
  'Allow commands and edits without prompts.': '运行命令和编辑文件时无需批准。',
  '{organization} limits threads to {mode}.': '{organization} 将会话权限限制为「{mode}」。',
};

const settingsChunks = /^(?:_chat\.settings[.-]|SettingsPanels-|SettingsScopeNotice-|AdvancedSettings-|ProviderSettingsForm-|AddProviderInstanceDialog-|ConnectionsSettings-|IntegrationsSettings-|ScheduledTasksSettings-|ProjectDefaultsSettings-|StorageSettings-).*\.js$/u;

export function patchSettingsLocale(assets) {
  const staged = new Map();
  const load = (name) => staged.get(name) ?? readFileSync(join(assets, name), 'utf8');
  function edit(name, callback) {
    let source = load(name);
    const replace = (before, after, count = 1) => {
      if (source.split(before).length !== count + 1) throw new Error(`T3 settings locale anchor mismatch in ${name}: ${before}`);
      source = source.replaceAll(before, () => after);
    };
    callback(replace);
    staged.set(name, source);
  }

  edit(layout, (replace) => {
    // The shared headings receive literal, translated, dynamic and JSX values. Only exact
    // catalog entries are translated, and JSX and unknown strings pass through unchanged.
    replace('className:`sr-only`,children:l}):(0,$.jsxs)(`div`', 'className:`sr-only`,children:T3Win7LocaleText(l)}):(0,$.jsxs)(`div`');
    replace('text-base font-semibold text-foreground`,children:[a,l]', 'text-base font-semibold text-foreground`,children:[a,T3Win7LocaleText(l)]');
    replace('text-sm font-medium text-foreground`,children:y', 'text-sm font-medium text-foreground`,children:T3Win7LocaleText(y)');
    replace('text-pretty text-xs leading-normal text-muted-foreground`,children:a', 'text-pretty text-xs leading-normal text-muted-foreground`,children:T3Win7LocaleText(a)');
  });

  edit('_chat.settings-DQE-vk1K.js', (replace) => {
    replace('children:i(e.heading)', 'children:T3Win7LocaleText(i(e.heading))');
    replace('children:i(he[e])', 'children:T3Win7LocaleText(i(he[e]))');
  });

  edit('CliCommandSettingsRow-Bdxl5-aM.js', (replace) => {
    replace('children:`Add to PATH`', `children:${text('Add to PATH')}`);
    replace('onClick:u,children:d', 'onClick:u,children:T3Win7LocaleText(d)');
  });

  edit(models, (replace) => {
    replace('const t3Win7T=useT3Win7Locale();let t=(0,Ut.c)(127),{model:n', 'const t3Win7T=useT3Win7Locale();let t=(0,Ut.c)(128),{model:n');
    replace('let A;t[83]!==o||t[84]!==a', 'let A;t[127]!==t3Win7T||t[83]!==o||t[84]!==a');
    replace('t[90]=m,t[91]=A', 't[90]=m,t[91]=A,t[127]=t3Win7T');
    replace('"aria-label":`Move ${n.name} up`', '"aria-label":t3Win7T("Move {model} up").replace("{model}",()=>n.name)');
    replace('"aria-label":`Move ${n.name} down`', '"aria-label":t3Win7T("Move {model} down").replace("{model}",()=>n.name)');
    replace('function zr(e){let t=(0,Ut.c)(140)', 'function zr(e){const t3Win7T=useT3Win7Locale();let t=(0,Ut.c)(141)');
    replace('De;t[81]!==T||t[82]!==te?', 'De;t[140]!==t3Win7T||t[81]!==T||t[82]!==te?');
    replace('placeholder:`Filter models`', `placeholder:${t('Filter models')}`);
    replace('"aria-label":`Filter models`}):null,t[81]=T', `"aria-label":${t('Filter models')}}):null,t[140]=t3Win7T,t[81]=T`);
    replace('children:re?`Enable all`:`Disable all`', 'children:T3Win7LocaleText(re?"Enable all":"Disable all")');
    replace('children:[i.length,` model`,ke,Ae,je]',
      'children:[T3Win7SettingsCount(i.length,i.length===1?"{count} model":"{count} models"),Ae&&" · ",Ae&&T3Win7SettingsCount(P,P===1?"{count} favorite":"{count} favorites"),je&&" · ",je&&T3Win7SettingsCount(R,"{count} hidden")]');
    replace('}),`Add custom model`]}):null', `}),${text('Add custom model')}]}):null`);
    replace('children:B?`No models match.`:`No models reported for this provider yet.`', 'children:T3Win7LocaleText(B?"No models match.":"No models reported for this provider yet.")');
    replace('children:e.join(` · `)', 'children:e.map((label,index)=>index===0?T3Win7LocaleText(label):[" · ",T3Win7LocaleText(label)])');
    const count = 'function T3Win7SettingsCount(count,source){return (0,$.jsx)(T3Win7LocalizedSettingsCount,{count,source})}\n' +
      'function T3Win7LocalizedSettingsCount({count,source}){return useT3Win7Locale()(source).replace("{count}",String(count))}';
    replace(`\n//# sourceMappingURL=${models}.map`, `\n${count}\n//# sourceMappingURL=${models}.map`);
  });

  edit('SettingsPanels-C-TkVbjc.js', (replace) => {
    replace('children:Va[e]', 'children:T3Win7LocaleText(Va[e])');
    replace('children:Ga[e]', 'children:T3Win7LocaleText(Ga[e])');
    replace('`How we handle your data, including the anonymous usage data T3 Code collects.`',
      text('How we handle your data, including the anonymous usage data T3 Code collects.'));
  });

  edit('_chat.settings.providers-CMJUN38O.js', (replace) => {
    replace('(0,$.jsx)(`span`,{className:`font-mono tabular-nums`,children:a.value}),` `,a.suffix',
      '(0,$.jsx)(T3Win7AgentCheckedTime,{value:a.value,suffix:a.suffix})');
    const checkedTime = 'function T3Win7AgentCheckedTime({value,suffix}){const t3Win7T=useT3Win7Locale();const time=/^(\\d+)([mhd])$/u.exec(value);return time&&suffix==="ago"?t3Win7T("{count}"+time[2]+" ago").replace("{count}",time[1]):value+" "+suffix}';
    replace('\n//# sourceMappingURL=_chat.settings.providers-CMJUN38O.js.map', `\n${checkedTime}\n//# sourceMappingURL=_chat.settings.providers-CMJUN38O.js.map`);
  });

  edit(chat, (replace) => {
    replace('PP=(0,Z.memo)(function(e){let t=(0,Q.c)(37)', 'PP=(0,Z.memo)(function(e){const t3Win7T=useT3Win7Locale();let t=(0,Q.c)(37)');
    replace('function BP(e){let t=(0,Q.c)(27)', 'function BP(e){const t3Win7T=useT3Win7Locale();let t=(0,Q.c)(27)');
    replace('m=(0,$.jsx)(DN,{children:u}),t[6]=u', 'm=(0,$.jsx)(DN,{children:T3Win7LocaleText(u)}),t[6]=u');
    replace('function tz(e){let t=(0,Q.c)(22)', 'function tz(e){const t3Win7T=useT3Win7Locale();let t=(0,Q.c)(22)');
    for (const option of ['l.label', 'i.label', 'u']) {
      replace('`Permissions: ${' + option + '}`', `t3Win7PermissionLabel(t3Win7T,${option})`);
    }
    replace('`Permissions: ${l.label}. ${l.description}`', '`${t3Win7PermissionLabel(t3Win7T,l.label)}. ${t3Win7T(l.description)}`');
    replace('function FP(e){let t=(0,Q.c)(32)', 'function FP(e){const t3Win7T=useT3Win7Locale();let t=(0,Q.c)(35)');
    replace('let d;if(t[6]!==s||t[7]!==e.runtimeModeOptions){let n;t[9]===s?', 'let d;if(t[32]!==t3Win7T||t[6]!==s||t[7]!==e.runtimeModeOptions){let n;t[9]===s&&t[33]===t3Win7T?');
    replace('label:e.label,"aria-label":e.label,"aria-describedby":', 'label:t3Win7T(e.label),"aria-label":t3Win7T(e.label),"aria-describedby":');
    replace('t[9]=s,t[10]=n),d=e.runtimeModeOptions.map(n),t[6]=s', 't[9]=s,t[10]=n,t[33]=t3Win7T),d=e.runtimeModeOptions.map(n),t[32]=t3Win7T,t[6]=s');
    replace('let f;t[11]!==e.runtimeMode||t[12]!==u||t[13]!==d?', 'let f;t[34]!==t3Win7T||t[11]!==e.runtimeMode||t[12]!==u||t[13]!==d?');
    replace('Ta,{"aria-label":`Permissions`,value:l', 'Ta,{"aria-label":t3Win7T("Permissions"),value:l');
    replace('onKeyDown:IP,children:d}),t[11]=e.runtimeMode', 'onKeyDown:IP,children:d}),t[34]=t3Win7T,t[11]=e.runtimeMode');
    replace('className:`sr-only`,children:e.disabledReason??e.description', 'className:`sr-only`,children:t3Win7PermissionDescription(e.disabledReason??e.description)');
    replace('text-muted-foreground text-xs leading-4`,children:g}),t[23]=g', 'text-muted-foreground text-xs leading-4`,children:t3Win7PermissionDescription(g)}),t[23]=g');
    const helpers = 'function t3Win7PermissionLabel(t3Win7T,label){const translated=t3Win7T("Permission mode: {mode}");return (translated==="Permission mode: {mode}"?"Permissions: {mode}":translated).replace("{mode}",()=>t3Win7T(label))}\n' +
      'function t3Win7PermissionDescription(source){return (0,$.jsx)(T3Win7PermissionDescription,{source})}\n' +
      'function T3Win7PermissionDescription({source}){const t3Win7T=useT3Win7Locale();const managed=/^(.+) limits threads to (.+)\\.$/u.exec(source);return managed?t3Win7T("{organization} limits threads to {mode}.").replace(/\\{(organization|mode)\\}/gu,(_,key)=>key==="organization"?managed[1]:t3Win7T(managed[2])):t3Win7T(source)}';
    replace(`\n//# sourceMappingURL=${chat}.map`, `\n${helpers}\n//# sourceMappingURL=${chat}.map`);
  });

  for (const name of readdirSync(assets).filter((name) => settingsChunks.test(name))) {
    const source = load(name);
    const boundary = source.indexOf(`\n//# sourceMappingURL=${name}.map`);
    if (boundary < 0) continue;
    const patched = source.slice(0, boundary).replace(
      /\b(children|description|title|message):`([^`$]*)`/gu,
      (match, property, label) => Object.hasOwn(messages, label) ? `${property}:${text(label)}` : match,
    );
    if (patched !== source.slice(0, boundary)) staged.set(name, patched + source.slice(boundary));
  }

  edit(zh, (replace) => {
    const catalog = Object.fromEntries(Object.entries(messages).map(([source, translation]) => [`t3-win7:${source}`, translation]));
    replace(';export{', `;Object.assign(T,${JSON.stringify(catalog)});export{`);
  });

  for (const [name, source] of staged) {
    let patched = source;
    if (name !== zh) {
      const existing = [...source.matchAll(/\bimport\{([^}]+)\}from["']\.\/main-fgzYaqEM\.js["']/gu)]
        .flatMap((match) => match[1].split(',').map((specifier) => specifier.trim()));
      const missing = ['T3Win7LocaleText', 'useT3Win7Locale'].filter((identifier) =>
        patched.includes(`${identifier}(`) && !existing.includes(identifier));
      if (missing.length) patched = `import{${missing.join(',')}}from"./${main}";${patched}`;
    }
    writeFileSync(join(assets, name), patched);
  }
}
