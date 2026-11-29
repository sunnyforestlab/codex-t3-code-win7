import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const main = 'main-fgzYaqEM.js';
const locale = 'zh-P9d3p48U.js';
const staticProperties = /\b(?:children|title|description):`([^`$]+)`/gu;
const ariaProperties = /(?:\bplaceholder|"aria-(?:label|description)"):`([^`$]+)`/gu;
const text = (value) => 'T3Win7LocaleText(' + JSON.stringify(value) + ')';
const label = (value) => 'T3Win7CommonLabel(' + JSON.stringify(value) + ')';

const common = {
  'Add project': '添加项目',
  'All projects': '所有项目',
  'Back': '返回',
  'Cancel': '取消',
  'Choose a project': '选择项目',
  'Continue': '继续',
  'Done': '完成',
  'Enabled': '已启用',
  'Loading…': '正在加载…',
  'Name': '名称',
  'No matching projects.': '没有匹配的项目。',
  'None': '无',
  'Project': '项目',
  'Refresh': '刷新',
  'Retry': '重试',
  'Search projects': '搜索项目',
  'Search projects...': '搜索项目…',
  'Select a project': '选择项目',
  'Try again.': '请重试。',
};

const messages = {
  'welcome-Kik81_s2.js': {
    'Finishing setup': '正在完成设置',
    'One moment.': '请稍候。',
    'Some history was not imported': '部分历史记录未导入',
    'Could not finish setup': '无法完成设置',
    'Your settings could not be saved. Try again.': '无法保存设置，请重试。',
    'Turn on': '开启',
    'T3 Code app for iPhone and Android': '适用于 iPhone 和 Android 的 T3 Code 应用',
    'Checking T3 Connect…': '正在检查 T3 Connect…',
    'Could not check T3 Connect.': '无法检查 T3 Connect。',
    'T3 Connect is on for this computer. Sign in to the app with the same account.': '这台电脑已开启 T3 Connect。请在应用中登录同一个账号。',
    'Sign in to T3 Connect here, then in the app with the same account.': '先在此登录 T3 Connect，再用同一账号登录应用。',
    'Retry sign-in': '重试登录',
    'Sign in to T3 Connect': '登录 T3 Connect',
    'Could not save Codex setup': '无法保存 Codex 设置',
    'Checking…': '正在检查…',
    'Other folders': '其他文件夹',
    'Add to PATH': '添加到 PATH',
  },
  'DeviceSetup-BSEFF1gA.js': {
    'Set up devices': '设置设备',
    'Review what runs on this environment before using simulators and emulators.': '使用模拟器之前，请检查此环境将运行的组件。',
    'Enable the device hub': '启用设备中心',
    'Enable device hub': '启用设备中心',
    'Check simulator support': '检查模拟器支持',
    'Allow agent control': '允许 Agent 控制',
    'Allow agents to control devices': '允许 Agent 控制设备',
    'Leave this off to keep manual device controls without giving agents access.': '关闭此项仍可手动操作设备。',
    'Enable this environment to open simulators and emulators, whether they run here or on a remote device host.': '允许此环境打开本机或远程设备主机上的模拟器。',
    'Allow new agent sessions in this environment to start and control local and remote devices, with required tools set up automatically.': '允许此环境中的新 Agent 会话启动和控制本地及远程设备，所需工具会自动配置。',
    'Check the host connection and network access, then retry. Your device settings are saved.': '请检查主机连接和网络访问后重试。设备设置已保存。',
    'The Android device list may be incomplete. Check the device host and try again.': 'Android 设备列表可能不完整，请检查设备主机后重试。',
    'The Android SDK is installed, but no virtual device exists. Create one in Android Studio → Device Manager.': '已安装 Android SDK。请在 Android Studio 的 Device Manager 中创建虚拟设备。',
    'You can use either platform. Fixing a missing platform does not block the other one.': '可以先使用已就绪的平台，再配置另一个平台。',
    'Installing device tools…': '正在安装设备工具…',
    'Starting device tools…': '正在启动设备工具…',
    'Installing device hub…': '正在安装设备中心…',
    'Starting device hub…': '正在启动设备中心…',
    'Updating device hub…': '正在更新设备中心…',
    'Device hub is ready.': '设备中心已就绪。',
    'Starting agent tools…': '正在启动 Agent 工具…',
    'Installing agent tools…': '正在安装 Agent 工具…',
    'Updating agent access…': '正在更新 Agent 访问权限…',
    'Agent tools are ready.': 'Agent 工具已就绪。',
    'Device support could not start.': '无法启动设备支持。',
    'Retrying…': '正在重试…',
    'Saving…': '正在保存…',
    'Installing…': '正在安装…',
    'Starting…': '正在启动…',
    'Updating…': '正在更新…',
    'Checking…': '正在检查…',
    'Check again': '重新检查',
    'Ready': '已就绪',
    'Device hub': '设备中心',
    'Simulators': '模拟器',
    'Agent access': 'Agent 访问权限',
  },
  'DevicePanel-CtVbXIqV.js': {
    'Device tools': '设备工具',
    'Device text size': '设备文字大小',
    'More device actions': '更多设备操作',
    'Rotate device': '旋转设备',
    'Flat view': '平面视图',
    'Restore 3D view': '恢复 3D 视图',
    'Open an app first.': '请先打开应用。',
    'No events yet.': '暂无事件。',
    'Screenshot capture failed. Try again.': '截图失败，请重试。',
    "No Android virtual devices found. Create one in Android Studio's Device Manager, then refresh.": '未找到 Android 虚拟设备。请在 Android Studio 的 Device Manager 中创建后刷新。',
    'Refresh devices': '刷新设备',
  },
  '_chat-DP8lnLFE.js': {
    'Browser page': '浏览器页面',
    'Press Shift+Escape to leave the browser page.': '按 Shift+Escape 离开浏览器页面。',
    'Open in browser': '在浏览器中打开',
    'Opening it in the environment’s browser, which reaches its network': '正在使用可访问该环境网络的浏览器打开',
    'Choose files for the page': '选择要提供给网页的文件',
    'Browser dialog': '浏览器对话框',
    'Browser connection was refused.': '浏览器连接被拒绝。',
    'Could not send the files to the page': '无法将文件发送到网页',
    'Choose what to show': '选择显示内容',
    'Workspace panel': '工作区面板',
    'Files': '文件',
    'Floating browser preview': '浮动浏览器预览',
    'Open preview in right panel': '在右侧面板打开预览',
    'Open in right panel': '在右侧面板打开',
    'Unable to open browser': '无法打开浏览器',
    'Unable to open in browser': '无法在浏览器中打开',
    'Unable to open file': '无法打开文件',
    'Open file in preferred editor': '在首选编辑器中打开文件',
    'Open in editor': '在编辑器中打开',
    'Linked pull requests unavailable': '无法读取关联的拉取请求',
    'No linked pull requests': '暂无关联的拉取请求',
    'Pull requests the agent opens from this thread land here. Link one yourself from a URL or a number.': 'Agent 在此会话中创建的拉取请求会显示在这里。也可以通过地址或编号关联拉取请求。',
    'Pull requests unavailable': '无法读取拉取请求',
  },
  'main-fgzYaqEM.js': {
    'Browser device preset': '浏览器设备预设',
    'Browser device toolbar': '浏览器设备工具栏',
    'Viewport width': '视口宽度',
    'Viewport height': '视口高度',
    'Viewport dimensions': '视口尺寸',
    'Lock viewport aspect ratio': '锁定视口宽高比',
    'Unlock viewport aspect ratio': '解锁视口宽高比',
    'Rotate viewport': '旋转视口',
    'Close device toolbar': '关闭设备工具栏',
    'Resize browser viewport from left edge': '从左边缘调整浏览器视口',
    'Resize browser viewport from right edge': '从右边缘调整浏览器视口',
    'Resize browser viewport from bottom edge': '从底边调整浏览器视口',
    'Resize browser viewport from bottom-left corner': '从左下角调整浏览器视口',
    'Resize browser viewport from bottom-right corner': '从右下角调整浏览器视口',
    'Unable to resize browser viewport': '无法调整浏览器视口大小',
    'Show all projects': '显示所有项目',
    'Open a project to search its files.': '请先打开项目，再搜索其中的文件。',
    'Type to search across your project.': '输入内容以搜索整个项目。',
    'Search ignored files': '搜索已忽略的文件',
    'Open file': '打开文件',
    'No connected environment can add a project': '已连接的环境均无法添加项目',
    'Open a folder or clone a repository': '打开文件夹或克隆仓库',
    'Choose a folder in the environment the repository is cloned into.': '在要克隆到的环境中选择文件夹。',
    'Loading folders...': '正在加载文件夹…',
    'Environment unavailable': '环境不可用',
    'Connect an environment': '连接环境',
  },
  '_chat.pull-requests-CMtOuxMU.js': {
    'Search pull requests, or label:bug': '搜索拉取请求，也可输入 label:bug',
    'Search pull requests': '搜索拉取请求',
    'Search authors': '搜索作者',
    'Search labels': '搜索标签',
    'No authors found': '未找到作者',
    'No labels found': '未找到标签',
    "Couldn't search authors on the host": '无法在主机上搜索作者',
    "Couldn't search labels on the host": '无法在主机上搜索标签',
    'Pull requests': '拉取请求',
    'Pull request scope': '拉取请求范围',
    'Filter by state': '按状态筛选',
    'Filter by involvement': '按参与情况筛选',
    'Filter by host': '按主机筛选',
    'Filter by provider': '按托管服务筛选',
    'Refresh pull requests': '刷新拉取请求',
    'Pull requests breadcrumb': '拉取请求导航路径',
    'Sort pull requests': '排列拉取请求',
    'Sort': '排序',
    'All servers': '所有服务器',
    'All': '全部',
    'Open': '已开启',
    'Merged': '已合并',
    'Closed': '已关闭',
    'Drafts only': '仅草稿',
    'Hide drafts': '隐藏草稿',
    'Approved': '已批准',
    'Changes requested': '要求修改',
    'Review required': '需要审查',
    'No reviews': '暂无审查',
    'Passing': '已通过',
    'Failing': '未通过',
    'Checks': '检查',
    'Drafts': '草稿',
    'Review': '审查',
    'Draft': '草稿',
    'State': '状态',
    'Host': '主机',
    'Server': '服务器',
    'Involvement': '参与情况',
    'Author': '作者',
    'Labels': '标签',
    'Filters': '筛选条件',
    'Anyone': '不限作者',
    'Any': '不限',
    '· Unavailable': '· 不可用',
    'Retry stack refresh': '重新刷新拉取请求堆栈',
    'matched in the description': '在描述中匹配',
    'Nothing matches “{query}”': '没有符合「{query}」的结果',
    'Clear search': '清除搜索',
    'Checking...': '正在检查…',
    'Check again': '重新检查',
    'Nothing under these filters': '没有符合筛选条件的拉取请求',
    'No pull requests': '暂无拉取请求',
    'No projects in this workspace': '此工作区暂无项目',
    'Add a project, and the pull requests from its repository appear here.': '添加项目后，这里将显示其仓库的拉取请求。',
    'The hosts were searched for it. Try fewer words, or search by number, author or branch.': '已搜索各主机。请减少关键词，或按编号、作者、分支搜索。',
    'Widen the state, involvement or project filter to see more.': '放宽状态、参与情况或项目筛选条件以查看更多结果。',
    'Pull requests from every project in this workspace appear here.': '这里显示此工作区所有项目的拉取请求。',
    'Loading...': '正在加载…',
    'Load more pull requests': '加载更多拉取请求',
    'Select a pull request first': '请先选择拉取请求',
    'Loading pull requests…': '正在加载拉取请求…',
    'Pull requests unavailable': '无法读取拉取请求',
    'Update your T3 Code servers to browse pull requests.': '请更新 T3 Code 服务器后浏览拉取请求。',
    'Updating pull requests': '正在更新拉取请求',
    'Loading more': '正在加载更多',
    'Narrow your search to find more pull requests.': '缩小搜索范围以查找更多拉取请求。',
    'This host could not be read.': '无法读取此主机的数据。',
  },
  'ScheduledTasksSettings-UHJVwP4j.js': {
    'Task unavailable': '任务不可用',
    'This task was deleted or belongs to a different project. Check your project filter.': '此任务已删除或属于其他项目。请检查项目筛选。',
    'Environment disconnected': '环境已断开',
    'No environments available': '没有可用环境',
    'Reconnect this environment before saving.': '请重新连接此环境后保存。',
    'This scheduled task no longer exists.': '此计划任务已不存在。',
    'This task uses a legacy interval below one minute. Saving updates it to at least one minute.': '此旧任务的间隔小于一分钟。保存后，间隔将更新为至少一分钟。',
    'Create a new worktree': '新建工作树',
    'Use the project checkout': '使用项目检出的工作目录',
    'Use a specific checkout': '使用指定的检出目录',
    'Checkout path': '检出路径',
    'Base branch': '基准分支',
    'Runs on': '运行环境',
    'Destination': '运行目标',
    'Prompt': '提示词',
    'What should the agent do each time this runs?': '每次运行时，Agent 应执行什么操作？',
    'New task': '新建任务',
    'Edit task': '编辑任务',
    'Save task': '保存任务',
    'Create task': '创建任务',
    'Schedule type': '计划类型',
    'New thread each run': '每次运行新建会话',
    'One thread, continuing the conversation': '在同一会话中继续对话',
    'One thread, fresh session each run': '在同一会话中每次重新开始',
    'Started by the first run': '首次运行时创建',
    'Each run starts a new thread with the workspace and model below.': '每次都使用下方的工作区和模型启动新会话。',
    'The first run starts a thread with the workspace and model below. Later runs continue that conversation.': '首次运行使用下方的工作区和模型创建会话，之后在同一会话中继续。',
    'Each run continues this conversation, in its workspace and with its current model.': '每次都使用现有工作区和模型继续此会话。',
    "Each run starts a fresh session in this thread, without earlier runs' context.": '每次都在当前会话中重新开始，之前运行的上下文不会带入。',
    'Start from remote': '从远端分支开始',
    'Start worktree from remote': '从远端分支新建工作树',
    'Search refs...': '搜索 Git 引用…',
    'Loading refs...': '正在加载 Git 引用…',
    'Loading more refs...': '正在加载更多 Git 引用…',
    'Filters': '筛选条件',
    'Add filter': '添加筛选条件',
    'Unavailable selection': '所选项不可用',
    'Skip requests older than': '跳过早于指定时间的请求',
    'Run every request': '处理每个请求',
    'Duplicate request key': '请求去重键',
    'Requests with the same key run only once within 7 days.': '相同键的请求在七天内只运行一次。',
    'Coalesce key': '请求合并键',
    'Coalesce window': '请求合并时段',
    'Scheduled task is incomplete': '计划任务信息不完整',
    'Add a title, prompt, project, and model.': '请填写名称和提示词，并选择项目和模型。',
    'Invalid filter': '筛选条件无效',
    'Could not save scheduled task': '无法保存计划任务',
  },
  '_chat.settings.keybindings-Cn367i8-.js': {
    'Keybindings': '快捷键',
    'Navigation': '导航',
    'Threads': '会话',
    'Composer': '输入框',
    'Terminal': '终端',
    'Preview & diff': '预览与差异',
    'Appearance': '外观',
    'Project scripts': '项目脚本',
    'Other': '其他',
    'Add keybinding': '添加快捷键',
    'Connect an environment to change keybindings.': '请连接一个环境以修改快捷键。',
    'This connection can view keybindings but cannot change them.': '此连接仅可查看快捷键。',
    'Condition': '条件',
    'Negate group': '反转组条件',
    'Always': '始终',
    'When expression': 'When 条件表达式',
    'Command': '命令',
    'Cancel new keybinding': '取消添加快捷键',
    'The browser may claim some shortcuts first. The desktop app receives them all.': '浏览器可能优先处理部分快捷键。桌面应用可以接收所有快捷键。',
    'Open keybindings.json': '打开 keybindings.json',
  },
  '_chat.settings.appearance-NPp-4SS2.js': {
    'Most downloaded': '下载量最多',
    'Best rated': '评分最高',
    'Newest': '最新',
    'Most relevant': '最相关',
    'Open VSX search failed.': 'Open VSX 搜索失败。',
    'Installed themes could not be read.': '无法读取已安装主题。',
    'That theme could not be added.': '无法添加该主题。',
    'That theme file is invalid.': '该主题文件无效。',
    'Code and terminal need a fixed-width font, so the current font was kept.': '代码和终端需要等宽字体，已保留当前字体。',
    'Search fonts…': '搜索字体…',
    'Interface font size': '界面字号',
    'Prompt font size': '输入框字号',
    'Code font size': '代码字号',
    'Terminal font size': '终端字号',
    'Monospace font': '等宽字体',
    'Typography': '字体排版',
    'Colors & themes': '颜色与主题',
    'Interface': '界面',
  },
  '_chat.settings.voice-nLusQQn6.js': {
    'In use': '正在使用',
    'Not connected': '未连接',
    'Opening microphone…': '正在打开麦克风…',
    'Could not play this recording. Try recording again.': '无法播放此录音，请重新录制。',
    'Enter API key': '输入 API 密钥',
    'Retry loading API key': '重新加载 API 密钥',
    'Checking for an API key…': '正在检查 API 密钥…',
    'Retry loading models': '重新加载模型',
    'This choice applies only to this device. Choose Off to stop sharing.': '此设置仅适用于本设备。选择「关闭」可停止共享。',
    'Recommended': '推荐',
    'Live preview': '即时预览',
    'Translate': '翻译',
    'Use model': '使用模型',
    'Add words, separated by commas': '添加词语，以逗号分隔',
    'Misspelling': '易拼错词',
    'Alias': '别名',
    'Cleanup model not saved': '转录整理模型尚未保存',
    'Connect an environment first.': '请先连接环境。',
    'Could not load transcription models': '无法加载转录模型',
    'Auto uses the environment’s GPU when it has one.': '选择「自动」时，环境有 GPU 就会使用 GPU。',
    'Unload model': '卸载模型',
    'Release the model’s memory on the environment after it sits idle.': '模型闲置一段时间后，释放其占用的环境内存。',
    'All languages': '所有语言',
    'No languages match.': '没有匹配的语言。',
    'Downloaded only': '仅显示已下载',
    'No models match.': '没有匹配的模型。',
    'Already downloaded elsewhere? Paste the model file or folder path': '已在其他位置下载？请粘贴模型文件或文件夹路径',
    'Use existing': '使用已有模型',
    'On an environment': '在环境中',
    'Chosen environment (unavailable)': '所选环境不可用',
    'Drop “um” and “uh” from transcripts.': '从转录文字中移除「嗯」和「呃」等语气词。',
    'Your dictionary': '个人词典',
    'Names and terms to spell your way, saved on this device.': '将常用姓名和术语的拼写保存在此设备上。',
    'Dictionary': '词典',
    'Off by default. Sends the transcript and nearby draft text, never audio, to the cleanup model.': '默认关闭。开启后发送转录文字和附近的草稿文字供模型整理，音频保留在本机。',
    'Cleanup': '转录整理',
  },
  '_chat.settings.snap-shot-Bq03hK6P.js': {
    'Could not start shortcut recording.': '无法开始录制快捷键。',
    "Couldn't save your shortcut. Review the changes and try again.": '无法保存快捷键。请检查更改后重试。',
    'Shortcut': '快捷键',
    'Choose your shortcut': '选择快捷键',
    'Settings file': '设置文件',
    'Choose a different file…': '选择其他文件…',
    'Manual setup': '手动设置',
    'Automatic capture isn’t available': '无法自动截图',
    "Automatic capture isn't available": '无法自动截图',
    'Choose a window each time': '每次选择窗口',
    "Your desktop doesn't support automatic capture. You'll choose the window to capture instead.": '此桌面需要手动选择要截图的窗口。',
    'Could not check this shortcut.': '无法检查此快捷键。',
    'Include text and controls when the app makes them available.': '应用支持时，将文字及控件一并纳入截图。',
    'Choose the sound played when capture starts.': '选择开始截图时播放的声音。',
    'Click': '咔嗒声',
    'Show a gentle cue on the captured window.': '在截图窗口上显示轻微提示。',
  },
  '_chat.settings.worktrees-BbJ6WqRU.js': {
    'Branch prefix': '分支前缀',
    'Branch naming instructions': '分支命名说明',
    'Creation': '创建',
    'Branches': '分支',
  },
  '_chat.settings.source-control-D1a2dhqb.js': {
    'Signed in as': '当前登录账号',
    'Use active login': '使用当前登录账号',
    'Repository conventions': '仓库规范',
    'Conventional Commit prefixes, with short pull request titles and descriptions.': '使用 Conventional Commits 前缀，并为拉取请求编写简短的标题和描述。',
    'Write the instructions each selected environment should use.': '填写每个所选环境应遵循的说明。',
    'Write custom instructions for all': '为所有环境填写自定义说明',
    'Keep commit subjects under 60 characters. Keep pull request descriptions short and plain.': '提交标题少于 60 个字符。拉取请求描述简短清楚。',
    'Connect an environment to inspect its version control tools and hosting integrations.': '连接环境后，可检查版本控制工具和托管服务集成。',
    'Review guide model not saved': '审查指南模型尚未保存',
    'Source control writer model not saved': '源代码管理写作模型尚未保存',
    'Writer model not saved': '写作模型尚未保存',
  },
  '_chat.settings.labs-DkMS4AHQ.js': {
    'Sign in': '登录',
    'Sharing & access': '共享与访问',
    'Connections': '连接',
    'Devices': '设备',
  },
};

const expressions = {
  '_chat.settings.keybindings-Cn367i8-.js': [
    ['id:`keybindings-${e.id}`,title:e.title,children:e.rows.map', 'id:`keybindings-${e.id}`,title:T3Win7LocaleText(e.title),children:e.rows.map'],
    ['(0,q.jsx)(Oe,{...Ce,headerAction:Te,children:', '(0,q.jsx)(Oe,{...Ce,title:T3Win7LocaleText("Keybindings"),headerAction:Te,children:'],
    ['children:[Me,`Add keybinding`]', 'children:[Me,T3Win7LocaleText("Add keybinding")]'],
    ['children:n.length===0?`Connect an environment to change keybindings.`:`This connection can view keybindings but cannot change them.`', 'children:T3Win7LocaleText(n.length===0?"Connect an environment to change keybindings.":"This connection can view keybindings but cannot change them.")'],
  ],
  'welcome-Kik81_s2.js': [
    ['function ln(e){let t=(0,Q.c)(20)', 'function ln(e){const t3Win7QrTitle=useT3Win7Locale()("T3 Code app for iPhone and Android");let t=(0,Q.c)(21)'],
    ['let _;t[13]===Symbol.for(`react.memo_cache_sentinel`)?(_=(0,$.jsx)(`div`,{className:`shrink-0 rounded-lg bg-white p-1.5`', 'let _;t[20]!==t3Win7QrTitle?(_=(0,$.jsx)(`div`,{className:`shrink-0 rounded-lg bg-white p-1.5`'],
    ['title:`T3 Code app for iPhone and Android`})}),t[13]=_):_=t[13]', 'title:t3Win7QrTitle})}),t[13]=_,t[20]=t3Win7QrTitle):_=t[13]'],
  ],
  'DevicePanel-CtVbXIqV.js': [
    ['function Ue(e){let t=(0,Q.c)(73)', 'function Ue(e){const t3Win7DeviceT=useT3Win7Locale();let t=(0,Q.c)(75)'],
    ['t[20]!==u?.textSize?(A=y?', 't[20]!==u?.textSize||t[73]!==t3Win7DeviceT?(A=y?'],
    ['t[20]=u?.textSize,t[21]=A)', 't[20]=u?.textSize,t[21]=A,t[73]=t3Win7DeviceT)'],
    ['let N;t[27]===Symbol.for(`react.memo_cache_sentinel`)?(N=', 'let N;t[74]!==t3Win7DeviceT?(N='],
    ['}),t[27]=N):N=t[27]', '}),t[27]=N,t[74]=t3Win7DeviceT):N=t[27]'],
    ['"aria-label":`Device text size`,title:`Device text size`', '"aria-label":t3Win7DeviceT("Device text size"),title:t3Win7DeviceT("Device text size")'],
    ['"aria-label":`More device actions`,title:`More device actions`', '"aria-label":t3Win7DeviceT("More device actions"),title:t3Win7DeviceT("More device actions")'],
  ],
  'main-fgzYaqEM.js': [
    ['searchTerms:[`connect`,`environment`,`connection`,`settings`],title:`Connect an environment`,description:`No connected environment can add a project`', 'searchTerms:[`Connect an environment`,`connect`,`environment`,`connection`,`settings`],title:t3Win7T("Connect an environment"),description:t3Win7T("No connected environment can add a project")'],
    ['title:`Add existing project`,description:`Open a folder or clone a repository`', 'title:`Add existing project`,description:t3Win7T("Open a folder or clone a repository")'],
  ],
  'DeviceSetup-BSEFF1gA.js': [
    ['children:ne}', 'children:T3Win7LocaleText(ne)}'],
    ['children:re}', 'children:T3Win7LocaleText(re)}'],
    ['children:a===e.id?`Retrying…`:`Retry`', 'children:T3Win7LocaleText(a===e.id?"Retrying…":"Retry")'],
    ['children:t.detail??(s?`Device support could not start.`:t.status===`installing`?`Installing device tools…`:`Starting device tools…`)', 'children:T3Win7LocaleText(t.detail??(s?`Device support could not start.`:t.status===`installing`?`Installing device tools…`:`Starting device tools…`))'],
    ['children:o===`complete`?`Saving…`:`Done`', 'children:T3Win7LocaleText(o===`complete`?`Saving…`:`Done`)'],
    ['children:[c,l]}),t[2]=c,t[3]=l', 'children:[c,T3Win7LocaleText(l)]}),t[2]=c,t[3]=l'],
    ['children:[u,d]}),t[14]=e.disabled', 'children:[u,T3Win7LocaleText(d)]}),t[14]=e.disabled'],
    ['children:[r,n]}),t[1]=n,t[2]=i', 'children:[r,T3Win7LocaleText(n)]}),t[1]=n,t[2]=i'],
    ['}),`Agent tools are ready.`]}', '}),T3Win7LocaleText("Agent tools are ready.")]}'],
    ['children:d}),t[8]=d,t[9]=f', 'children:T3Win7LocaleText(d)}),t[8]=d,t[9]=f'],
    ['(0,C.jsx)(ee,{steps:V,currentStep:E,onStepChange:D,isStepDisabled:H})', '(0,C.jsx)(T3Win7DeviceSteps,{steps:V,currentStep:E,onStepChange:D,isStepDisabled:H})'],
  ],
  '_chat.pull-requests-CMtOuxMU.js': [
    ['function Zn(e){let t=(0,Y.c)(30)', 'function Zn(e){const tr=useT3Win7Locale();let t=(0,Y.c)(30)'],
    ['let g=i||p?`${n}: ${h.label}`:n,_=p?`${n}: ${h.label}`:void 0,v;', 'n=tr(n);i=tr(i);const summary=`${n}: ${tr(h.label)}`;let g=i||p?summary:n,_=p?summary:void 0,v;'],
    ['children:h.label}', 'children:T3Win7LocaleText(h.label)}'],
    ['children:s.label}', 'children:T3Win7LocaleText(s.label)}'],
    ['className:`flex-1`,children:n}),t[5]=n', 'className:`flex-1`,children:T3Win7LocaleText(n)}),t[5]=n'],
    ['(0,Z.jsx)(ae,{children:n}),t[3]=n', '(0,Z.jsx)(ae,{children:T3Win7LocaleText(n)}),t[3]=n'],
    ['className:`min-w-0 flex-1 truncate`,children:e.label}', 'className:`min-w-0 flex-1 truncate`,children:T3Win7LocaleText(e.label)}'],
    ['children:[(0,Z.jsx)(Tn,{option:e}),e.label]', 'children:[(0,Z.jsx)(Tn,{option:e}),T3Win7LocaleText(e.label)]'],
    ['(0,Z.jsx)(nn,{type:`search`,value:u,onFocus:d,onBlur:f,onChange:p,onKeyDown:m,placeholder:', '(0,Z.jsx)(T3Win7PullRequestProps,{component:nn,type:`search`,value:u,onFocus:d,onBlur:f,onChange:p,onKeyDown:m,placeholder:'],
    ['(0,Z.jsx)(j,{autoFocus:!0,busy:c.isPending,value:o,onChange:b,placeholder:', '(0,Z.jsx)(T3Win7PullRequestProps,{component:j,autoFocus:!0,busy:c.isPending,value:o,onChange:b,placeholder:'],
    ['(0,Z.jsx)(j,{autoFocus:!0,busy:c.isPending,value:o,onChange:l,placeholder:', '(0,Z.jsx)(T3Win7PullRequestProps,{component:j,autoFocus:!0,busy:c.isPending,value:o,onChange:l,placeholder:'],
    ['(0,Z.jsx)(O,{size:`icon-sm`,variant:`ghost`,"aria-label":`Search pull requests`', '(0,Z.jsx)(T3Win7PullRequestProps,{component:O,size:`icon-sm`,variant:`ghost`,"aria-label":`Search pull requests`'],
    ['(0,Z.jsx)(O,{size:o,variant:s,"aria-label":`Refresh pull requests`', '(0,Z.jsx)(T3Win7PullRequestProps,{component:O,size:o,variant:s,"aria-label":`Refresh pull requests`'],
    ['(0,Z.jsxs)(Cn,{ariaLabel:`Pull request scope`', '(0,Z.jsx)(T3Win7PullRequestProps,{component:Cn,ariaLabel:`Pull request scope`'],
    ['(0,Z.jsx)(Cn,{ariaLabel:`Pull requests breadcrumb`', '(0,Z.jsx)(T3Win7PullRequestProps,{component:Cn,ariaLabel:`Pull requests breadcrumb`'],
    ['children:[c,`Clear search`]', 'children:[c,T3Win7LocaleText("Clear search")]'],
    ['children:c?`Loading...`:`Load more pull requests`', 'children:T3Win7LocaleText(c?"Loading...":"Load more pull requests")'],
    ['(0,Z.jsxs)(Zt,{children:[`Nothing matches “`,r,`”`]})', '(0,Z.jsx)(Zt,{children:(0,Z.jsx)(T3Win7PullRequestSearchEmpty,{query:r})})'],
    ['(0,Z.jsx)(Zt,{children:m})', '(0,Z.jsx)(Zt,{children:T3Win7LocaleText(m)})'],
  ],
  'ScheduledTasksSettings-UHJVwP4j.js': [
    ['children:[M,`New task`]', 'children:[M,T3Win7LocaleText("New task")]'],
    ['onClick:bn,children:xn}', 'onClick:bn,children:T3Win7LocaleText(xn)}'],
    ['children:Mn[o]}', 'children:T3Win7LocaleText(Mn[o])}'],
    ['children:Mn[e]}', 'children:T3Win7LocaleText(Mn[e])}'],
    ['id:`scheduled-task-workspace`,children:(0,$.jsx)(Y,{children:Nt})', 'id:`scheduled-task-workspace`,children:(0,$.jsx)(Y,{children:T3Win7LocaleText(Nt)})'],
    ['className:`text-muted-foreground`,children:O}', 'className:`text-muted-foreground`,children:T3Win7LocaleText(O)}'],
  ],
};

const pullRequests = '_chat.pull-requests-CMtOuxMU.js';
const deviceSetup = 'DeviceSetup-BSEFF1gA.js';
const devicePresentation = `
function T3Win7DeviceSteps({steps, ...props}) {
  const translate = useT3Win7Locale();
  return (0,C.jsx)(ee, {...props, steps: steps.map(translate)});
}
`;
const pullRequestPresentation = `
function T3Win7PullRequestProps({component, ...props}) {
  const translate = useT3Win7Locale();
  for (const key of ["placeholder", "aria-label", "ariaLabel"]) {
    if (typeof props[key] === "string") props[key] = translate(props[key]);
  }
  return (0,Z.jsx)(component, props);
}
function T3Win7PullRequestSearchEmpty({query}) {
  return useT3Win7Locale()("Nothing matches “{query}”").replace("{query}", () => query);
}
`;

const stringProperties = {
  'ScheduledTasksSettings-UHJVwP4j.js': /\blabel:`([^`$]+)`/gu,
};

function replaceUnique(source, before, after, file) {
  if (source.split(before).length !== 2) throw new Error('T3 common locale anchor mismatch in ' + file + ': ' + before);
  return source.replace(before, () => after);
}

function patchFontSizeSearch(assets) {
  const file = 'settingsSearch-DjR_uMu-.js';
  const path = join(assets, file);
  let source = readFileSync(path, 'utf8');
  for (const [kind, terms] of Object.entries({
    Interface: 'typography family size system sans',
    Prompt: 'typography family size composer input',
    Code: 'typography family size monospace code blocks diffs file previews',
    Terminal: 'typography family size monospace output',
  })) {
    const before = 'title:`' + kind + ' font`,to:`/settings/appearance`,searchTerms:[`' + terms + '`]';
    source = replaceUnique(source, before, before.slice(0, -1) + ',`' + kind + ' font size`]', file);
  }
  source = replaceUnique(source, '...(e.searchTerms??[]).map(l)]',
    '...(e.searchTerms??[]).flatMap(term=>[l(term),l(n(term))])]', file);
  writeFileSync(path, source);
}

export function patchWin7CommonLocale(scratch) {
  const assets = join(scratch, 'apps/server/dist/client/assets');
  const translations = { ...common };
  for (const [file, entries] of Object.entries(messages)) {
    Object.assign(translations, entries);
    const path = join(assets, file);
    let source = readFileSync(path, 'utf8');
    const keys = { ...common, ...entries };
    const transform = (pattern, expression) => {
      source = source.replace(pattern, (match, value) => {
        if (!Object.hasOwn(keys, value)) return match;
        return match.slice(0, match.indexOf('`')) + expression(value);
      });
    };
    for (const [oldValue, newValue] of expressions[file] ?? []) {
      source = replaceUnique(source, oldValue, newValue, file);
    }
    transform(staticProperties, text);
    if (file === pullRequests) source += '\n' + pullRequestPresentation;
    else transform(ariaProperties, label);
    if (file === deviceSetup) source += '\n' + devicePresentation;
    if (stringProperties[file]) transform(stringProperties[file], label);
    if (file === main) {
      const exportAnchor = 'export{T3Win7LocaleText,useT3Win7Locale};';
      if (source.split(exportAnchor).length !== 2) throw new Error('Missing common locale runtime export');
      source = source.replace(exportAnchor, () => `function T3Win7CommonLabel(source){
        const snapshot=$ae();
        return snapshot.locale==="zh"?(snapshot.translations.zh?.["t3-win7:"+source]??source):source;
      }
      export{T3Win7LocaleText,useT3Win7Locale,T3Win7CommonLabel};`);
    } else {
      const imported = [...source.matchAll(/\bimport\{([^}]+)\}from["']\.\/main-fgzYaqEM\.js["']/gu)]
        .flatMap((match) => match[1].split(',').map((specifier) => specifier.trim()));
      const imports = ['T3Win7LocaleText', 'T3Win7CommonLabel', 'useT3Win7Locale'].filter((name) =>
        source.includes(name + '(') && !imported.includes(name));
      if (imports.length) source = 'import{' + imports.join(',') + '}from"./' + main + '";' + source;
    }
    writeFileSync(path, source);
  }
  const localePath = join(assets, locale);
  const source = readFileSync(localePath, 'utf8');
  const anchor = ';export{';
  if (source.split(anchor).length !== 2) throw new Error('Missing common locale catalog export');
  const catalog = Object.fromEntries(Object.entries(translations).map(([source, target]) => ['t3-win7:' + source, target]));
  writeFileSync(localePath, source.replace(anchor, () =>
    ';for(const [key,value] of Object.entries(' + JSON.stringify(catalog) + '))T[key]??=value;export{'));
  patchFontSizeSearch(assets);
}
