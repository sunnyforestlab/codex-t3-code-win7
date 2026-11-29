import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const mainChunk = 'main-fgzYaqEM.js';
const localeChunk = 'zh-P9d3p48U.js';
const providerChunk = '_chat.settings.providers-CMJUN38O.js';
const scopeChunk = 'settingsLayout-D9_N_FEf.js';
const settingsChunk = '_chat.settings-DQE-vk1K.js';
const chatChunk = '_chat-DP8lnLFE.js';
const modelPickerChunk = 'ProviderModelPicker-B7CXEIAV.js';
const threadsLabelKey = '6d9bf91f0d4b7ba3';

// These are UI labels only. Provider names, user content, settings keys and routes stay upstream.
const messages = {
  'Welcome to T3 Code': '欢迎使用 T3 Code',
  'Setting up ': '正在设置 ',
  'Start without an agent': '不使用 Agent，直接开始',
  'Set up one agent to start.': '设置一个 Agent 后即可开始。',
  'Set up': '设置',
  'Start': '开始',
  'Add more agents': '添加更多 Agent',
  'Set up an agent': '设置 Agent',
  'Agents': 'Agent',
  'More agents in the ACP Registry': '在 ACP Registry 中查找更多 Agent',
  'Browse': '浏览',
  'Projects': '项目',
  'Looking for projects in your ': '正在从 ',
  ' history…': ' 的历史记录中查找项目…',
  'Select all': '全选',
  'Select none': '取消全选',
  'Phone': '手机',
  'Use T3 Code on your phone': '在手机上使用 T3 Code',
  'Scan with your phone to get the app.': '用手机扫码获取应用。',
  'T3 Code collects anonymous usage data to improve the app.': 'T3 Code 收集匿名使用数据以改进应用。',
  'To opt out, see the': '如需关闭，请参阅',
  'See the': '请参阅',
  'privacy policy': '隐私政策',
  'Retry': '重试',
  'Close': '关闭',
  'Search': '搜索',
  'Search threads': '搜索会话',
  'Thread search results': '会话搜索结果',
  'Filter threads by project': '按项目筛选会话',
  'Searching thread messages…': '正在搜索会话消息…',
  'No threads found': '没有找到会话',
  'No threads yet': '暂无会话',
  'Clear thread search': '清除会话搜索',
  'New thread': '新建会话',
  'New thread in current project: Shift+click': '在当前项目中新建会话：Shift + 单击',
  'Thread breadcrumb': '会话导航路径',
  'Thread title': '会话标题',
  'No active thread': '没有打开的会话',
  'Pick a thread to continue': '选择要继续的会话',
  'Select an existing thread or create a new one to get started.': '选择已有会话或新建会话。',
  'Add project': '添加项目',
  'Settings': '设置',
  'Settings · ': '设置 · ',
  'Pull requests': '拉取请求',
  'Usage': '用量',
  'Toggle main sidebar': '切换主侧边栏',
  'Pinned': '已置顶',
  'Active': '活跃',
  'Working': '进行中',
  'No projects yet': '暂无项目',
  'No matching projects.': '没有匹配的项目。',
  'What should we work on?': '想做些什么？',
  'Add a project to start': '添加项目后开始',
  'or start without a project': '或不选项目，直接开始',
  'Search projects': '搜索项目',
  'Search projects...': '搜索项目…',
  'Applying settings for': '设置范围：',
  'Project scope': '项目范围',
  'Environment scope': '环境范围',
  'Checkout scope': '检出范围',
  'All projects': '所有项目',
  'All environments': '所有环境',
  'All checkouts': '所有检出',
  'No environments': '没有环境',
  'Unavailable project': '项目不可用',
  'Unavailable environment': '环境不可用',
  'Unavailable checkout': '检出不可用',
  'Search environments': '搜索环境',
  'Search checkouts': '搜索检出',
  'No matches found.': '没有匹配结果。',
  'Offline': '离线',
  'on': '·',
  'across': '·',
  'in': '·',
  ' in': ' · ',
  'Ask anything...': '输入你的问题…',
  'Ask anything. @ files, $ skills, / commands': '输入你的问题。@ 文件，$ 技能，/ 命令',
  'Choose a project above to start a thread': '在上方选择项目以新建会话',
  'Enable a provider in Settings': '请在设置中启用 Agent 实例',
  'Enable a provider in Settings to send a message': '在设置中启用 Agent 实例后即可发送消息',
  'Workspace': '工作区',
  'Permissions': '权限',
  'Current session': '当前会话',
  'Working directory': '工作目录',
  'Model': '模型',
  'Auto': '自动',
  'Model source': '模型来源',
  'Context usage': '上下文用量',
  'Account quota': '账号配额',
  'Not provided': '未提供',
  'Read Only': '只读',
  'Workspace write': '可写工作区',
  'External sandbox': '外部沙箱',
  'Untrusted commands': '不受信任的命令需审批',
  'On failure': '失败后审批',
  'On request': '按需审批',
  'Never': '不请求审批',
  'Granular approvals': '分项审批',
  'Automatic review': '自动审查',
  'Supervised': '受监督',
  'Auto-accept edits': '自动接受编辑',
  'Attach files': '附加文件',
  'Cancel': '取消',
  'Done': '完成',
  'Back': '返回',
  'Next': '下一步',
  'Save': '保存',
  'Remove': '移除',
  'Delete model': '删除模型',
  'Delete model {model}': '删除模型 {model}',
  'Edit': '编辑',
  'No settings found': '找不到匹配的设置',
  'Settings breadcrumb': '设置导航路径',
  'Restore device defaults': '恢复设备默认设置',
  'Project defaults and overrides': '项目默认设置和覆盖项',
  'Default model': '默认模型',
  'Fallback model': '备用模型',
  'Snooze options': '暂缓选项',
  'Snooze until limits reset': '暂缓至用量限制重置',
  'Resume after usage limits': '用量限制重置后继续',
  'Auto-settle inactive threads': '自动收起不活跃的会话',
  'Auto-settle merged threads': '拉取请求合并后自动收起会话',
  'Keep threads with a PR': '保留关联拉取请求的会话',
  'Days of inactivity before auto-settle': '自动收起前的不活跃天数',
  'Response streaming': '流式响应',
  'New threads': '新建会话',
  'New thread mode': '新建会话模式',
  'Add project starts in': '添加项目时的起始位置',
  'Clone into host folders': '按主机目录层次克隆',
  'Text generation model': '文本生成模型',
  'Thread title instructions': '会话标题指令',
  'Thread notifications': '会话通知',
  'Continue threads after restarts': '重启后继续会话',
  'Compact idle threads': '压缩空闲会话',
  'System alerts when a thread finishes, fails, or needs input or approval. Applies to this device while T3 Code is open.': '会话完成、失败或需要输入或批准时，显示系统通知。T3 Code 打开期间在本设备上生效。',
  'Appended to the prompt for new and regenerated thread titles.': '生成或重新生成会话标题时，将此内容附加到提示词。',
  'Sidebar threads with no activity for this long settle automatically.': '侧栏中的会话在指定时间内无活动时会自动收起。',
  'Any new activity un-settles a thread automatically.': '会话有新活动时会自动重新展开。',
  'Inactivity does not settle threads with a pull request. Merge and close still do.': '关联拉取请求的会话在不活跃时仍会保留，拉取请求合并或关闭后才会自动收起。',
  'Settle a thread when its pull request merges. Closed pull requests still settle automatically.': '关联拉取请求合并时自动收起会话。拉取请求关闭时也会自动收起会话。',
  'Automatically resume interrupted threads after an update, crash, or machine restart on the selected environments.': '更新、崩溃或设备重启后，在所选环境中自动继续中断的会话。',
  'Composer': '输入框',
  'Follow-ups': '后续消息',
  'Activity': '活动',
  'Screen reader': '屏幕阅读器',
  'Diffs': '差异',
  'New projects': '新项目',
  'Text generation': '文本生成',
  'Updates': '更新',
  'Background activity': '后台活动',
  'View diagnostics': '查看诊断',
  'Get help': '获取帮助',
  'View licenses': '查看许可证',
  'Add provider': '添加 Agent 实例',
  'Provider': '供应商',
  'Model provider is temporarily unavailable.': '模型供应商暂不可用。',
  'Model provider is temporarily unavailable. Retried {count} times.': '模型供应商暂不可用，已重试 {count} 次。',
  'Retrying model provider': '正在重试供应商',
  'Model provider recovered': '模型供应商已恢复',
  'Model provider retry stopped': '已停止重试供应商',
  'Technical details': '技术详情',
  'Upstream request ID': '上游请求 ID',
  'Switch model provider': '切换供应商',
  'Dismiss error': '关闭错误提示',
  'Providers': 'Agent 实例',
  'Model providers': '模型供应商',
  'Connect an environment to set up model providers.': '连接一个环境后即可配置其模型供应商。',
  'Model provider settings are unavailable on this device.': '此设备上的模型供应商设置不可用。',
  'Refresh provider availability, installed versions, and sign-in status.': '刷新 Agent 的可用性、已安装版本和登录状态。',
  'No providers configured.': '尚未配置 Agent 实例。',
  'This provider instance is no longer available on this device.': '此设备上已无法使用该 Agent 实例。',
  'Connect an environment to set up its providers.': '连接一个环境后即可配置其 Agent 实例。',
  'Reconnect {device} to set up its providers.': '重新连接「{device}」以配置其 Agent 实例。',
  'Refresh provider status': '刷新供应商状态',
  'Refreshing providers': '正在刷新供应商',
  'Refresh provider status, versions, and models in the background. Set to 0 to disable.': '在后台刷新供应商状态、版本与模型。设为 0 可禁用。',
  'Advanced': '高级',
  'Limited permissions': '权限受限',
  'Device unavailable': '设备不可用',
  'Reconnect this device to set up its provider, or select another device.': '重新连接此设备以配置 Agent 实例，或选择其他设备。',
  'Setup unavailable': '无法设置',
  'Provider setup is read-only.': 'Agent 实例设置为只读。',
  'Environment': '环境',
  'Device that runs this provider.': '运行此 Agent 实例的设备。',
  'Runtime': '运行时',
  'No text generators yet': '尚未配置文本生成器',
  'Show models': '查看模型',
  'Search models': '搜索模型',
  'Search models...': '搜索模型…',
  'OpenAI (official)': 'OpenAI 官方',
  'Official ChatGPT account': '官方 ChatGPT 账号',
  'Official OpenAI API Key': '官方 OpenAI API 密钥',
  'Reasoning': '推理强度',
  'Effort': '推理强度',
  'No effort levels': '没有可用的推理强度',
  'None': '无',
  'Minimal': '最低',
  'Low': '低',
  'Medium': '中',
  'High': '高',
  'Extra High': '超高',
  'Max': '最高',
  'Ultra': '极高',
  'Show more': '显示更多',
  'Show less': '收起',
  'Standard': '标准',
  'Fast': '快速',
  'Full access': '完全访问',
  'Confirm': '确认',
  'No models match.': '没有匹配的模型。',
  'Service': '服务',
  'Base URL': '基础 URL',
  'Name (optional)': '名称（可选）',
  'Test': '测试',
  'Driver': '驱动',
  'Status': '状态',
  'Display name': '显示名称',
  'Setup': '设置',
  'Models': '模型',
  'Variables': '变量',
  'Native sessions': '原生会话',
  'Account': '账号',
  'Sign in': '登录',
  'Sign out': '退出登录',
  'Connect': '连接',
  'Continue': '继续',
  'Source': '来源',
  'Label': '标签',
  'Instance ID': '实例 ID',
  'Or choose from ACP Registry': '或从 ACP Registry 选择',
  'Search registry': '搜索注册表',
  'Configure manually': '手动配置',
  'Arguments': '参数',
  'Executable name or path on this environment.': '此环境中的可执行文件名或路径。',
  'One literal argument per row, in launch order.': '按启动顺序每行填写一个原样传入的参数。',
  'Enter a valid value. It was not saved.': '请输入有效值。当前值未保存。',
};

// In each chunk only these presentation properties are eligible. The exact fixture exercises
// them against the pinned bundle, and provider augmentation after the source-map marker is opaque.
const plans = {
  'welcome-Kik81_s2.js': {
    children: ['Welcome to T3 Code', 'Start without an agent', 'Set up one agent to start.', 'Set up', 'Browse', 'More agents in the ACP Registry', 'Select all', 'Select none', 'Use T3 Code on your phone', 'Scan with your phone to get the app.', 'privacy policy', 'Retry', 'Close'],
    title: ['Agents', 'Projects', 'Phone'],
  },
  [mainChunk]: {
    children: ['No projects yet', 'No matching projects.'],
  },
  [chatChunk]: {
    children: ['What should we work on?', 'Add a project to start', 'or start without a project', 'Workspace', 'Permissions', 'Attach files', 'No active thread', 'Pick a thread to continue', 'Select an existing thread or create a new one to get started.'],
  },
  [settingsChunk]: { children: ['No settings found', 'Restore device defaults'] },
  [scopeChunk]: { children: ['Applying settings for', 'Offline', 'No matches found.', 'in'] },
  [modelPickerChunk]: {},
  'SettingsPanels-C-TkVbjc.js': {
    children: ['View diagnostics', 'Get help', 'View licenses'],
    title: ['Composer', 'Follow-ups', 'Activity', 'Screen reader', 'Diffs', 'Pull requests', 'New projects', 'Text generation', 'Updates', 'Background activity', 'Keep threads with a PR'],
    description: ['Appended to the prompt for new and regenerated thread titles.', 'Sidebar threads with no activity for this long settle automatically.', 'Any new activity un-settles a thread automatically.', 'Inactivity does not settle threads with a pull request. Merge and close still do.', 'Settle a thread when its pull request merges. Closed pull requests still settle automatically.', 'Automatically resume interrupted threads after an update, crash, or machine restart on the selected environments.'],
  },
  [providerChunk]: {
    children: ['Edit', 'Show models', 'Remove', 'Cancel', 'Service', 'Base URL', 'Name (optional)', 'Back', 'Done', 'Test', 'No models match.', 'Add provider', 'Refresh provider status'],
    title: ['No text generators yet', 'Environment', 'Setup unavailable', 'Runtime', 'Device unavailable', 'Limited permissions', 'Advanced'],
    description: ['Device that runs this provider.', 'Provider setup is read-only.', 'Reconnect this device to set up its provider, or select another device.', 'Refresh provider status, versions, and models in the background. Set to 0 to disable.'],
  },
  'AddProviderInstanceDialog-tcLOmk1i.js': {
    children: ['Sign in', 'Sign out', 'Connect', 'Continue', 'Cancel', 'Save', 'Provider', 'Source', 'Label', 'Instance ID', 'Or choose from ACP Registry', 'Search registry', 'Configure manually', 'Next'],
    title: ['Account', 'Variables', 'Native sessions', 'Driver', 'Status', 'Display name', 'Setup', 'Runtime', 'Environment', 'Models', 'Add provider'],
  },
  'ProviderSettingsForm-BcrF3pSC.js': {
    children: ['Enter a valid value. It was not saved.'],
    title: ['Arguments'],
    description: ['Executable name or path on this environment.', 'One literal argument per row, in launch order.'],
  },
};

const literal = (value) => `\`${value}\``;
const text = (value) => `T3Win7LocaleText(${JSON.stringify(value)})`;
function replaceOnce(source, target, replacement, chunk) {
  if (source.split(target).length !== 2) throw new Error(`T3 locale anchor mismatch in ${chunk}: ${target}`);
  return source.replace(target, () => replacement);
}

function patchChunk(source, name, properties) {
  const boundary = source.indexOf(`\n//# sourceMappingURL=${name}.map`);
  if (boundary < 0 || source.includes('T3Win7LocaleText(')) throw new Error(`T3 locale chunk mismatch: ${name}`);
  const suffix = source.slice(boundary);
  let patched = source.slice(0, boundary);
  for (const [property, values] of Object.entries(properties)) {
    for (const value of values) {
      const target = `${property}:${literal(value)}`;
      if (!patched.includes(target)) throw new Error(`T3 locale label missing in ${name}: ${value}`);
      patched = patched.replaceAll(target, () => `${property}:${text(value)}`);
    }
  }
  const change = (target, replacement) => { patched = replaceOnce(patched, target, replacement, name); };
  if (name === mainChunk) {
    change('n.findIndex(e=>e.trim().endsWith(`?`))', 'n.findIndex(e=>/[?？]$/u.test(e.trim()))');
    const dialogStart = patched.indexOf('function l5(){');
    const dialogEnd = patched.indexOf('function u5(', dialogStart);
    if (dialogStart < 0 || dialogEnd < 0) throw new Error('T3 confirmation dialog mismatch');
    const dialog = patched.slice(dialogStart, dialogEnd)
      .replaceAll('children:`Cancel`', `children:${text('Cancel')}`)
      .replaceAll('children:`Confirm`', `children:${text('Confirm')}`);
    patched = patched.slice(0, dialogStart) + dialog + patched.slice(dialogEnd);
    const marker = 'function $ae(){return F9}';
    change(marker, `${marker}\n${localeRuntime}\n`);
    patched += '\nexport{T3Win7LocaleText,useT3Win7Locale};';
    const start = patched.indexOf('function bB(e){let t=(0,Q.c)(37)');
    const end = patched.indexOf('function xB(e){', start);
    if (start < 0 || end < 0) throw new Error('T3 sidebar locale component mismatch');
    let header = patched.slice(start, end);
    header = replaceOnce(header, 'let t=(0,Q.c)(37)', 'const t3Win7T=useT3Win7Locale();let t=(0,Q.c)(41)', name);
    // Each cached UI leaf with a locale-sensitive string tracks the stable translation function.
    for (const [index, variable, first] of [[37, 'D', 3], [38, 'O', 11], [39, 'A', 18], [40, 'N', 27]]) {
      header = replaceOnce(header, `${variable};t[${first}]`, `${variable};t[${index}]!==t3Win7T||t[${first}]`, name);
      header = replaceOnce(header, `):${variable}=t[`, `,t[${index}]=t3Win7T):${variable}=t[`, name);
    }
    for (const value of ['Search', 'Search threads', 'Clear thread search', 'Add project', 'New thread in current project: Shift+click']) {
      header = replaceOnce(header, literal(value), `t3Win7T(${JSON.stringify(value)})`, name);
    }
    header = replaceOnce(header, 'S=s?`New thread (${s})`:`New thread`', 'S=s?`${t3Win7T("New thread")} (${s})`:t3Win7T("New thread")', name);
    header = replaceOnce(header, 'label:`New thread`,tooltip:j', 'label:t3Win7T("New thread"),tooltip:j', name);
    patched = patched.slice(0, start) + header + patched.slice(end);
    const navStart = patched.indexOf('function gB(e){let t=(0,Q.c)(9)');
    const navEnd = patched.indexOf('function ', navStart + 10);
    if (navStart < 0 || navEnd < 0) throw new Error('T3 sidebar navigation component mismatch');
    let nav = patched.slice(navStart, navEnd);
    nav = replaceOnce(nav, 'function gB(e){let t=(0,Q.c)(9),{icon:n,label:r,onClick:i}=e,a;',
      'function gB(e){const t3Win7T=useT3Win7Locale();let t=(0,Q.c)(9),{icon:n,label:r,onClick:i}=e,a;r=t3Win7T(r);', name);
    patched = patched.slice(0, navStart) + nav + patched.slice(navEnd);
    change('function CW(e){let t=(0,Q.c)(31)', 'function CW(e){const t3Win7ThreadLabel=useT3Win7Locale()("Threads");let t=(0,Q.c)(32)');
    change('M;t[11]!==C||t[12]!==i', 'M;t[31]!==t3Win7ThreadLabel||t[11]!==C||t[12]!==i');
    change('"aria-label":`Threads`,resizable:', '"aria-label":t3Win7ThreadLabel,resizable:');
    change('t[16]=E,t[17]=M):M=t[17]', 't[16]=E,t[17]=M,t[31]=t3Win7ThreadLabel):M=t[17]');
    change('function qH(e){let t=(0,Q.c)(367)', 'function qH(e){const t3Win7T=useT3Win7Locale();let t=(0,Q.c)(368)');
    change('"aria-label":`Thread search results`,className:', '"aria-label":t3Win7T("Thread search results"),className:');
    change('`Filter threads by project: ${Xt.map(ZH).join(`, `)}`:`Filter threads by project`', '`${t3Win7T("Filter threads by project")}: ${Xt.map(ZH).join(`, `)}`:t3Win7T("Filter threads by project")');
    change('children:$t.isPending?`Searching thread messages…`:`No threads found`', 'children:$t.isPending?t3Win7T("Searching thread messages…"):t3Win7T("No threads found")');
    change('Wa;t[274]!==vn', 'Wa;t[367]!==t3Win7T||t[274]!==vn');
    change(':`No threads yet`}):null,t[274]=vn', ':t3Win7T("No threads yet")}):null,t[367]=t3Win7T,t[274]=vn');
    change('function D6(e){let t=(0,Q.c)(210)', 'function D6(e){const t3Win7T=useT3Win7Locale();let t=(0,Q.c)(211)');
    change('qr;t[128]!==n||t[129]!==i?(qr=', 'qr;t[210]!==t3Win7T||t[128]!==n||t[129]!==i?(qr=');
    change('qr=e=>({kind:`action`,value:`setting:${e.id}`', 'qr=e=>{const label=dy[e.to];const translated=t3Win7T(label);const title=t3Win7T(e.title);return {kind:`action`,value:`setting:${e.id}`');
    change('searchTerms:[e.title,dy[e.to],...e.searchTerms??[]],title:e.title', 'searchTerms:[e.title,label,title,translated,...e.searchTerms??[]],title');
    change('description:`Settings · ${dy[e.to]}`', 'description:t3Win7T("Settings · ")+translated');
    change('hashScrollIntoView:!1})}}),t[128]=n,t[129]=i,t[130]=qr', 'hashScrollIntoView:!1})}}},t[128]=n,t[129]=i,t[130]=qr');
    change('t[130]=qr):qr=t[130]', 't[130]=qr,t[210]=t3Win7T):qr=t[130]');
  } else {
    const imported = [chatChunk, settingsChunk, providerChunk, scopeChunk, modelPickerChunk, 'AddProviderInstanceDialog-tcLOmk1i.js'].includes(name)
      ? 'T3Win7LocaleText,useT3Win7Locale' : 'T3Win7LocaleText';
    patched = `import{${imported}}from"./${mainChunk}";${patched}`;
  }
  if (name === modelPickerChunk) {
    // The current provider display name is available for search results, favorites and active models.
    change('`sr-only`,children:[`, `,e.providerDisplayName]', '`text-xs text-muted-foreground`,children:[` · `,e.providerDisplayName]');
    change('he=[e.triggerLabel??r??A,e.triggerDetail,ie].filter(Boolean).join(` · `),pe=e.triggerLabel??n??j;',
      'he=[e.triggerLabel??r??A,K?null:T?.displayName,e.triggerDetail,ie].filter(Boolean).join(` · `),pe=e.triggerLabel??n??[j,T?.displayName].filter(Boolean).join(` · `);');
    change('let S=[e.triggerAriaLabel??e.triggerLabel??r??A,e.triggerDetail]', 'let S=[e.triggerAriaLabel??e.triggerLabel??r??A,K?null:T?.displayName,e.triggerDetail]');
    change('function Kt(e){return e.label}function qt(e){return e.fullLabel}',
      'function Kt(e){return [e.label,e.entry?.displayName].filter(Boolean).join(` · `)}function qt(e){return [e.fullLabel,e.entry?.displayName].filter(Boolean).join(` · `)}');
    change('var Tt=(0,Z.memo)(function(e){let t=(0,je.c)(118)', 'var Tt=(0,Z.memo)(function(e){const t3Win7SearchModels=useT3Win7Locale()("Search models...");let t=(0,je.c)(119)');
    change('let tn;t[107]!==n', 'let tn;t[118]!==t3Win7SearchModels||t[107]!==n');
    change('placeholder:`Search models...`', 'placeholder:t3Win7SearchModels');
    change('t[110]=en,t[111]=tn):tn=', 't[110]=en,t[111]=tn,t[118]=t3Win7SearchModels):tn=');
    change('children:tt.isExpanded?`Show less`:`Show more`', 'children:T3Win7LocaleText(tt.isExpanded?"Show less":"Show more")');
  }
  if (name === settingsChunk) {
    // The upstream translator handles keys that fall outside the added catalog.
    change('r=ye(),i=be(),a;', 'r=ye(),i=useT3Win7Locale(be()),a;');
    change('function Ae(e){let t=(0,W.c)(19),{pathname:n}=e,r=be(),', 'function Ae(e){let t=(0,W.c)(19),{pathname:n}=e,r=useT3Win7Locale(be()),');
    change('a=F,l=`Settings breadcrumb`,u=e?', 'a=F,l=r("Settings breadcrumb"),u=e?');
  }
  if (name === chatChunk) {
    change('className:`text-muted-foreground`,children:a}),t[2]=a,t[3]=o', 'className:`text-muted-foreground`,children:T3Win7LocaleText(a)}),t[2]=a,t[3]=o');
    change('children:`No effort levels`', `children:${text('No effort levels')}`);
    change('className:`min-w-0 flex-1 truncate`,children:e.label}),t[5]=e.label', 'className:`min-w-0 flex-1 truncate`,children:T3Win7LocaleText(e.label)}),t[5]=e.label');
    change('children:[a,e.label]}),t[6]=e.label', 'children:[a,T3Win7LocaleText(e.label)]}),t[6]=e.label');
    change('children:[l,i.label,u]}),t[11]=i.label', 'children:[l,T3Win7LocaleText(i.label),u]}),t[11]=i.label');
    change('className:_,children:l.label}),t[13]=l.label', 'className:_,children:T3Win7LocaleText(l.label)}),t[13]=l.label');
    change('className:m,children:o.label}),t[20]=o.label', 'className:m,children:T3Win7LocaleText(o.label)}),t[20]=o.label');
    change('vz=(0,Z.memo)(function(e){let t=(0,Q.c)(1162)', 'vz=(0,Z.memo)(function(e){const t3Win7T=useT3Win7Locale();let t=(0,Q.c)(1162)');
    change('`Enable a provider in Settings`:`Ask anything...`', `${text('Enable a provider in Settings')}:${text('Ask anything...')}`);
    for (const value of ['Ask anything. @ files, $ skills, / commands', 'Choose a project above to start a thread', 'Enable a provider in Settings to send a message']) {
      change(literal(value), `t3Win7T(${JSON.stringify(value)})`);
    }
    change('var ZB=(0,Z.memo)(function(e){let t=(0,Q.c)(80)', 'var ZB=(0,Z.memo)(function(e){const t3Win7T=useT3Win7Locale();let t=(0,Q.c)(82)');
    change('let ae;t[53]!==i||t[54]!==S', 'let ae;t[80]!==t3Win7T||t[53]!==i||t[54]!==S');
    change('"aria-label":`Thread title`,className:', '"aria-label":t3Win7T("Thread title"),className:');
    change('t[60]=k,t[61]=ae):ae=t[61]', 't[60]=k,t[61]=ae,t[80]=t3Win7T):ae=t[61]');
    change('let ce;t[68]!==ie||t[69]!==Y', 'let ce;t[81]!==t3Win7T||t[68]!==ie||t[69]!==Y');
    change('ariaLabel:`Thread breadcrumb`', 'ariaLabel:t3Win7T("Thread breadcrumb")');
    change('t[70]=se,t[71]=ce):ce=t[71]', 't[70]=se,t[71]=ce,t[81]=t3Win7T):ce=t[71]');
  }
  if (name === 'SettingsPanels-C-TkVbjc.js') {
    const notificationDescription = 'System alerts when a thread finishes, fails, or needs input or approval. Applies to this device while T3 Code is open.';
    change(`let c=r??${literal(notificationDescription)}`, `let c=r??${text(notificationDescription)}`);
  }
  if (name === 'welcome-Kik81_s2.js') {
    for (const value of ['Setting up ', 'Looking for projects in your ', ' history…']) {
      change(literal(value), text(value));
    }
    change('children:Y}),t[58]=L', 'children:T3Win7LocaleText(Y)}),t[58]=L');
    change('className:Te,children:Ee', 'className:Te,children:T3Win7LocaleText(Ee)');
    change('children:[o,` `,s,` `,c,`.`]', 'children:[T3Win7LocaleText(o),` `,T3Win7LocaleText(s),` `,c,`.`]');
  }
  if (name === scopeChunk) {
    change('className:`shrink-0`,children:l}),e[10]=l', 'className:`shrink-0`,children:T3Win7LocaleText(l)}),e[10]=l');
    // The shared menu receives raw labels. Translate synthetic choices before rendering and filtering.
    change('function wt(e){let t=(0,Q.c)(52),{ariaLabel:n,icon:r,label:a,value:s,options:c,allOption:l,searchLabel:u,onChange:d}=e,[f,p]',
      'function wt(e){const t3Win7T=useT3Win7Locale();let t=(0,Q.c)(52),{ariaLabel:n,icon:r,label:a,value:s,options:c,allOption:l,searchLabel:u,onChange:d}=e;n=t3Win7T(n);u=t3Win7T(u);if(!c.some((option)=>option.value===s))a=t3Win7T(a);l=(0,ot.useMemo)(()=>{if(!e.allOption)return null;const label=t3Win7T(e.allOption.label);return label===e.allOption.label?e.allOption:{...e.allOption,label}},[e.allOption,t3Win7T]);let [f,p]');
  }
  if (name === providerChunk) {
    change('function Gn(){', 'function Gn(){const t3Win7T=useT3Win7Locale();');
    change('r.kind===`environment`?`Reconnect ${r.label} to set up its providers.`:`Connect an environment to set up its providers.`',
      'r.kind===`environment`?t3Win7T("Reconnect {device} to set up its providers.").replace("{device}",()=>r.label):' +
      't3Win7T("Connect an environment to set up its providers.")');
    const target = 'children:We?`This provider instance is no longer available on this device.`:`No providers configured.`';
    change(target, `children:We?${text('This provider instance is no longer available on this device.')}:${text('No providers configured.')}`);
    change('),`Add provider`]}):null', `),${text('Add provider')}]}):null`);
    change('Mt=Y?`Refreshing providers`:', `Mt=Y?${text('Refreshing providers')}:`);
    const native = 'let t=(0,Qt.c)(137),{environmentId:n,environmentLabel:r,readOnly:i,deviceTabs:a,targetInstanceId:s,projectIds:c}=e';
    change(native, `const t3Win7T=useT3Win7Locale();const t3Win7AddLabel=t3Win7T("Add provider");${native.replace('(137)', '(138)')}`);
    change('let xt;t[58]===_?xt=t[59]', 'let xt;t[58]===_&&t[137]===t3Win7AddLabel?xt=t[59]');
    change('onClick:()=>se(!0),"aria-label":`Add provider`', 'onClick:()=>se(!0),"aria-label":t3Win7AddLabel');
    change('t[58]=_,t[59]=xt);let St', 't[58]=_,t[59]=xt,t[137]=t3Win7AddLabel);let St');
    change('{...bt,variant:`plain`,titleAction:xt', '{...bt,title:t3Win7T("Providers"),variant:`plain`,titleAction:xt');
  }
  return patched + suffix;
}

const localeRuntime = `function useT3Win7Locale(fallback){
  const snapshot=X.useSyncExternalStore(Qae,$ae,$ae);
  return X.useCallback((source)=>{
    if(snapshot.locale==="zh"&&typeof source==="string"){
      const translation=snapshot.translations.zh?.[source==="Threads"?"${threadsLabelKey}":"t3-win7:"+source];
      if(translation!==undefined)return translation;
    }
    return fallback?fallback(source):source;
  },[snapshot,fallback]);
}
function T3Win7LocaleText(source){return Z.jsx(T3Win7LocalizedLabel,{source});}
function T3Win7LocalizedLabel({source}){return useT3Win7Locale()(source);}`;

export function patchChineseLocale(scratch) {
  const assets = join(scratch, 'apps', 'server', 'dist', 'client', 'assets');
  const files = new Map();
  for (const [name, properties] of Object.entries(plans)) {
    const file = join(assets, name);
    files.set(file, patchChunk(readFileSync(file, 'utf8'), name, properties));
  }
  const zh = join(assets, localeChunk);
  const catalog = Object.fromEntries(Object.entries(messages).map(([source, value]) => [`t3-win7:${source}`, value]));
  const original = replaceOnce(readFileSync(zh, 'utf8'), '"2632f324dc2d9c48":`代理`', '"2632f324dc2d9c48":`Agent`', localeChunk);
  const localized = original.replaceAll(/\x60[^\x60]*线程[^\x60]*\x60/g, (label) => label.replaceAll('线程', '会话'));
  files.set(zh, replaceOnce(localized, '};export{', `};Object.assign(T,${JSON.stringify(catalog)});export{`, localeChunk));
  for (const [file, value] of files) writeFileSync(file, value);
}
