import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const main = 'main-fgzYaqEM.js';
const translations = {
  'Switch response model for this thread': '切换此会话的回复模型',
  'Ask a side question in a new side chat': '在新的旁支会话中提问',
  'Same as /side': '同 /side',
  'Start a fresh session; earlier messages stay visible': '开始新的会话上下文，保留之前的消息',
  'Summarize the conversation and reduce context usage': '总结会话并减少上下文占用',
  'Set a goal Codex keeps working toward until it is done': '设定目标，让 Codex 持续工作直至完成',
  'Send this thread and Codex logs to OpenAI': '将此会话和 Codex 日志发送给 OpenAI',
  'Set the service tier T3 Code sends with provider requests': '设置 T3 Code 向供应商发送请求时使用的服务档位',
  'Run provider command': '运行供应商命令',
  'Run provider skill': '运行供应商技能',
  'Searching workspace skills...': '正在搜索工作区技能…',
  'Finding pull request...': '正在查找拉取请求…',
  'Searching workspace files...': '正在搜索工作区文件…',
  'No skills found. Try / to browse provider commands.': '未找到技能。输入 / 可浏览供应商命令。',
  'No matching files or folders.': '没有匹配的文件或文件夹。',
  'No matching command.': '没有匹配的命令。',
  'Pull requests are not available for this project.': '此项目无法使用拉取请求。',
  'Pull requests could not be read for this project.': '无法读取此项目的拉取请求。',
  'No pull requests found in this repository.': '此仓库中未找到拉取请求。',
  'system skill': '内置技能',
  'user skill': '用户技能',
  'repo skill': '仓库技能',
  'admin skill': '管理员技能',
  'Create or update a skill': '创建或更新技能',
  'Create or update a Codex skill with appropriately scoped instructions and any needed supporting resources.': '创建或更新 Codex 技能，包括适用范围明确的指令和所需的辅助资源。',
  'Install curated skills from openai/skills or other repos': '从 openai/skills 或其他仓库安装精选技能',
  'Install Codex skills into $CODEX_HOME/skills from a curated list or a GitHub repo path. Use when a user asks to list installable skills, install a curated skill, or install a skill from another repo (including private repos).': '从精选列表或 GitHub 仓库安装 Codex 技能到 $CODEX_HOME/skills。可列出可安装的技能，或从其他仓库（含私有仓库）安装技能。',
  'Build and enable a custom MCP statusline for the Codex CLI. Use when someone wants a provider that displays information in the terminal footer.': '为 Codex CLI 创建并启用自定义 MCP 状态栏，在终端底部显示信息。',
  'Generate or edit raster images when the task benefits from AI-created bitmap visuals such as photos, illustrations, textures, sprites, mockups, or transparent-background cutouts. Use when Codex should create a brand-new image, transform an existing image, or derive visual variants from references, and the output should be a bitmap asset rather than repo-native code or vector. Do not use when the task is better handled by editing existing SVG/vector/code-native assets, extending an established icon or logo system, or building the visual directly in HTML/CSS/canvas.': '生成或编辑位图，例如照片、插画、纹理、精灵图、样机或透明背景素材。可创建新图、修改现有图片或根据参考图制作变体。',
  'API first-timers, Codex/Work Q&A. If the user already has an OpenAI API integration, skip this skill for API questions and use the developer docs. Read this skill before answering how Codex or ChatGPT Work behaves, where to find a feature, or how to configure or troubleshoot this app or coding agent. This includes conversation history, model and cache behavior, instruction precedence, permissions, and tool availability. Use for API onboarding only when the user is connecting to the OpenAI API for the first time. Skip action requests, such as scheduling an automation, and tasks fully answered by supplied text or data.': '帮助首次接入 OpenAI API，并解答 Codex 或 ChatGPT Work 的功能、配置和排障问题。',
  'Perform a read-only, defect-first review of a specified code change and return every actionable finding. Use when another agent delegates review of uncommitted changes, a base-branch diff, a commit, or custom review instructions.': '只读审查指定的代码变更，优先查找缺陷并报告可处理的问题。',
  'Approve': '批准',
  'Decline': '拒绝',
  'Cancel': '取消',
  'Always allow this session': '在此会话中始终允许',
  'Allow all edits this session': '允许此会话中的所有编辑',
  'Always allow': '始终允许',
  'Allow once': '仅允许一次',
  'Allow for this thread': '在此会话中允许',
  'Reject': '拒绝',
  'More approval options': '更多审批选项',
  'More': '更多',
  'Waiting for approval': '等待审批',
  'Approval needed': '需要审批',
  'Command approval': '命令执行审批',
  'Command': '命令',
  'File change approval': '文件修改审批',
  'File change': '文件修改',
  'File read approval': '文件读取审批',
  'File to read': '要读取的文件',
  'App permission approval': '应用权限审批',
  'Permission request': '权限请求',
  'App access approval': '应用访问审批',
  'App access request': '应用访问请求',
  'Provider process is gone. Interrupt or restart the run to respond.': '供应商进程已退出。请中断或重新运行后再响应。',
  'Provider process is gone. Interrupt or restart the child thread to respond.': '供应商进程已退出。请中断或重启子会话后再响应。',
  'Approval from {thread}': '来自 {thread} 的审批请求',
  'Approval needed from ': '等待审批 · ',
  'Send feedback to decline this request': '发送反馈以拒绝此请求',
  'Send a message to decline and redirect the agent': '发送消息以拒绝此请求并给出新的指示',
  'Find in thread': '在会话中查找',
  'New thread on {branch}': '在 {branch} 分支新建会话',
  'Filter by {project}': '筛选项目 {project}',
  'Pin thread': '固定会话',
  'Unpin thread': '取消固定会话',
  'Settle thread': '标记会话为已处理',
  'Un-settle thread': '取消已处理标记',
  'Wake thread': '唤醒会话',
  'Snooze': '暂缓',
  'Custom…': '自定义…',
  'Rename thread': '重命名会话',
  'Regenerating…': '正在重新生成…',
  'Regenerate title': '重新生成标题',
  'Mark unread': '标为未读',
  'Share with guest': '与访客共享',
  'Show all projects': '显示所有项目',
  'Turn into project': '转为项目',
  'Auto-settle behavior': '自动收起会话',
  'Follow settings': '遵循设置',
  'Never': '从不',
  'Copy': '复制',
  'Path': '路径',
  'Branch': '分支',
  'Thread': '会话',
  'Thread ID': '会话 ID',
  'Project settings': '项目设置',
  'Archive thread': '归档会话',
  'Delete': '删除',
  'Discard draft': '丢弃草稿',
  'Settle ({count})': '标记为已处理（{count}）',
  'Snooze ({count})': '暂缓（{count}）',
  'Mark unread ({count})': '标为未读（{count}）',
  'Delete ({count})': '删除（{count}）',
  'Regenerate title ({count})': '重新生成标题（{count}）',
  'Regenerate titles ({count})': '重新生成标题（{count}）',
  'Unpin ({count})': '取消固定（{count}）',
  'In {count} minutes': '{count} 分钟后',
  'In {count} hours': '{count} 小时后',
  'In {count} days': '{count} 天后',
  'This morning': '今天上午',
  'This afternoon': '今天下午',
  'This evening': '今天晚上',
  'Tomorrow': '明天',
  'Next week': '下周',
  'Sunday': '星期日',
  'Monday': '星期一',
  'Tuesday': '星期二',
  'Wednesday': '星期三',
  'Thursday': '星期四',
  'Friday': '星期五',
  'Saturday': '星期六',
  'Next {weekday}': '下个{weekday}',
};

function t3Win7LocalizeThreadMenu(items, translate) {
  function localizeLabel({ id, label }) {
    if (id === 'new-thread-on-branch') {
      return translate('New thread on {branch}').replace('{branch}', () => label.slice('New thread on '.length));
    }
    if (id === 'filter-by-project' && label.startsWith('Filter by ')) {
      return translate('Filter by {project}').replace('{project}', () => label.slice('Filter by '.length));
    }
    if (id.startsWith('snooze:after:')) {
      const duration = /^In (\d+) (minute|hour|day)s?$/.exec(label);
      if (duration) {
        const [, count, unit] = duration;
        const translated = translate('In {count} ' + unit + 's');
        if (translated !== 'In {count} ' + unit + 's') return translated.replace('{count}', count);
      }
    }
    if (id.startsWith('snooze:at:') && /^Next (Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)$/.test(label)) {
      return translate('Next {weekday}').replace('{weekday}', () => translate(label.slice('Next '.length)));
    }
    const counted = /^(.*) \((\d+)\)$/.exec(label);
    if (counted) return translate(counted[1] + ' ({count})').replace('{count}', counted[2]);
    return translate(label);
  }
  return items.map((item) => ({
    ...item,
    label: localizeLabel(item),
    ...(item.id.startsWith('snooze:') && item.detail ? {
      detail: item.detail.replace(/^(Sun|Mon|Tue|Wed|Thu|Fri|Sat) /,
        (day) => translate({
          'Sun ': 'Sunday', 'Mon ': 'Monday', 'Tue ': 'Tuesday', 'Wed ': 'Wednesday',
          'Thu ': 'Thursday', 'Fri ': 'Friday', 'Sat ': 'Saturday',
        }[day]) + ' '),
    } : {}),
    ...(item.children ? { children: t3Win7LocalizeThreadMenu(item.children, translate) } : {}),
  }));
}

const text = (caption) => `T3Win7LocaleText(${JSON.stringify(caption)})`;

export function patchChatActionsLocale(scratch) {
  const assets = join(scratch, 'apps/server/dist/client/assets');
  function edit(name, apply) {
    const path = join(assets, name);
    let source = readFileSync(path, 'utf8');
    const replace = (before, after, count = 1) => {
      if (source.split(before).length !== count + 1) throw new Error(`Chat actions locale anchor mismatch in ${name}: ${before}`);
      source = source.replaceAll(before, () => after);
    };
    const editSection = (start, end, replacements) => {
      const begin = source.indexOf(start);
      const finish = source.indexOf(end, begin + start.length);
      if (begin < 0 || finish < 0) throw new Error(`Chat actions locale section mismatch in ${name}: ${start}`);
      const before = source.slice(begin, finish);
      let after = before;
      for (const [needle, replacement, count = 1] of replacements) {
        if (after.split(needle).length !== count + 1) throw new Error(`Chat actions locale anchor mismatch in ${name}: ${needle}`);
        after = after.replaceAll(needle, () => replacement);
      }
      replace(before, after);
    };
    apply(replace, editSection);
    if (name !== main && !name.startsWith('zh-')) {
      const imports = [...source.matchAll(/\bimport\{([^}]+)\}from["']\.\/main-fgzYaqEM\.js["']/g)]
        .flatMap((match) => match[1].split(',').map((specifier) => specifier.trim()));
      const missing = ['T3Win7LocaleText', 'useT3Win7Locale'].filter((helper) =>
        source.includes(`${helper}(`) && !imports.includes(helper));
      if (missing.length) source = `import{${missing.join(',')}}from"./${main}";${source}`;
    }
    writeFileSync(path, source);
  }

  edit(main, (replace) => {
    replace('function rL(e){', `${t3Win7LocalizeThreadMenu}
function t3Win7ThreadMenu(items){
  const snapshot=$ae();
  if(snapshot.locale!=="zh")return items;
  return t3Win7LocalizeThreadMenu(items,(source)=>snapshot.translations.zh?.["t3-win7:"+source]??source);
}
function rL(e){`);
    replace('r.contextMenu.show(rL({', 'r.contextMenu.show(t3Win7ThreadMenu(rL({');
    replace('snoozePresets:g}),t,n));', 'snoozePresets:g})),t,n));');
    replace('r.contextMenu.show(tL({hasPath:!!o,hasBranch:!!i.branch,hasProject:a!=null}),t,n)', 'r.contextMenu.show(t3Win7ThreadMenu(tL({hasPath:!!o,hasBranch:!!i.branch,hasProject:a!=null})),t,n)');
    replace('v=await yn(()=>n.contextMenu.show([...h?', 'v=await yn(()=>n.contextMenu.show(t3Win7ThreadMenu([...h?');
    replace('label:`Delete (${o})`,destructive:!0,disabled:!BH(c)}],e,t));', 'label:`Delete (${o})`,destructive:!0,disabled:!BH(c)}]),e,t));');
    replace('title:h,description:l.title', 'title:u===`approval`?T3Win7LocaleText(h):h,description:l.title');
  });

  edit('_chat-DP8lnLFE.js', (replace, editSection) => {
    replace('className:`max-w-24 truncate`,children:u}):l?(0,$.jsx)(NR,', 'className:`max-w-24 truncate`,children:T3Win7LocaleText(u)}):l?(0,$.jsx)(NR,');
    replace('className:`sr-only`,children:`Default`', `className:\`sr-only\`,children:${text('Default')}`);
    replace('className:`text-muted-foreground/70 text-xs`,children:`Default`', `className:\`text-muted-foreground/70 text-xs\`,children:${text('Default')}`, 2);
    replace('className:`text-secondary-label text-xs`,children:e.isLoading?', 'className:`text-secondary-label text-xs`,children:T3Win7LocaleText(e.isLoading?');
    replace('e.triggerKind===`path`?`No matching files or folders.`:`No matching command.`)})', 'e.triggerKind===`path`?`No matching files or folders.`:`No matching command.`))})');
    replace('className:`sr-only`,children:gd', 'className:`sr-only`,children:T3Win7LocaleText(gd)');
    replace('let w,T;t[34]===e.item.description?(w=t[35],T=t[36]):(w=(0,$.jsx)(We,{tabIndex:-1,render:C,children:e.item.description}),T=(0,$.jsx)(Cr,{children:e.item.description}),t[34]=e.item.description,t[35]=w,t[36]=T)',
      'const t3Win7T=useT3Win7Locale(),t3Win7Description=e.item.type===`slash-command`||e.item.type===`provider-slash-command`||e.item.type===`skill`?t3Win7T(e.item.description):e.item.description;let w,T;t[34]===t3Win7Description?(w=t[35],T=t[36]):(w=(0,$.jsx)(We,{tabIndex:-1,render:C,children:t3Win7Description}),T=(0,$.jsx)(Cr,{children:t3Win7Description}),t[34]=t3Win7Description,t[35]=w,t[36]=T)');
    replace('at?.supportsFeedback?`Send feedback to decline this request`:`Send a message to decline and redirect the agent`',
      'at?.supportsFeedback?t3Win7T("Send feedback to decline this request"):t3Win7T("Send a message to decline and redirect the agent")');
    editSection('function wD(e){', 'function TD(e){', [
      ['function wD(e){let t=', 'function wD(e){const t3Win7T=useT3Win7Locale();let t='],
      ['d=`Approval from ${n.title}`', 'd=t3Win7T("Approval from {thread}").replace("{thread}",()=>n.title)'],
      ['`Approval needed from `,n.title', `${text('Approval needed from ')},n.title`],
      ['children:`Provider process is gone. Interrupt or restart the child thread to respond.`', `children:${text('Provider process is gone. Interrupt or restart the child thread to respond.')}`],
    ]);
  });

  edit('useTimelineFollow-LhvEtkdi.js', (_, editSection) => {
    editSection('Pc=(0,Z.memo)(function(e){', 'function Fc(', [
      ['let t=(0,Q.c)(19)', 'const t3Win7T=useT3Win7Locale();let t=(0,Q.c)(20)'],
      ['if(t[0]!==a', 'if(t[19]!==t3Win7T||t[0]!==a'],
      ['let e=d.filter(Fc),n=d.filter(Ic),o;t[9]!==a', 'let e=d.filter(Fc),n=d.filter(Ic),o;t[19]!==t3Win7T||t[9]!==a'],
      ['"aria-description":e.warning', '"aria-description":e.warning?t3Win7T(e.warning):void 0', 2],
      ['children:e.label', 'children:t3Win7T(e.label)', 2],
      ['children:e.warning', 'children:t3Win7T(e.warning)', 2],
      ['"aria-label":`More approval options`', '"aria-label":t3Win7T("More approval options")', 2],
      ['children:l===`inline`?`More`:', 'children:l===`inline`?t3Win7T("More"):'],
      ['t[7]=f,t[8]=p}else', 't[7]=f,t[8]=p,t[19]=t3Win7T}else'],
    ]);
    editSection('yp=(0,Z.memo)(function(e){', 'function bp(', [
      ['let t=(0,Q.c)(30)', 'const t3Win7T=useT3Win7Locale();let t=(0,Q.c)(30)'],
      ['let l=n.detail||o.label,u;t[2]!==o.detailLabel', 'let l=n.detail||t3Win7T(o.label),detailLabel=t3Win7T(o.detailLabel),approvalLabel=t3Win7T(o.label),u;t[2]!==detailLabel'],
      ['"aria-label":o.detailLabel', '"aria-label":detailLabel'],
      ['t[2]=o.detailLabel', 't[2]=detailLabel'],
      ['`Waiting for approval`', text('Waiting for approval')],
      ['children:`Provider process is gone. Interrupt or restart the run to respond.`', `children:${text('Provider process is gone. Interrupt or restart the run to respond.')}`],
      ['t[25]!==o.label', 't[25]!==approvalLabel'],
      ['"aria-label":o.label', '"aria-label":approvalLabel'],
      ['t[25]=o.label', 't[25]=approvalLabel'],
    ]);
  });

  edit('zh-P9d3p48U.js', (replace) => {
    const catalog = Object.fromEntries(Object.entries(translations).map(([key, value]) => [`t3-win7:${key}`, value]));
    replace(';export{', `;Object.assign(T,${JSON.stringify(catalog)});export{`);
  });
}
