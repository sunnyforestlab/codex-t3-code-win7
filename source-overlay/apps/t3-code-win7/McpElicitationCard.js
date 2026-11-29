import { validMcpField, mcpElicitationUrl } from './T3Win7McpElicitation.js';
import { useT3Win7Locale as useMcpLocale } from './main-fgzYaqEM.js';

const mcpInputClass = 'w-full rounded border border-border bg-background px-2 py-1 text-foreground';
const mcpStrings = {
  'MCP request': 'MCP 请求',
  'Loading request…': '正在加载请求…',
  'Waiting for the request to close…': '正在等待请求完成回执…',
  'This request is unavailable on this connection.': '此连接无法处理该请求。',
  'The request expired.': '请求已过期。',
  'The request was declined.': '已拒绝请求。',
  'The request was cancelled.': '已取消请求。',
  'The form was submitted.': '已提交表单。',
  'Authorization confirmed by the user.': '用户已确认网页授权完成。',
  'Form submitted.': '已提交表单。',
  'Request declined.': '已拒绝请求。',
  'Request cancelled.': '已取消请求。',
  'Request expired.': '请求已过期。',
  'MCP browser authorization': 'MCP 网页授权',
  'MCP form': 'MCP 表单',
  'Desktop action approval': '桌面操作审批',
  'Allow this window action': '允许操作此窗口',
  'One desktop action approved.': '已允许本次桌面操作。',
  'One action. Expires after 45 seconds.': '仅限本次操作，请求在 45 秒后过期。',
  'Applies to this request only.': '仅限本次请求。',
  'Authorization failed.': '网页授权失败。',
  'Unable to open the authorization page.': '无法打开授权网页。',
  'Waiting for authorization. Finish on the external page, then return here.': '正在等待授权。请在外部网页完成授权，然后返回这里。',
  'Open authorization page': '打开授权网页',
  'I completed authorization': '我已完成授权',
  'Report authorization failure': '授权失败',
  'Select an option': '请选择',
  'Submit': '提交',
  'Decline': '拒绝',
  'Cancel': '取消',
  'Yes': '是',
  'No': '否',
  'Check the required fields and the values allowed by the form.': '请检查必填项和允许填写的值。',
  'Unable to submit the request. Try again.': '无法提交请求，请重试。',
};

function T3Win7McpField({ field, value, change, t, disabled }) {
  const controls = { className: mcpInputClass, disabled };
  let input;
  if (field.type === 'array') {
    input = Z.createElement('div', { className: 'flex flex-wrap gap-2', role: 'group', 'aria-label': field.title },
      field.options.map((option, index) => Z.createElement('label', { key: index, className: 'flex items-center gap-1' },
        Z.createElement('input', {
          type: 'checkbox', disabled, checked: value?.includes(option.value) ?? false,
          onChange: (event) => change(event.target.checked
            ? [...value ?? [], option.value]
            : (value ?? []).filter((item) => item !== option.value)),
        }), option.label)));
  } else if (field.options || field.type === 'boolean') {
    const options = field.options ?? [{ value: false, label: t('No') }, { value: true, label: t('Yes') }];
    const index = options.findIndex((option) => option.value === value);
    input = Z.createElement('select', {
      ...controls, value: index < 0 ? '' : String(index),
      onChange: (event) => change(event.target.value === '' ? undefined : options[Number(event.target.value)].value),
    }, Z.createElement('option', { value: '' }, t('Select an option')),
    options.map((option, position) => Z.createElement('option', { key: position, value: String(position) }, option.label)));
  } else {
    const numeric = field.type === 'number' || field.type === 'integer';
    input = Z.createElement('input', {
      ...controls, value: value ?? '', type: numeric ? 'number' : field.format === 'date' ? 'date' : 'text',
      ...(numeric ? { step: field.type === 'integer' ? 1 : 'any', min: field.minimum, max: field.maximum } : {}),
      onChange: (event) => change(event.target.value === '' ? undefined :
        numeric ? event.target.valueAsNumber : event.target.value),
    });
  }
  const container = field.type === 'array' ? 'div' : 'label';
  return Z.createElement(container, { className: 'grid gap-1' },
    Z.createElement('span', { className: 'font-medium' }, field.title, field.required ? ' *' : ''),
    field.description && Z.createElement('span', { className: 'text-muted-foreground' }, field.description),
    input);
}

function T3Win7McpElicitationCard({ requestId, disabled, canRespond, presentation }) {
  const t = useMcpLocale();
  const [data, setData] = Z.useState(null);
  const [values, setValues] = Z.useState({});
  const [busy, setBusy] = Z.useState(false);
  const [error, setError] = Z.useState('');
  const opening = Z.useRef(false);
  const initialized = Z.useRef(false);
  const terminal = ['accepted', 'declined', 'cancelled', 'failed', 'expired', 'forbidden'].includes(data?.status);
  const call = async (action, content, signal) => {
    const bridge = window.desktopBridge;
    const primary = bridge.getLocalEnvironmentBootstraps().find((entry) => entry.id === 'primary');
    if (!primary?.httpBaseUrl) return { status: 'forbidden' };
    const token = await bridge.getLocalEnvironmentBearerToken();
    const response = await fetch(new URL('/api/t3-win7/mcp-elicitation', primary.httpBaseUrl), {
      method: 'POST',
      credentials: 'omit',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ requestId, threadId: data?.threadId, providerTurnId: data?.providerTurnId, action, content }),
      signal,
    });
    if (response.status === 401 || response.status === 403) return { status: 'forbidden' };
    return response.json();
  };

  Z.useEffect(() => {
    if (disabled || !canRespond || terminal) return;
    const controller = new AbortController();
    let inFlight = false;
    const read = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const next = await call('read', undefined, controller.signal);
        if (controller.signal.aborted || opening.current) return;
        if (!initialized.current && next.fields) {
          initialized.current = true;
          setValues(Object.fromEntries(next.fields.filter((field) => Object.hasOwn(field, 'default'))
            .map((field) => [field.name, field.default])));
        }
        setData((current) => ({ ...current, ...next }));
      } catch {
        if (!controller.signal.aborted) setError('Unable to submit the request. Try again.');
      } finally {
        inFlight = false;
      }
    };
    void read();
    const timer = setInterval(read, 3000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [requestId, disabled, canRespond, terminal]);

  const respond = async (action) => {
    if (busy || terminal || disabled || !canRespond) return;
    opening.current = true;
    setBusy(true);
    setError('');
    try {
      if (action === 'open') {
        const result = await call('open');
        if (!result.url) {
          setData((current) => ({ ...current, ...result }));
          return;
        }
        const url = mcpElicitationUrl(result.url);
        if (!url || !await window.desktopBridge?.openExternal(url.href)) {
          setError('Unable to open the authorization page.');
          return;
        }
        const next = await call('opened');
        setData((current) => ({ ...current, ...next }));
        return;
      }
      if (action === 'accept' && data.mode === 'form' &&
          data.fields.some((field) => !Object.hasOwn(values, field.name)
            ? field.required
            : !validMcpField(field, values[field.name]))) {
        setError('Check the required fields and the values allowed by the form.');
        return;
      }
      const result = await call(action, action === 'accept' && data.mode === 'form' ? values : undefined);
      if (result.status === 'invalid') setError('Check the required fields and the values allowed by the form.');
      else setData((current) => ({ ...current, ...result }));
    } catch {
      setError(action === 'open' ? 'Unable to open the authorization page.' : 'Unable to submit the request. Try again.');
    } finally {
      opening.current = false;
      setBusy(false);
    }
  };

  const status = {
    accepted: data?.mode === 'desktop' ? 'One desktop action approved.'
      : data?.mode === 'url' ? 'Authorization confirmed by the user.' : 'The form was submitted.',
    declined: 'The request was declined.',
    cancelled: 'The request was cancelled.',
    failed: 'Authorization failed.',
    expired: 'The request expired.',
    forbidden: 'This request is unavailable on this connection.',
    waiting: 'Waiting for authorization. Finish on the external page, then return here.',
    submitted: 'Waiting for the request to close…',
  }[data?.status];
  if (!canRespond) return null;
  if (disabled || !window.desktopBridge) return Z.createElement('span', null, t('This request is unavailable on this connection.'));
  const button = (label, action, primary = false) => Z.createElement(q, {
    key: action, type: 'button', size: 'xs', variant: primary ? 'default' : 'outline', disabled: busy,
    onClick: () => { if (!opening.current) void respond(action); },
  }, t(label));
  const buttons = [];
  if (data && !terminal && data.status !== 'submitted') {
    if (data.mode === 'form') buttons.push(button('Submit', 'accept', true));
    if (data.mode === 'desktop') buttons.push(button('Allow this window action', 'accept', true));
    if (data.mode === 'url') {
      if (data.status === 'waiting') {
        buttons.push(button('I completed authorization', 'accept', true), button('Report authorization failure', 'failed'));
      } else {
        buttons.push(button('Open authorization page', 'open', true));
      }
    }
    buttons.push(button('Decline', 'decline'), button('Cancel', 'cancel'));
  }
  return Z.createElement('section', {
    className: presentation === 'inline' ? 'grid w-full gap-2 py-1 text-xs' : 'grid w-full gap-2 p-1 text-xs',
    'aria-label': t('MCP request'), 'data-t3-win7-mcp-elicitation': data?.mode ?? 'loading',
  },
  data?.message && Z.createElement('p', { className: 'whitespace-pre-wrap break-words' }, data.message),
  data?.mode && Z.createElement('p', { className: 'text-muted-foreground' },
    t(data.mode === 'desktop' ? 'One action. Expires after 45 seconds.' : 'Applies to this request only.')),
  data?.destination && Z.createElement('span', { className: 'font-mono' }, data.destination),
  data?.mode === 'form' && !terminal && data.fields.map((field) => Z.createElement(T3Win7McpField, {
    key: field.name, field, disabled: busy, value: Object.hasOwn(values, field.name) ? values[field.name] : undefined, t,
    change: (value) => setValues((current) => {
      const next = { ...current, [field.name]: value };
      if (value === undefined) delete next[field.name];
      return next;
    }),
  })),
  (status || !data) && Z.createElement('span', { role: 'status' }, t(status ?? 'Loading request…')),
  error && Z.createElement('span', { role: 'alert', className: 'text-destructive' }, t(error)),
  Z.createElement('div', { className: 'flex flex-wrap gap-2' }, buttons));
}

function isT3Win7McpOutcome(item) {
  return item?.type === 'approval_request' && !!item.reason && (
    item.appName === 'Codex' && item.options?.length === 0 ||
    ['MCP browser authorization', 'MCP form', 'Desktop action approval'].includes(item.prompt)
  );
}

function T3Win7McpElicitationOutcome({ item }) {
  const t = useMcpLocale();
  return (0,$.jsx)(Ef, {
    role: 'group', 'aria-label': item.appName === 'Codex' ? 'Codex' : t(item.prompt),
    'data-t3-win7-approval-id': item.requestId, wrapLabel: true,
    icon: (0,$.jsx)(pp, { fallbackName: 'hammer', className: 'size-4 text-icon-muted', muted: true }),
    label: t(item.reason),
  });
}
