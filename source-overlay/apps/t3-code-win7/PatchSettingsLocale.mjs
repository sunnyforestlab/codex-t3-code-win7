import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const main = 'main-fgzYaqEM.js';
const zh = 'zh-P9d3p48U.js';
const chat = '_chat-DP8lnLFE.js';
const timeline = 'useTimelineFollow-LhvEtkdi.js';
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
  'Choices in every snooze menu, listed soonest first. Weekdays mean the next one after today.': '暂缓菜单中的选项按时间从近到远排列。星期几指今天之后的下一次。',
  'Automatically resume threads when their usage limits reset. You can cancel auto-resume in each thread.': '用量限制重置后自动继续会话。可以在各会话中取消自动继续。',
  'Snooze threads until their usage limits reset. Enable auto-resume to continue the agent after the reset.': '将会话暂缓至用量限制重置。启用自动继续后，Agent 会在重置后继续工作。',
  'Usage limits': '用量限制',
  'Text generation model': '文本生成模型',
  'Text generation model not saved': '文本生成模型设置未保存',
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
  'Reset all': '重置全部',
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
  'Path to the Codex binary used by this instance.': '此实例使用的 Codex 可执行文件路径。',
  'Codex binary path': 'Codex 可执行文件路径',
  'CODEX_HOME path': 'CODEX_HOME 路径',
  'Custom Codex home and config directory.': '自定义 Codex 主目录及配置目录。',
  'Shadow home path': '备用主目录路径',
  'Account-specific Codex home. Keeps auth.json separate while sharing state from CODEX_HOME.': '账号专用的 Codex 主目录。独立保存 auth.json，并与 CODEX_HOME 共享状态。',
  'Launch arguments': '启动参数',
  'Additional CLI arguments passed to codex app-server on session start.': '启动会话时传给 codex app-server 的附加命令行参数。',
  'API keys, base URLs, and other per-instance CLI settings.': 'API Key、基础 URL 和其他独立的实例命令行设置。',
  'Add variable': '添加变量',
  'Usage providers': '用量来源',
  'Add hub': '添加用量中心',
  'No hubs configured.': '尚未配置用量中心。',
  'Text generators': '文本生成器',
  'Add generator': '添加生成器',
  'Add a model API to write thread titles, commit messages, and other short text without starting a coding agent.': '添加用于生成会话标题、提交消息和其他短文本的模型 API，无需启动编程 Agent。',
  'Health check interval': '状态检查间隔',
  'Open provider settings': '打开供应商设置',
  'No provider available': '没有可用的供应商',
  'What should we build in': '想在哪个项目中开始？',
  'What should we build': '接下来做什么',
  'seconds': '秒',
  'When you return': '返回时',
  'Before the cache expires (beta)': '缓存过期前（测试版）',
  'When to compact an idle Claude thread over 200,000 tokens: after you return, just before its prompt cache expires, or never. Each Claude provider can override this.': '设置超过 200,000 个 token 的空闲 Claude 会话何时压缩。可选择返回时、提示词缓存将过期时或从不压缩。各 Claude 供应商可覆盖此设置。',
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
  'Search keybindings': '搜索快捷键',
  'Cancel new keybinding': '取消新增快捷键',
  'Open keybindings.json': '打开 keybindings.json',
  'New keybinding': '新增快捷键',
  'No keybindings match your search.': '没有匹配的快捷键。',
  'Reset to default': '恢复默认设置',
  'When': '生效条件',
  'When expression': '生效条件表达式',
  'The browser may claim some shortcuts first. The desktop app receives them all.': '浏览器可能会优先处理部分快捷键。桌面应用可以接收所有快捷键。',
  'Fix the expression above to continue editing visually.': '请先修正上方表达式，再继续使用可视化编辑器。',
  'T3 Code does not recognize this condition yet. It can still be saved, but it may not match unless the runtime provides it.': 'T3 Code 尚未识别此条件。可以保存，运行时提供该条件后才可能匹配。',
  'Unable to open keybindings file': '无法打开快捷键文件',
  'Unable to remove keybinding': '无法删除快捷键',
  'Unable to save keybinding': '无法保存快捷键',
  'The keybinding was not removed.': '快捷键未删除。',
  'The keybinding was not saved.': '快捷键未保存。',
  'The keybindings file was not opened.': '快捷键文件未打开。',
  'Boring sidebar (group by project)': '简洁侧边栏（按项目分组）',
  'Fast worktree checkout': '快速检出工作树',
  'Guest links': '访客链接',
  'Linked environments': '已关联的环境',
  'Suggest next prompt': '建议下一条消息',
  'Two-line folder rows': '双行显示文件夹内的会话',
  'Group sidebar threads into project folders. Pinned threads stay on top, and Snoozed and Settled stay below the folders.': '将侧边栏会话按项目归入文件夹。置顶会话仍显示在顶部，暂缓和已收起的会话仍显示在文件夹下方。',
  'On a Mac, clone new worktrees from a checkout cached in the T3 home folder instead of writing every file. Uses Git’s normal checkout when it can’t. Turning it off deletes the cache.': '在 Mac 上，使用 T3 主目录中的缓存创建新工作树。缓存不可用时使用 Git 的常规检出方式。关闭后会删除缓存。',
  'Share a thread with a guest who watches it live in a browser and sends messages you approve. Sign in to T3 Connect to use guest links.': '登录 T3 Connect 后可共享访客链接。访客能在浏览器实时查看会话，他们发来的消息需要你批准。',
  'Show a predicted next message in the empty composer after a Claude or Codex turn. Tab uses it. Each is an extra cached request on your plan. Needs Codex 0.165+. Claude threads update on restart.': 'Claude 或 Codex 回合结束后，在空输入框中显示预测的下一条消息。按 Tab 采用，每条建议消耗套餐内一次额外的缓存请求。需要 Codex 0.165 或更高版本。Claude 会话在重启后应用。',
  'Show folder threads on two lines: the title, then the branch, pull request, and agent.': '文件夹内的会话分两行显示。第一行显示标题，第二行显示分支、拉取请求和 Agent。',
  'Loading open-source notices…': '正在加载开源许可声明…',
  'Open-source notices are unavailable': '无法获取开源许可声明',
  'Search open-source licenses': '搜索开源许可证',
  'Search licenses': '搜索许可证',
  'No licenses match that search.': '没有匹配的许可证。',
  'The license manifest could not load.': '无法加载许可证清单。',
  'The license manifest took too long to load.': '加载许可证清单超时。',
  'Project source': '项目源码',
  'Choose a project to manage its name, icon, checkouts and actions.': '选择项目后可管理其名称、图标、检出目录和操作。',
  'The shared name for this project group in the sidebar and thread lists.': '此项目分组在侧边栏和会话列表中使用的名称。',
  'Pinned projects come first in project pickers.': '置顶项目优先显示在项目选择器中。',
  'Project icon': '项目图标',
  'Choose icon': '选择图标',
  'Choose file': '选择文件',
  'Checkouts': '检出目录',
  'Import from t3.json': '从 t3.json 导入',
  't3.json is invalid': 't3.json 无效',
  'Add actions declared by this checkout without editing them first.': '直接添加此检出目录声明的操作。',
  'Different actions across checkouts': '各检出目录的操作不同',
  'No actions configured.': '尚未配置操作。',
  'Use global default': '使用全局默认设置',
  'Project title cannot be empty': '项目名称不能为空',
  'Commits & pull requests': '提交与拉取请求',
  'Source control providers': '源代码托管服务',
  'Server environment': '服务器环境',
  'Model for commit messages, pull request text, and branch or bookmark names. When disabled, use the text generation model configured for this environment.': '用于生成提交消息、拉取请求文本及分支或书签名称的模型。关闭后使用该环境配置的文本生成模型。',
  'Connect an environment to choose its source control writer model.': '连接环境后即可选择其源代码管理文案模型。',
  'Connect an environment to choose its review guide model.': '连接环境后即可选择其审查指南模型。',
  'Use the repository\'s pull request template when it has one.': '如果仓库提供拉取请求模板，则使用该模板。',
  'Your instructions shape commit messages and pull request titles and descriptions.': '这些指令用于指导生成提交消息、拉取请求标题和说明。',
  'Commit messages and pull request titles and descriptions match each project\'s history.': '提交消息、拉取请求标题和说明沿用各项目的历史风格。',
  'Rescan Git and hosting integrations': '重新检查 Git 和托管服务集成',
  'Apply instructions to all': '将指令应用到全部环境',
  'Manage on GitHub': '在 GitHub 上管理',
  'Sign out': '退出登录',
  'Loading scheduled tasks…': '正在加载定时任务…',
  'No scheduled tasks': '暂无定时任务',
  'No tasks match this environment and project selection.': '没有匹配所选环境和项目的任务。',
  'Connect an environment to manage scheduled tasks.': '连接环境后即可管理定时任务。',
  'Run a prompt automatically on an interval, at a fixed time, once at a set date, or when a webhook is called.': '可按间隔、固定时间、指定日期单次运行，或在收到 Webhook 请求时运行。',
  'Every interval': '按间隔',
  'At a time': '在固定时间',
  'Once': '单次',
  'On webhook': '收到 Webhook 时',
  'Run every': '运行间隔',
  'Run at': '运行时间',
  'Run on': '运行日期',
  'Disabled tasks stay saved but do not run.': '停用的任务会保留设置，停止运行。',
  'Deleting the thread also deletes this task.': '删除会话时也会删除此任务。',
  'No threads found.': '未找到会话。',
  'No refs found.': '未找到 Git 引用。',
  'Search threads': '搜索会话',
  'Search all threads...': '搜索所有会话…',
  'Search refs...': '搜索 Git 引用…',
  'The URL appears after you save.': '保存后显示网址。',
  'Require signature': '要求签名',
  'Reject requests without a valid HMAC-SHA256 signature of the body.': '请求正文缺少有效的 HMAC-SHA256 签名时会被拒绝。',
  'Each request runs the prompt. Use {{body.path}}, {{headers.name}}, {{query.name}}, {{body}} or {{request}} in the prompt; only what it names reaches the agent.': '每次请求都会运行提示词。在提示词中可使用 {{body.path}}、{{headers.name}}、{{query.name}}、{{body}} 或 {{request}}。只有引用的内容会传给 Agent。',
  'Could not load scheduled tasks': '无法加载定时任务',
  'Could not update scheduled task': '无法更新定时任务',
  'Add a 1Password account, then pick it as the source of a provider variable.': '添加 1Password 账号后，即可将其选为供应商变量的来源。',
  'No secret providers configured.': '尚未配置密钥供应商。',
  'Connect an environment to manage the secret providers its provider variables read from.': '连接环境后即可管理为其供应商变量提供值的密钥供应商。',
  'Environment-wide setting. Select an environment to change it.': '此设置适用于整个环境。请选择要修改的环境。',
  'Remove provider': '移除供应商',
  'The account shorthand, sign-in address without https://, or ID that op account list shows.': '填写 op account list 显示的账号简称、去掉 https:// 的登录地址或 ID。',
  'Connect an environment to view its settings and access.': '连接环境后即可查看其设置和访问权限。',
  'Add environment': '添加环境',
  'No environment selected': '未选择环境',
  'No saved remote environments': '暂无已保存的远程环境',
  'No linked environments': '暂无已关联的环境',
  'Link an environment': '关联环境',
  'Authorized clients': '已授权的客户端',
  'Create pairing link': '创建配对链接',
  'Pairing code': '配对码',
  'No pairing links or client sessions.': '暂无配对链接或客户端会话。',
  'Remove from this device': '从此设备移除',
  'Require approval for new devices': '新设备连接时要求批准',
  'Devices that sign in to your T3 Connect account wait until someone already connected here approves them.': '登录你的 T3 Connect 账号的设备，需要由已连接的用户批准后才能接入。',
  'Open logs folder': '打开日志文件夹',
  'Refresh telemetry snapshot': '刷新遥测快照',
  'Live process tree': '实时进程树',
  'Live Processes': '运行中的进程',
  'Resource History': '资源使用历史',
  'Trace Diagnostics': '跟踪诊断',
  'No retained process samples in this window.': '此时间范围内没有保留的进程样本。',
  'Waiting for the native process monitor.': '正在等待本机进程监视器。',
  'Send traces, metrics, and logs to an OTLP HTTP receiver. Restart the server to apply. Environment variables override these settings.': '将跟踪、指标和日志发送到 OTLP HTTP 接收端。重启服务器后生效。环境变量优先于这些设置。',
  'OpenTelemetry export': 'OpenTelemetry 导出',
  'Clean up transcripts': '整理转录文本',
  'Cleanup model': '转录整理模型',
  'Correction cue': '口述纠错提示词',
  'Dictation shortcut': '听写快捷键',
  'Microphone': '麦克风',
  'Refresh microphones': '刷新麦克风列表',
  'Test microphone': '测试麦克风',
  'Could not access the microphone.': '无法访问麦克风。',
  'Record ten seconds and play it back. The audio stays on this device.': '录制十秒并回放。音频保存在此设备上。',
  'Streaming transcription': '流式转录',
  'Voice input uses the first connected microphone in this list.': '语音输入会使用列表中第一个已连接的麦克风。',
  'Loading transcription models…': '正在加载转录模型…',
  'No transcription model matches.': '没有匹配的转录模型。',
  'Search transcription models': '搜索转录模型',
  'Search models': '搜索模型',
  'Search languages': '搜索语言',
  'Remove filler words': '移除语气词',
  'Silence filtering': '静音过滤',
  'Translate to English': '翻译成英语',
  'Speak any language and get English text.': '使用任意语言口述，输出英语文本。',
  'Allow snapshots': '允许截图',
  'Capture is ready': '截图功能已就绪',
  'Check capture access': '检查截图权限',
  'Capture the window you\'re using.': '截取当前正在使用的窗口。',
  'Enable T3 Code SnapShots to start capturing windows.': '启用 T3 Code SnapShots 后即可截取窗口。',
  'Animate captured windows into your draft.': '以动画将窗口截图加入草稿。',
  'Change shortcut': '修改快捷键',
  'Press your shortcut. Esc cancels.': '按下要使用的快捷键。按 Esc 取消。',
  'Shortcut saved': '快捷键已保存',
  'Shortcut permissions': '快捷键权限',
  'Review changes': '查看变更',
  'Troubleshooting': '故障排查',
  'Appearance mode': '外观模式',
  'Panel animation duration': '面板动画时长',
  'Terminal font preview': '终端字体预览',
  'Find in thread': '在会话中查找',
  'Open full screen': '全屏打开',
  'Cancel editing queued message': '取消编辑排队消息',
  'Editing in the composer': '正在输入框中编辑',
  'Queued message is no longer queued': '该消息已离开队列',
  'Queued message not updated': '排队消息未更新',
  'Added to the composer': '已添加到输入框',
  'The task is in the composer. Read it over, then send.': '任务已添加到输入框。检查后即可发送。',
  'Action failed': '操作失败',
  'Could not copy plan': '无法复制计划',
};

const settingsChunks = /^(?:_chat\.settings[.-]|SettingsPanels-|SettingsScopeNotice-|AdvancedSettings-|ProviderSettingsForm-|AddProviderInstanceDialog-|ConnectionsSettings-|IntegrationsSettings-|ScheduledTasksSettings-|ProjectDefaultsSettings-|StorageSettings-).*\.js$/u;

const searchControls = {
  '_chat.settings.keybindings-Cn367i8-.js': ['q', 'ce', ['Search keybindings']],
  '_chat.settings.open-source-licenses-BCJjFBK-.js': ['K', 'h|j', ['Search open-source licenses', 'Search licenses']],
  'ScheduledTasksSettings-UHJVwP4j.js': ['$', 'G', ['Search threads', 'Search all threads...', 'Search refs...']],
  '_chat.settings.voice-nLusQQn6.js': ['$', 'G|Rt|ie', ['Search transcription models', 'Search models', 'Search languages']],
};

const visibleProperties = /\b(children|description|title|message):`([^`$]*)`/gu;

function translateVisibleText(body, properties = visibleProperties) {
  return body.replace(properties, (match, property, label) =>
    Object.hasOwn(messages, label) ? `${property}:${text(label)}` : match);
}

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

  edit('ProviderSettingsForm-BcrF3pSC.js', (replace) => {
    replace('children:n.label}', 'children:T3Win7LocaleText(n.label)}', 2);
    replace('children:n.description}', 'children:T3Win7LocaleText(n.description)}', 2);
  });

  edit('AddProviderInstanceDialog-tcLOmk1i.js', (replace) => {
    replace('children:[p,`Add variable`]', 'children:[p,T3Win7LocaleText("Add variable")]');
  });

  edit('_chat.settings.providers-CMJUN38O.js', (replace) => {
    replace('children:[qt.title,', 'children:[T3Win7LocaleText(qt.title),');
    replace('"aria-hidden":!0}),`Add hub`]', '"aria-hidden":!0}),T3Win7LocaleText("Add hub")]');
    replace('"aria-hidden":!0}),`Add generator`]', '"aria-hidden":!0}),T3Win7LocaleText("Add generator")]');
  });

  edit(chat, (replace) => {
    replace('C?`Open provider settings`:`No provider available`', 'T3Win7LocaleText(C?"Open provider settings":"No provider available")');
    replace('children:`What should we build in`', 'children:T3Win7LocaleText("What should we build in")');
    replace('children:[`What should we build`,', 'children:[T3Win7LocaleText("What should we build"),');
    replace('children:` in`', 'children:T3Win7LocaleText(" in")');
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
    const body = source.slice(0, boundary);
    const patched = translateVisibleText(body);
    const control = searchControls[name];
    if (control) {
      const [jsx, components, labels] = control;
      const factory = jsx === '$' ? '\\$' : jsx;
      const search = new RegExp(`\\(0,${factory}\\.jsx\\)\\((${components}),\\{([^{}]+)\\}\\)`, 'gu');
      const localized = patched.replace(search, (match, component, props) => {
        const caption = /(?:placeholder|"aria-label"):`([^`]+)`/gu;
        if (![...props.matchAll(caption)].some(([, label]) => labels.includes(label))) return match;
        return `(0,${jsx}.jsx)(T3Win7LocalizedSearch,{control:${component},${props}})`;
      });
      if (localized === patched) throw new Error(`T3 locale search controls not found in ${name}`);
      const helper = `\nfunction T3Win7LocalizedSearch({control,...props}){const t=useT3Win7Locale();for(const name of ["placeholder","aria-label"]){if(typeof props[name]==="string")props[name]=t(props[name])}return (0,${jsx}.jsx)(control,props)}`;
      staged.set(name, localized + helper + source.slice(boundary));
    } else if (patched !== body) {
      staged.set(name, patched + source.slice(boundary));
    }
  }

  edit(chat, (replace) => {
    replace('onClick:r.onCancelEdit,children:`Cancel`', 'onClick:r.onCancelEdit,children:T3Win7LocaleText("Cancel")');
    replace('(0,$.jsx)(fr,{size:`xs`,variant:`ghost`,"aria-label":`Cancel editing queued message`',
      '(0,$.jsx)(T3Win7ChatControl,{control:fr,"aria-label":`Cancel editing queued message`,size:`xs`,variant:`ghost`');
  });
  edit(timeline, (replace) => {
    replace('(0,$.jsx)(Po,{ref:n,type:`search`,size:`sm`,value:e.query,"aria-label":`Find in thread`,placeholder:`Find in thread`',
      '(0,$.jsx)(T3Win7ChatControl,{control:Po,ref:n,type:`search`,size:`sm`,value:e.query,"aria-label":`Find in thread`,placeholder:`Find in thread`');
    replace('(0,$.jsxs)(Fo,{variant:`popover`,size:`lg`,onContextMenu:Kd,role:`search`,"aria-label":`Find in thread`',
      '(0,$.jsx)(T3Win7ChatControl,{control:Fo,variant:`popover`,size:`lg`,onContextMenu:Kd,role:`search`,"aria-label":`Find in thread`');
  });
  for (const [name, labels] of [
    [chat, ['Editing in the composer', 'Queued message is no longer queued', 'Queued message not updated',
      'Added to the composer', 'The task is in the composer. Read it over, then send.', 'Action failed']],
    [timeline, ['Open full screen', 'Could not copy plan']],
  ]) {
    const source = load(name);
    const boundary = source.indexOf(`\n//# sourceMappingURL=${name}.map`);
    if (boundary < 0) throw new Error(`T3 locale chunk boundary not found in ${name}`);
    const body = source.slice(0, boundary).replace(visibleProperties, (match, property, caption) =>
      labels.includes(caption) ? `${property}:${text(caption)}` : match);
    const helper = '\nfunction T3Win7ChatControl({control,...props}){const t=useT3Win7Locale();for(const key of ["aria-label","placeholder"]){if(props[key]!==void 0)props[key]=t(props[key])}return (0,$.jsx)(control,props)}';
    staged.set(name, body + helper + source.slice(boundary));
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
