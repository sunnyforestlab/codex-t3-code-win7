import { i as interop } from './rolldown-runtime-COiEfhsA.js';
import { t as react } from './react-BP46yLMB.js';
import { t as runtime } from './jsx-runtime-BQExFN_X.js';
import { lf as command } from './utils-CwRPUyFv.js';
import { t as useCommand } from './use-atom-command-VK45K6VU.js';
import { r as sessionAllows } from './session-FBcvpYqx.js';
import { t as clientRuntime } from './runtime-Dcq9ff7w.js';
import { useT3Win7Locale } from './main-fgzYaqEM.js';

const React = interop(react(), 1);
const { jsx, jsxs } = interop(runtime(), 1);
const operation = command(clientRuntime, { label: 'codex-settings', tag: 't3Win7.codexSettings' });

const chinese = {
  'Codex plugins': 'Codex 插件',
  'Installed': '已安装',
  'Available to install': '可安装',
  'Codex profile': 'Codex 配置',
  'This Codex profile’s defaults': '此 Codex 配置的默认设置',
  'Use and generate memory across chats': '跨会话使用并生成记忆',
  'Use memory': '使用记忆',
  'Generate memory': '生成记忆',
  'Memory for this chat': '仅此聊天的记忆设置',
  'This setting controls whether this chat can contribute to future memories.': '此设置控制是否允许从这条会话生成可供后续会话使用的记忆。',
  'Allow memory generation': '允许生成记忆',
  'Disable memory generation': '停用记忆生成',
  'Codex marked this chat’s context as ineligible for memory.': 'Codex 已标记此会话的上下文不适合生成记忆。',
  'Enable memory': '启用记忆',
  'Disable memory': '停用记忆',
  'Enabled': '已启用',
  'Disabled': '已停用',
  'Enable': '启用',
  'Disable': '停用',
  'Install': '安装',
  'Uninstall': '卸载',
  'Close': '关闭',
  'Loading…': '正在加载…',
  'Connect an environment first.': '请先连接一个环境。',
  'Unable to read Codex profiles.': '无法读取 Codex 配置。',
  'No enabled Codex profiles.': '没有已启用的 Codex 配置。',
  'No plugins in this list.': '此列表没有插件。',
  'Some marketplaces could not be loaded.': '部分插件市场未能加载。',
  'Authorization at installation': '安装时授权',
  'Authorization when used': '使用时授权',
  'Authorization required': '需要授权',
  'Skills': '技能',
  'Services': '服务',
  'MCP servers': 'MCP 服务',
  'Try again': '重试',
  'Profile changes may require a new chat for an existing Codex session.': '正在使用的 Codex 会话可能需要新建聊天才能应用配置变更。',
  'Codex could not complete this operation.': 'Codex 无法完成此操作。',
  'Invalid memory setting.': '记忆设置无效。',
  'A higher priority Codex setting overrides this value.': '存在优先级更高的 Codex 设置，此值无法生效。',
  'Enable memory generation for this Codex profile first.': '请先在此 Codex 配置中启用记忆生成。',
  'The remote thread store does not expose this chat’s memory mode.': '远程会话存储未提供此会话的记忆模式。',
  'Codex has not saved a readable memory mode for this chat.': 'Codex 尚未为这条会话保存可读取的记忆模式。',
  'Codex could not confirm the saved memory mode.': 'Codex 无法确认保存后的记忆模式。',
  'Codex could not find this plugin in the selected scope.': 'Codex 未在所选范围找到此插件。',
  'This action is unavailable for the selected plugin.': '所选插件不支持此操作。',
  'Codex could not confirm the saved plugin state.': 'Codex 无法确认保存后的插件状态。',
  'Open a Codex chat first.': '请先打开 Codex 会话。',
  'Start a Codex chat before changing its memory mode.': '请先发送消息启动 Codex 会话，再修改此会话的记忆模式。',
  'Select a Codex profile first.': '请选择一个 Codex 配置。',
  'This Codex profile is unavailable.': '此 Codex 配置不可用。',
};

function useSettingsRequest(environmentId) {
  const run = useCommand(operation, { reportFailure: false, reportDefect: false });
  return React.useCallback(async (input) => {
    const exit = await run({ environmentId, input });
    if (exit._tag !== 'Success') return { error: 'Codex could not complete this operation.' };
    return exit.value;
  }, [environmentId, run]);
}

function button(label, onClick, disabled = false) {
  return jsx('button', { type: 'button', onClick, disabled,
    className: 'rounded border px-2 py-1 text-sm hover:bg-muted disabled:opacity-50', children: label });
}

function message(text, role = 'status') {
  return jsx('p', { role, className: 'text-sm text-muted-foreground', children: text });
}

export function T3Win7CodexSettingsPage({ environmentId, profiles }) {
  const t = useT3Win7Locale();
  const [selected, select] = React.useState('');
  if (!environmentId) return message(t('Connect an environment first.'));
  if (!profiles?.length) return message(t('No enabled Codex profiles.'));
  const instanceId = profiles.some((profile) => profile.instanceId === selected) ? selected : profiles[0].instanceId;
  return jsxs('section', { className: 'flex flex-col gap-4', children: [
    jsx('h2', { className: 'text-lg font-semibold', children: t('Codex plugins') }),
    jsxs('label', { className: 'flex items-center gap-2 text-sm', children: [t('Codex profile'),
      jsx('select', { className: 'rounded border bg-background p-1', value: instanceId, onChange: (event) => select(event.target.value),
        children: profiles.map((profile) => jsx('option', { value: profile.instanceId,
          children: `${profile.displayName} (${profile.instanceId})` }, profile.instanceId)) })] }),
    jsx(T3Win7CodexProfile, { environmentId, instanceId }, `${environmentId}:${instanceId}`),
  ] });
}

function T3Win7CodexProfile({ environmentId, instanceId }) {
  const t = useT3Win7Locale();
  const request = useSettingsRequest(environmentId);
  const run = React.useCallback((input) => request({ ...input, instanceId }), [request, instanceId]);
  const [available, setAvailable] = React.useState(false);
  const [listing, setListing] = React.useState(null);
  const [memory, setMemory] = React.useState(null);
  const [details, setDetails] = React.useState(null);
  const [auth, setAuth] = React.useState([]);
  const [error, setError] = React.useState(null);
  const [busy, setBusy] = React.useState(false);
  const [reload, setReload] = React.useState(0);
  React.useEffect(() => {
    let active = true;
    setListing(null);
    run({ action: 'plugins', available }).then((result) => { if (active) setListing(result); });
    return () => { active = false; };
  }, [run, available, reload]);
  React.useEffect(() => {
    let active = true;
    run({ action: 'memory' }).then((result) => { if (active) setMemory(result); });
    return () => { active = false; };
  }, [run, reload]);

  async function act(action, plugin, enabled) {
    setBusy(true);
    setError(null);
    try {
      const result = await run({ action, available, enabled, pluginId: plugin?.id, store: plugin?.store });
      if (result.error) { setError(result.error); return; }
      if (action === 'details') setDetails({ label: plugin.label, ...result });
      else {
        setDetails(null);
        setAuth(result.apps ?? []);
        setReload((value) => value + 1);
      }
    } finally { setBusy(false); }
  }

  return jsxs(React.Fragment, { children: [
    jsxs('div', { className: 'flex gap-2', children: [false, true].map((value) => jsx('button', {
      type: 'button', 'aria-pressed': value === available, disabled: busy,
      className: 'rounded border px-2 py-1 text-sm aria-pressed:bg-muted', onClick: () => { setDetails(null); setAvailable(value); },
      children: t(value ? 'Available to install' : 'Installed'),
    }, String(value))) }),
    error ? message(t(error), 'alert') : null,
    auth.length ? message(`${t('Authorization required')} · ${auth.join(', ')}`) : null,
    listing?.incomplete ? message(t('Some marketplaces could not be loaded.')) : null,
    !listing ? message(t('Loading…')) : listing.error ? jsxs('div', { children: [message(t(listing.error), 'alert'),
      button(t('Try again'), () => setReload((value) => value + 1), busy)] }) :
      listing.plugins.length === 0 ? message(t('No plugins in this list.')) :
        jsx('ul', { className: 'divide-y rounded border', children: listing.plugins.map((plugin) => jsxs('li', {
          className: 'flex flex-wrap items-center justify-between gap-2 p-2', children: [
            jsxs('div', { className: 'flex flex-col items-start', children: [button(plugin.label, () => act('details', plugin), busy),
              jsx('span', { className: 'text-xs text-muted-foreground', children: plugin.storeLabel })] }),
            jsxs('div', { className: 'flex gap-2', children: plugin.installed ? [
              button(t(plugin.enabled ? 'Disable' : 'Enable'), () => act('set-plugin', plugin, !plugin.enabled), busy),
              button(t('Uninstall'), () => act('uninstall', plugin), busy),
            ] : [button(t('Install'), () => act('install', plugin), busy || !plugin.canInstall)] }),
          ],
        }, `${plugin.store}:${plugin.id}`)) }),
    details ? jsxs('section', { className: 'flex flex-col items-start gap-2 rounded border p-3', children: [
      jsx('h3', { className: 'font-semibold', children: details.label }),
      details.description ? message(details.description) : null,
      message(t(details.authPolicy === 'ON_INSTALL' ? 'Authorization at installation' : 'Authorization when used')),
      ...[['Skills', details.skills], ['Services', details.apps], ['MCP servers', details.mcpServers]].map(([label, items]) =>
        items.length > 0 ? jsxs('div', { children: [jsx('h4', { className: 'font-medium', children: t(label) }),
          jsx('ul', { children: items.map((item) => jsx('li', { className: 'text-sm text-muted-foreground',
            children: typeof item === 'string' ? item : [item.name, item.isAccessible === false ? ` · ${t('Authorization required')}` : '',
              item.description ? ` · ${item.description}` : ''] }, typeof item === 'string' ? item : item.name)) })] }, label) : null),
      button(t('Close'), () => setDetails(null)),
    ] }) : null,
    message(t('Profile changes may require a new chat for an existing Codex session.')),
    jsxs('section', { className: 'flex flex-col items-start gap-2 border-t pt-4', children: [
      jsx('h3', { className: 'font-semibold', children: t('This Codex profile’s defaults') }),
      !memory ? message(t('Loading…')) : memory.error ? message(t(memory.error), 'alert') : jsxs(React.Fragment, { children: [
        message(`${t('Generate memory')} · ${t(memory.generate ? 'Enabled' : 'Disabled')}`),
        message(`${t('Use memory')} · ${t(memory.use ? 'Enabled' : 'Disabled')}`),
        button(t(memory.generate && memory.use ? 'Disable memory' : 'Enable memory'),
          () => act('set-memory', null, !(memory.generate && memory.use)), busy),
      ] }),
    ] }),
  ] });
}

export function T3Win7ThreadMemory({ environmentId, threadId }) {
  const t = useT3Win7Locale();
  const request = useSettingsRequest(environmentId);
  const [open, setOpen] = React.useState(false);
  const [result, setResult] = React.useState(null);
  const [busy, setBusy] = React.useState(false);
  if (!sessionAllows(environmentId, 'orchestration:operate')) return null;

  async function update(action, enabled) {
    setBusy(true);
    try { setResult(await request({ action, threadId, enabled })); }
    finally { setBusy(false); }
  }

  return jsxs('div', { className: 'relative shrink-0', children: [
    button(t('Memory for this chat'), () => {
      if (!open) { setResult(null); void update('thread-memory'); }
      setOpen(!open);
    }),
    open ? jsxs('div', { className: 'absolute right-0 top-full z-30 flex w-64 flex-col items-start gap-2 rounded border bg-background p-3 shadow', children: [
      message(t('This setting controls whether this chat can contribute to future memories.')),
      busy ? message(t('Loading…')) : result?.error ? message(t(result.error), 'alert') :
        result?.mode === 'polluted' ? message(t('Codex marked this chat’s context as ineligible for memory.')) :
          result?.mode ? button(t(result.mode === 'enabled' ? 'Disable memory generation' : 'Allow memory generation'),
            () => update('set-thread-memory', result.mode !== 'enabled')) : null,
    ] }) : null,
  ] });
}
