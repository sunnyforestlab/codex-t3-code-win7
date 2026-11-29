import { i as interop } from './rolldown-runtime-COiEfhsA.js';
import { t as react } from './react-BP46yLMB.js';
import { t as runtime } from './jsx-runtime-BQExFN_X.js';
import { lf as command } from './utils-CwRPUyFv.js';
import { t as useCommand } from './use-atom-command-VK45K6VU.js';
import { r as sessionAllows } from './session-FBcvpYqx.js';
import { t as clientRuntime } from './runtime-Dcq9ff7w.js';
import { n as useNavigate } from './useNavigate-2eWU8JWM.js';
import { useT3Win7Locale } from './main-fgzYaqEM.js';

const React = interop(react(), 1);
const { jsx, jsxs } = interop(runtime(), 1);
const operation = command(clientRuntime, { label: 'codex-cli-sessions', tag: 't3Win7.codexInterop' });

const chinese = {
  'Codex CLI sessions': 'Codex CLI 会话',
  'Codex profile': 'Codex 配置',
  'No enabled Codex profiles.': '没有已启用的 Codex 配置。',
  'No Codex CLI sessions in this folder.': '此文件夹下没有 Codex CLI 会话。',
  'Loading…': '正在加载…',
  'Close': '关闭',
  'Refresh': '刷新',
  'Load more': '加载更多',
  'View history': '查看历史',
  'Continue original session': '接续原会话',
  'Retry': '重试',
  'Create a copy': '创建副本',
  'Create a separate Codex session with a copy of this history?': '是否复制这段历史，并创建一条独立的 Codex 会话？',
  'The original session is open in another Codex client. You can view its history. Close the other client to continue here.': '另一个 Codex 客户端正在使用原会话。你可以查看历史。关闭占用会话的客户端后，即可在这里继续。',
  'No text messages.': '没有文本消息。',
  'You': '你',
  'Codex could not open this session.': 'Codex 无法打开此会话。',
  'Codex returned a different session.': 'Codex 返回了另一条会话。',
  'Codex session is outside this project.': '该 Codex 会话不在此项目中。',
  'This project is unavailable.': '此项目不可用。',
  'This Codex profile is unavailable.': '此 Codex 配置不可用。',
  'Select a Codex profile with a model.': '请选择包含可用模型的 Codex 配置。',
};

function button(label, onClick, disabled = false) {
  return jsx('button', { type: 'button', onClick, disabled,
    className: 'rounded border px-2 py-1 text-sm hover:bg-muted disabled:opacity-50', children: label });
}

function SessionsDialog({ environmentId, projectId, threadId, onClose, t }) {
  const dialog = React.useRef(null);
  const run = useCommand(operation, { reportFailure: false, reportDefect: false });
  const navigate = useNavigate();
  const writable = sessionAllows(environmentId, 'orchestration:operate');
  const [profiles, setProfiles] = React.useState([]);
  const [instanceId, setInstance] = React.useState('');
  const [rows, setRows] = React.useState([]);
  const [cursor, setCursor] = React.useState(null);
  const [preview, setPreview] = React.useState(null);
  const [busySession, setBusySession] = React.useState(null);
  const [working, setWorking] = React.useState(false);
  const [error, setError] = React.useState(null);

  React.useEffect(() => { dialog.current?.showModal(); }, []);
  const request = React.useCallback(async (action, input = {}) => {
    const response = await run({ environmentId, input: { action, projectId, threadId, ...input } });
    return response._tag === 'Success' ? response.value : { error: 'Codex could not open this session.' };
  }, [run, environmentId, projectId, threadId]);

  const operate = async (work) => {
    setWorking(true);
    setError(null);
    try { await work(); }
    catch { setError('Codex could not open this session.'); }
    finally { setWorking(false); }
  };

  const list = async (profile, next = null) => {
    if (!next) {
      setRows([]);
      setCursor(null);
      setPreview(null);
      setBusySession(null);
    }
    const data = await request('list', { instanceId: profile, ...(next ? { cursor: next } : {}) });
    if (data.error) return setError(data.error);
    setRows((current) => next ? [...current, ...data.rows] : data.rows);
    setCursor(data.cursor);
  };

  React.useEffect(() => {
    let live = true;
    setWorking(true);
    request('profiles').then(async (data) => {
      if (!live) return;
      if (data.error) { setError(data.error); return; }
      setProfiles(data.profiles);
      const profile = data.profiles.find((row) => row.instanceId === 'codex') ?? data.profiles[0];
      if (!profile) return;
      setInstance(profile.instanceId);
      const sessions = await request('list', { instanceId: profile.instanceId });
      if (live) {
        if (sessions.error) setError(sessions.error);
        else { setRows(sessions.rows); setCursor(sessions.cursor); }
      }
    }).catch(() => { if (live) setError('Codex could not open this session.'); })
      .finally(() => { if (live) setWorking(false); });
    return () => { live = false; };
  }, [request]);

  const read = async (row) => {
    setPreview(null);
    const data = await request('preview', { instanceId, nativeId: row.id });
    if (data.error) setError(data.error);
    else setPreview(data);
  };

  const resume = async (action, row) => {
    if (action === 'copy' && !window.confirm(t('Create a separate Codex session with a copy of this history?'))) return;
    await operate(async () => {
      const data = await request(action, { instanceId, nativeId: row.id });
      if (data.error) return setError(data.error);
      if (data.busy) { setBusySession(row.id); await read(row); return; }
      if (data.threadId) {
        await navigate({ to: '/$environmentId/$threadId', params: { environmentId, threadId: data.threadId } });
        onClose();
      }
    });
  };

  const detail = preview && jsxs('section', { className: 'min-h-0 space-y-2 overflow-auto rounded border p-3', children: [
    jsx('h3', { className: 'font-medium', children: preview.title }),
    preview.messages.length === 0 && jsx('p', { children: t('No text messages.') }),
    ...preview.messages.map((message, index) => jsxs('article', { className: 'space-y-1 border-t pt-2', children: [
      jsx('strong', { children: message.role === 'user' ? t('You') : 'Codex' }),
      jsx('p', { className: 'whitespace-pre-wrap break-words', children: message.text }),
    ] }, index)),
  ] });

  return jsxs('dialog', { ref: dialog, onClose, 'aria-label': t('Codex CLI sessions'),
    className: 'fixed m-auto max-h-[85vh] w-[720px] max-w-[90vw] overflow-auto rounded-lg border bg-background p-4 text-foreground backdrop:bg-black/50', children: [
      jsxs('header', { className: 'flex items-center justify-between gap-3', children: [
        jsx('h2', { className: 'text-lg font-semibold', children: t('Codex CLI sessions') }),
        button(t('Close'), onClose),
      ] }),
      profiles.length > 0 && jsxs('div', { className: 'my-3 flex flex-wrap items-center gap-2', children: [
        jsxs('label', { className: 'flex items-center gap-2', children: [t('Codex profile'), jsx('select', {
          value: instanceId, disabled: working, className: 'rounded border bg-background p-1',
          onChange: (event) => { const profile = event.target.value; setInstance(profile); void operate(() => list(profile)); },
          children: profiles.map((profile) => jsx('option', { value: profile.instanceId, children: profile.displayName }, profile.instanceId)),
        })] }),
        button(t('Refresh'), () => operate(() => list(instanceId)), working || !instanceId),
      ] }),
      working && jsx('p', { role: 'status', children: t('Loading…') }),
      error && jsx('p', { role: 'alert', children: t(error) }),
      !working && !error && profiles.length === 0 && jsx('p', { children: t('No enabled Codex profiles.') }),
      !working && !error && instanceId && rows.length === 0 && jsx('p', { children: t('No Codex CLI sessions in this folder.') }),
      busySession && jsx('p', { role: 'status', children: t('The original session is open in another Codex client. You can view its history. Close the other client to continue here.') }),
      jsx('ul', { className: 'my-2 max-h-[32vh] divide-y overflow-auto', children: rows.map((row) => jsxs('li', {
        className: 'flex flex-wrap items-center gap-2 py-2', children: [
          jsx('span', { className: 'min-w-0 flex-1 break-words', children: row.title }),
          button(t('View history'), () => operate(() => read(row)), working),
          writable && button(t(busySession === row.id ? 'Retry' : 'Continue original session'), () => resume('resume', row), working),
          writable && busySession === row.id && button(t('Create a copy'), () => resume('copy', row), working),
        ] }, row.id)) }),
      cursor && button(t('Load more'), () => operate(() => list(instanceId, cursor)), working),
      detail,
    ] });
}

export function T3Win7CodexInterop({ environmentId, projectId, threadId, compact }) {
  const [open, setOpen] = React.useState(false);
  const t = useT3Win7Locale();
  if (!environmentId || !projectId || !sessionAllows(environmentId, 'orchestration:read')) return null;
  return jsxs('div', { className: compact ? 'px-2 pb-1' : 'shrink-0', children: [
    button(t('Codex CLI sessions'), () => setOpen(true)),
    open && jsx(SessionsDialog, { environmentId, projectId, threadId, onClose: () => setOpen(false), t }),
  ] });
}
