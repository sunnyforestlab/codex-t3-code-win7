import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const main = 'main-fgzYaqEM.js';
const catalog = 'zh-P9d3p48U.js';
const messages = {};

function key(source, translation) {
  if (messages[source] !== undefined && messages[source] !== translation) {
    throw new Error(`Conflicting action translation: ${source}`);
  }
  messages[source] = translation;
  return JSON.stringify(source);
}

const literal = (source) => '`' + source.replace(/\\/g, '\\\\').replace(/`/g, '\\`') + '`';
const value = (source, translation) => `T3Win7ActionText(${key(source, translation)})`;
const text = (source, translation) => `T3Win7ActionLabel(${key(source, translation)})`;
const template = (source, translation, fields) => `T3Win7ActionText(${key(source, translation)},${fields})`;

function patchThreadActions(replace, isMain) {
  for (const title of isMain ? ['s.title'] : ['l.title']) {
    const archive = template('Archive thread "{title}"?', '归档会话「{title}」？', '{title:' + title + '}');
    const details = value('This hides the thread from the sidebar and keeps its conversation history.', '此会话将从侧边栏隐藏，聊天记录会保留。');
    replace('dialogs.confirm(' + literal('Archive thread "${' + title + '}"?') + ')', `dialogs.confirm([${archive},${details}].join("\\n"))`);
  }
  const confirmation = (title) => template('Delete thread "{title}"?', '删除会话「{title}」？', '{title:' + title + '}');
  for (const title of isMain ? ['e', 's.title'] : ['l.title']) {
    replace(literal('Delete thread "${' + title + '}"?'), confirmation(title));
  }
  replace(literal('This permanently clears conversation history for this thread.'),
    value('This permanently clears conversation history for this thread.', '此会话的聊天记录将被永久删除。'), isMain ? 2 : 1);

  if (isMain) {
    const bulk = template('Delete {count} selected threads?', '删除选中的 {count} 个会话？', '{count:o}');
    replace('`Delete ${o} thread${o===1?``:`s`}?`', bulk);
    replace(literal('This permanently clears conversation history for these threads.'),
      value('This permanently clears conversation history for these threads.', '所选会话的聊天记录将被永久删除。'));
    const menu = template('Delete ({count})', '删除所选会话（{count}）', '{count:o}');
    replace('label:`Delete`,destructive:!0,icon:`trash`',
      `label:${value('Delete thread', '删除会话')},destructive:!0,icon:\`trash\``);
    replace('label:`Delete (${o})`,destructive:!0,disabled:!BH(c)',
      `label:${menu},destructive:!0,disabled:!BH(c)`);
    replace('"aria-label":`Discard draft`', `"aria-label":${value('Discard draft', '丢弃草稿')}`, 2);
    replace('children:`Discard draft`', `children:${text('Discard draft', '丢弃草稿')}`, 2);
    const discardedOne = template('Discarded {count} draft', '已丢弃 {count} 份草稿', '{count:e.count}');
    const discardedMany = template('Discarded {count} drafts', '已丢弃 {count} 份草稿', '{count:e.count}');
    replace('function bk(e){return', `function bk(e){if(e.action==="Discarded")return e.count===1?${discardedOne}:${discardedMany};return`);
    replace(literal('Failed to restore draft'), value('Failed to restore draft', '恢复草稿失败'));
    replace(literal('The draft has new content.'), value('The draft has new content.', '草稿已填写新内容。无法恢复之前丢弃的内容。'));
    for (const [source, translation] of Object.entries({
      'Thread deleted, but navigation failed': '会话已删除，页面跳转失败',
      'Failed to delete thread': '删除会话失败',
      'Failed to delete threads': '删除所选会话失败',
    })) replace(literal(source), value(source, translation));
  }
  for (const [source, translation] of Object.entries({
    'Thread archived, but navigation failed': '会话已归档，页面跳转失败',
    'Failed to archive thread': '归档会话失败',
  })) replace(literal(source), value(source, translation));
}

export function patchWin7ActionLocale(scratch) {
  const assets = join(scratch, 'apps/server/dist/client/assets');
  function edit(name, apply) {
    const path = join(assets, name);
    let source = readFileSync(path, 'utf8');
    function replace(before, after, count = 1) {
      if (source.split(before).length !== count + 1) {
        throw new Error(`Action locale anchor mismatch in ${name}: ${before}`);
      }
      source = source.replaceAll(before, () => after);
    }
    function labels(entries) {
      for (const [source, translation, count] of entries) replace(literal(source), value(source, translation), count);
    }
    apply(replace, labels);
    if (name !== main && name !== catalog) {
      const imports = [...source.matchAll(/\bimport\{([^}]+)\}from["']\.\/main-fgzYaqEM\.js["']/g)]
        .flatMap((match) => match[1].split(',').map((specifier) => specifier.trim()));
      const missing = ['T3Win7ActionText', 'T3Win7ActionLabel'].filter((helper) =>
        source.includes(`${helper}(`) && !imports.includes(helper));
      if (missing.length) source = `import{${missing.join(',')}}from"./${main}";${source}`;
    }
    writeFileSync(path, source);
  }

  edit(main, (replace) => {
    patchThreadActions(replace, true);
    replace('function T3Win7LocaleText(source){', `export function T3Win7ActionText(source, fields){
  const snapshot=$ae();
  const message=snapshot.locale==="zh"?snapshot.translations.zh?.["t3-win7:action:"+source]??source:source;
  return fields?message.replace(/\\{([a-z]+)\\}/g,(token,field)=>Object.hasOwn(fields,field)?String(fields[field]):token):message;
}
export function T3Win7ActionLabel(source){
  return Z.jsx(T3Win7ActionLocalizedLabel,{source});
}
function T3Win7ActionLocalizedLabel({source}){
  X.useSyncExternalStore(Qae,$ae,$ae);
  return T3Win7ActionText(source);
}
function T3Win7LocaleText(source){`);
  });
  edit('_chat-DP8lnLFE.js', (replace, labels) => {
    patchThreadActions(replace, false);
    replace('_?`Add project script`:`Add action`', value('Add project script', '添加项目脚本'), 4);
    labels([
      ['Project scripts', '项目脚本'],
      ['Script actions', '项目脚本操作', 2],
      ['The script was deleted, but its keyboard shortcut could not be removed because permission changed.', '脚本已删除。权限变更导致其快捷键未能移除。'],
      ['Script not found.', '找不到此项目脚本。'],
    ]);
  });

  edit('projectScripts-Cy4bBik-.js', (replace, labels) => {
    labels([
      ['Add Action', '添加项目脚本'],
      ['Edit Action', '编辑项目脚本'],
      ['Actions are project-scoped commands you can run from the top bar or keybindings.', '项目脚本是在当前项目中运行的命令。可在顶部工具栏或按快捷键运行。'],
      ['This connection cannot change project actions.', '当前连接无权修改项目脚本。', 2],
      ['This connection cannot change keyboard shortcuts.', '当前连接无权修改键盘快捷键。'],
      ['Name', '脚本名称'],
      ['Name is required.', '请输入脚本名称。'],
      ['Choose icon', '选择图标'],
      ['Test', '测试', 2],
      ['Keybinding', '键盘快捷键'],
      ['Press shortcut', '按下快捷键'],
      ['Invalid keybinding.', '快捷键无效。'],
      ['Press a shortcut. Use ', '按下要绑定的快捷键。按 '],
      [' to clear. Shortcuts are environment-wide. Projects using the same action share its shortcut.', ' 清除。快捷键在整个环境中生效，使用同一脚本的项目共用该快捷键。'],
      ['Command', '要执行的命令'],
      ['Command is required.', '请输入要执行的命令。'],
      ['Preview URL (optional)', '预览地址（可选）'],
      ['Open this URL in the in-app preview when this action runs.', '运行脚本时，可以在应用内预览此地址。'],
      ['Run automatically on worktree creation', '创建工作树时自动运行'],
      ['Wait for it to finish before the agent starts', '等脚本运行完成后再启动 Agent'],
      ["Run in the thread's worktree when the thread settles", '会话标记为已处理时，在该会话的工作树中运行'],
      ['Stop this action when the thread settles', '会话标记为已处理时，停止正在运行的脚本'],
      ['Open preview automatically when this action runs', '运行脚本时自动打开预览'],
      ['Saving…', '正在保存…'],
      ['Save changes', '保存修改'],
      ['Save action', '保存项目脚本'],
      ['Failed to save action.', '保存项目脚本失败。', 3],
      ['Delete action', '删除项目脚本'],
      ['This action cannot be undone.', '删除此项目脚本后无法撤销。'],
      ['Cancel', '取消', 2],
    ]);
    replace('children:[`Delete action "`,se,`"?`]', `children:${template('Delete action "{name}"?', '删除项目脚本「{name}」？', '{name:se}')}`);
    replace('onClick:()=>l(y),children:`Delete`', `onClick:()=>l(y),children:${text('Delete script', '删除项目脚本')}`);
    replace('e.runOnWorktreeCreate?[`setup`]', `e.runOnWorktreeCreate?[${value('setup', '创建工作树时')}]`);
    replace('e.runOnSettle?[`on settle`]', `e.runOnSettle?[${value('on settle', '会话标记为已处理时')}]`);
  });

  edit('ConnectionsSettings-Cn_V7_jt.js', (replace, labels) => {
    labels([
      ['Limited to this machine.', '仅限本机。'],
      ['Only this machine can connect. Restart with a non-loopback host for remote pairing.', '仅限本机连接。若要配对远程客户端，请用非回环地址重启服务。'],
      ['Exposed on all interfaces.', '允许通过所有网络接口连接。'],
      ['Revoke others', '撤销其他客户端的访问权限'],
      ['Revoking…', '正在撤销访问权限…', 4],
      ['Revoke all other clients?', '撤销其他所有客户端的访问权限？'],
      ['Revoked 1 other client', '已撤销 1 个其他客户端的访问权限'],
      ['Other paired clients will need a new pairing link before reconnecting.', '其他已配对的客户端需要新的访问链接才能重新连接。'],
      ['Failed to revoke other clients.', '无法撤销其他客户端的访问权限。'],
      ['Could not revoke other clients', '撤销其他客户端的访问权限失败'],
      ['Create link', '创建访问链接', 3],
      ['Creating…', '正在创建访问链接…'],
      ['Generate a one-time link that another device can use to pair with this backend as an authorized client.', '生成一次性访问链接。其他设备可用它配对，取得访问此服务的权限。'],
      ['This connection can create access links but cannot view authorized clients.', '当前连接可以创建访问链接。查看已授权的客户端需要额外权限。'],
      ['Pairing link', '访问链接', 2],
      ['Pairing link scopes', '访问链接授予的权限'],
      ['Create a link on ', '在以下设备创建访问链接：'],
      [': Settings → Sharing & access → Authorized clients → Create link, then paste its code here.', '。打开「设置 → 共享与访问 → 已授权客户端 → 创建访问链接」，再将链接中的配对码粘贴到这里。'],
      ['Enable network access', '允许网络访问', 2],
      ['Enable network access?', '允许通过网络访问？'],
      ['Disable network access?', '关闭网络访问？'],
      ['Let your other devices connect to T3 Code over the network. Pair devices to give them access. T3 Code will restart.', 'T3 Code 将重启。其他设备配对后即可通过网络访问。'],
      ['Devices connected over your local network will disconnect. Existing tunnels, such as T3 Connect or Tailscale HTTPS, keep working. T3 Code will restart.', 'T3 Code 将重启。局域网上已连接的设备会断开，现有的 T3 Connect 或 Tailscale HTTPS 等隧道继续可用。'],
      ['Restart and enable', '重启并开启', 2],
      ['Restart and disable', '重启并关闭', 3],
      ['Approval for new devices is off, so a revoked device signed in to your T3 Connect account can connect again on its own.', '新设备审批已关闭。撤销权限后，登录同一 T3 Connect 账号的设备仍可自行重新连接。'],
      ['The device has to be approved here before it can connect again.', '设备必须在此处重新获得批准才能连接。'],
    ]);
    replace('T3Win7LocaleText("Create pairing link")', text('Create pairing link', '创建访问链接'));
    replace(literal('Revoked ${e.value} clients'), template('Revoked {count} clients', '已撤销 {count} 个客户端的访问权限', '{count:e.value}'));
    replace(literal('Revoke ${mr(t)}?'), template('Revoke access for {client}?', '撤销「{client}」的访问权限？', '{client:mr(t)}'));
  });

  edit('StorageSettings-Ba3LbVku.js', (replace, labels) => {
    labels([
      ['Artifacts and logs', '浏览器留存文件和日志', 2],
      ['Delete old browser artifacts', '清理过期浏览器留存文件', 2],
      ['Delete saved browser captures after this many days. Older capture links will no longer open.', '删除超过保留天数的浏览器截图等留存文件。对应的留存链接将无法打开。'],
      ['Delete old rotated logs', '清理过期轮转日志', 2],
      ['Delete inactive rotated log files after this many days. Current logs are kept.', '删除超过保留天数的已轮转日志文件，保留当前正在写入的日志。'],
      ['Browser artifacts', '浏览器留存文件'],
      ['Rotated logs', '轮转日志'],
      ['Cleanup', '清理', 4],
      ['Turn on a cleanup rule to use this.', '启用至少一条清理规则后，才能立即清理。'],
      ['Delete now', '按规则立即清理'],
      ['Deleting…', '正在清理…'],
      ['Last run', '上次清理'],
      ["Cleanup hasn't run yet.", '尚未执行清理。'],
      ['Could not load the last run.', '无法读取上次清理结果。'],
      ['Loading last run…', '正在读取上次清理结果…'],
      [': Nothing needed cleanup.', '：没有需要清理的项目。'],
    ]);
    replace('...x,description:(0,X.jsx)(`span`', `...x,title:${text('Delete now', '按规则立即清理')},description:(0,X.jsx)(\`span\``);
  });

  edit(catalog, (replace) => {
    const entries = Object.fromEntries(Object.entries(messages).map(([source, translation]) => [`t3-win7:action:${source}`, translation]));
    replace(';export{', `;Object.assign(T,${JSON.stringify(entries)});export{`);
  });
}
