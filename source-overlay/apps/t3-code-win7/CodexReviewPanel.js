import { i as interop } from './rolldown-runtime-COiEfhsA.js';
import { t as react } from './react-BP46yLMB.js';
import { t as runtime } from './jsx-runtime-BQExFN_X.js';
import { lf as command, N as composerDrafts, Ui as Button } from './utils-CwRPUyFv.js';
import { t as useCommand } from './use-atom-command-VK45K6VU.js';
import { t as clientRuntime } from './runtime-Dcq9ff7w.js';
import { d as rightPanelStore, a as rightPanelHostRef } from './rightPanelStore-l9s-22eZ.js';

const { useEffect, useRef, useState } = interop(react(), 1);
const { jsx, jsxs } = interop(runtime(), 1);
const operation = command(clientRuntime, { label: 'codex-review', tag: 't3Win7.codexReview' });
const states = {
  starting: '正在启动审查…',
  running: '正在审查…',
  findings: '发现问题',
  clean: '没有发现问题',
  cancelled: '已取消审查',
  failed: '审查运行失败',
};
const reasons = {
  'cwd-changed': '当前会话的工作目录已变更，请确认目录后重新审查。',
  'provider-unavailable': '请为当前会话选择可用的 Codex 模型。',
  'invalid-scope': '无法在此工作树解析所选审查范围。',
  'sandbox-unavailable': 'Codex 无法为此工作树确认只读权限。',
  'interrupted-ui': '无法从 T3 服务读回审查状态。',
};

function ReviewFindings({ review, threadRef, draftTarget, setNotice }) {
  const groups = Map.groupBy(review.result.findings, (finding) =>
    finding.location?.path || finding.reportedLocation.replace(/:\d+-\d+$/u, '') || '位置未提供');
  const openFinding = async (index) => {
    const refreshed = await review.request({ action: 'location', reviewId: review.id, index });
    if (!refreshed.location) {
      setNotice('无法确认原审查位置。请检查文件是否有改动，或重新审查。');
      return;
    }
    rightPanelStore.getState().openFile(rightPanelHostRef(threadRef), refreshed.location.path, refreshed.location.start);
  };
  const draftFinding = async (index) => {
    const drafted = await review.request({ action: 'draft', reviewId: review.id, index });
    if (!drafted.draft) {
      setNotice(reasons[drafted.reason] || '无法在当前工作目录创建修复草稿。');
      return;
    }
    const store = composerDrafts.getState();
    const existing = store.getComposerDraft(draftTarget)?.prompt;
    if (!existing?.includes(drafted.draft)) store.setPrompt(draftTarget, [existing, drafted.draft].filter(Boolean).join('\n\n'));
    if (drafted.model) store.setModelSelection(draftTarget, drafted.model, { explicit: true, replaceOptions: true });
    setNotice('已放入当前对话草稿，确认后发送。');
  };
  return Array.from(groups, ([file, entries]) => jsxs('section', { className: 'min-w-0 space-y-1', children: [
    jsx('h4', { className: 'break-all font-mono text-xs font-semibold', children: file }),
    jsx('ul', { className: 'space-y-2', children: entries.map((entry) => {
      const index = review.result.findings.indexOf(entry);
      return jsxs('li', { className: 'space-y-1 border-s-2 ps-2', children: [
        jsx('p', { className: 'break-words font-medium', children: entry.title }),
        entry.body && jsx('p', { className: 'whitespace-pre-wrap break-words', children: entry.body }),
        jsxs('div', { className: 'flex flex-wrap items-center gap-1', children: [
          entry.location ? jsx(Button, {
            type: 'button', size: 'xs', variant: 'ghost', onClick: () => void openFinding(index),
            children: `跳到第 ${entry.location.start} 行`,
          }) : jsx('span', { className: 'break-all text-muted-foreground', children: entry.reportedLocation || '无法定位到代码行' }),
          jsx(Button, {
            type: 'button', size: 'xs', variant: 'outline', onClick: () => void draftFinding(index), children: '让 Codex 修复这一项',
          }),
        ] }),
      ] }, index);
    }) }),
  ] }, file));
}

export function T3Win7CodexReview({ threadRef, draftTarget, cwd, branch, canReview }) {
  const run = useCommand(operation, { reportFailure: false, reportDefect: false });
  const [expanded, setExpanded] = useState(false);
  const [scope, setScope] = useState('uncommittedChanges');
  const [task, setTask] = useState(null);
  const [notice, setNotice] = useState('');
  const [cancelRequested, setCancelRequested] = useState(false);
  const startLock = useRef(false);
  const request = async (input) => {
    const result = await run({ environmentId: threadRef.environmentId, input: { threadId: threadRef.threadId, ...input } });
    return result._tag === 'Success' ? result.value : { status: 'failed', reason: 'interrupted-ui' };
  };

  useEffect(() => {
    if (!expanded || task) return;
    let disposed = false;
    void request({ action: 'status' }).then((next) => {
      if (!disposed && next.status !== 'idle' && next.reason !== 'interrupted-ui' && !startLock.current) {
        setTask((current) => current ?? next);
      }
    });
    return () => { disposed = true; };
  }, [expanded]);

  useEffect(() => {
    if (!['starting', 'running'].includes(task?.status)) return;
    let disposed = false;
    let timer;
    const refresh = async () => {
      const next = await request({ action: 'status', reviewId: task.id });
      if (disposed) return;
      if (next.reason === 'interrupted-ui') {
        timer = setTimeout(refresh, 1500);
        return;
      }
      setTask(next);
    };
    timer = setTimeout(refresh, 700);
    return () => { disposed = true; clearTimeout(timer); };
  }, [task]);

  const start = async () => {
    if (startLock.current) return;
    startLock.current = true;
    setNotice('');
    setCancelRequested(false);
    try {
      const next = await request({ action: 'start', cwd, scope, ...(scope === 'baseBranch' ? { branch } : {}) });
      if (next.reason === 'interrupted-ui') {
        const recovered = await request({ action: 'status' });
        setTask(recovered.status === 'idle' ? next : recovered);
      } else {
        setTask(next);
      }
    } finally {
      startLock.current = false;
    }
  };

  if (!canReview) return null;
  const running = task?.status === 'starting' || task?.status === 'running';
  const missingBranch = scope === 'baseBranch' && !branch;
  return jsxs('div', { className: 'shrink-0 space-y-2 border-b border-border/70 px-3 py-2 text-xs [-webkit-app-region:no-drag]', children: [
    jsx(Button, {
      type: 'button', size: 'xs', variant: 'outline', 'aria-expanded': expanded,
      onClick: () => setExpanded(!expanded), children: '用 Codex 审查',
    }),
    expanded && jsxs('div', { className: 'max-h-[34vh] space-y-2 overflow-auto pb-1', children: [
      jsx('p', { className: 'break-all text-muted-foreground', children: `工作目录 ${cwd}` }),
      jsxs('div', { className: 'flex flex-wrap items-center gap-2', children: [
        jsxs('select', {
          value: scope, disabled: running, 'aria-label': '审查范围',
          onChange: (event) => setScope(event.target.value),
          className: 'max-w-full rounded border border-border bg-background px-2 py-1 text-foreground',
          children: [
            jsx('option', { value: 'uncommittedChanges', children: '审查未提交改动' }),
            jsx('option', { value: 'baseBranch', disabled: !branch, children: branch ? `与 ${branch} 比较` : '与目标分支比较（先选择比较目标）' }),
          ],
        }),
        running ? jsx(Button, {
          type: 'button', size: 'xs', variant: 'outline', disabled: cancelRequested,
          onClick: async () => {
            setCancelRequested(true);
            const next = await request({ action: 'cancel', reviewId: task.id });
            if (next.reason === 'interrupted-ui') {
              setNotice('无法确认取消请求已收到。');
              setCancelRequested(false);
            } else setTask(next);
          },
          children: cancelRequested ? '正在取消…' : '取消审查',
        }) : jsx(Button, { type: 'button', size: 'xs', disabled: missingBranch, onClick: () => void start(), children: '开始审查' }),
      ] }),
      task && jsx('p', { role: 'status', className: 'font-medium', children: states[task.status] }),
      task?.scope && jsx('p', { className: 'break-all text-muted-foreground', children: task.scope === 'baseBranch' ? `审查范围 与 ${task.branch} 比较` : '审查范围 未提交改动' }),
      task?.reason && jsx('p', { children: reasons[task.reason] || '' }),
      task?.result?.summary && jsx('p', { className: 'whitespace-pre-wrap break-words', children: task.result.summary }),
      task?.result?.findings?.length > 0 && jsx(ReviewFindings, {
        review: { ...task, request }, threadRef, draftTarget, setNotice,
      }),
      notice && jsx('p', { role: 'status', children: notice }),
    ] }),
  ] });
}
