const T3Win7ModelConfigText = {
  en: {
    title: 'Model configuration',
    add: 'Add provider',
    edit: 'Edit',
    remove: 'Delete',
    confirmRemove: (name) => `Delete provider “${name}”?`,
    name: 'Provider name',
    protocol: 'Upstream protocol',
    target: 'Agent',
    dsh: 'DeepSeek Harness',
    binaryPath: 'Claude Code binary path on this environment',
    invalidMessagesEndpoint: 'Enter an HTTPS or loopback HTTP URL ending in /v1/messages.',
    invalidBinaryPath: 'Enter a valid Claude Code binary path.',
    harnessUnavailable: 'The Win7 DeepSeek Harness installation was not found.',
    invalidTarget: 'Select an agent when adding a provider.',
    endpoint: 'Endpoint URL',
    apiKey: 'API key',
    keepKey: 'Leave blank to keep the saved key',
    optionalKey: 'Optional',
    clearKey: 'Clear the saved API key',
    models: 'Model IDs (one per line)',
    save: 'Save',
    cancel: 'Cancel',
    saved: 'Saved. You can select this provider in the chat model picker.',
    removed: 'Provider deleted.',
    invalidName: 'Enter a provider name (up to 100 characters).',
    invalidProtocol: 'Select an upstream protocol.',
    invalidChatEndpoint: 'Enter an HTTPS or loopback HTTP URL ending in /chat/completions.',
    invalidResponsesEndpoint: 'Enter an HTTPS or loopback HTTP URL ending in /responses.',
    invalidKey: 'Enter a valid API key.',
    invalidModels: 'Enter at least one model ID, one per line.',
    encryptionUnavailable: 'System credential encryption is unavailable.',
    providerMissing: 'This provider was deleted. Refresh the list.',
    proxyLoop: 'The endpoint cannot point to the model proxy itself.',
    saveFailed: 'T3 could not save this provider. Try again.',
    removeFailed: 'T3 could not delete this provider. Try again.',
    startupFailed: 'Model configuration could not start. Check the local configuration and try again.',
    desktopOnly: 'Open model configuration in local desktop settings.',
    operationFailed: 'Model configuration could not complete this operation. Try again.',
  },
  zh: {
    title: '模型配置',
    add: '添加供应商',
    edit: '编辑',
    remove: '删除',
    confirmRemove: (name) => `删除供应商「${name}」？`,
    name: '供应商名称',
    protocol: '上游协议',
    target: '下游 Agent',
    dsh: 'DeepSeek Harness',
    binaryPath: '此环境上的 Claude Code 程序路径',
    invalidMessagesEndpoint: '请输入以 /v1/messages 结尾的 HTTPS 或本机回环 HTTP 地址。',
    invalidBinaryPath: '请输入有效的 Claude Code 程序路径。',
    harnessUnavailable: '未找到 Win7 版 DeepSeek Harness 安装。',
    invalidTarget: '请在添加供应商时选择下游 Agent。',
    endpoint: '接口地址',
    apiKey: 'API 密钥',
    keepKey: '留空保留已保存的密钥',
    optionalKey: '可选',
    clearKey: '清除已保存的 API 密钥',
    models: '模型 ID（每行一个）',
    save: '保存',
    cancel: '取消',
    saved: '已保存。可在聊天模型选择器中选择此供应商。',
    removed: '已删除供应商。',
    invalidName: '请输入供应商名称（最多 100 字符）。',
    invalidProtocol: '请选择上游协议。',
    invalidChatEndpoint: '请输入以 /chat/completions 结尾的 HTTPS 或本机回环 HTTP 地址。',
    invalidResponsesEndpoint: '请输入以 /responses 结尾的 HTTPS 或本机回环 HTTP 地址。',
    invalidKey: '请输入有效的 API 密钥。',
    invalidModels: '请至少填写一个模型 ID，每行一个。',
    encryptionUnavailable: '系统凭据加密不可用。',
    providerMissing: '此供应商已删除，请刷新列表。',
    proxyLoop: '供应商地址不能指向模型代理本身。',
    saveFailed: 'T3 未能保存此供应商，请重试。',
    removeFailed: 'T3 未能删除此供应商，请重试。',
    startupFailed: '模型配置启动失败，请检查本机配置后重试。',
    desktopOnly: '模型配置仅可从本机桌面设置打开。',
    operationFailed: '模型配置未能完成此操作，请重试。',
  },
};

const T3Win7ModelConfigProtocols = {
  'chat-completions': { name: 'Chat Completions', path: '/chat/completions' },
  responses: { name: 'Responses', path: '/responses' },
  messages: { name: 'Anthropic Messages', path: '/messages' },
};

const T3Win7ClaudeId = /^claude-t3win7-[a-f0-9]{32}$/u;
const T3Win7ClaudeAuth = 'ANTHROPIC_AUTH_TOKEN';

function T3Win7ClaudeProfiles(instances) {
  return Object.entries(instances).flatMap(([id, instance]) => {
    if (!T3Win7ClaudeId.test(id) || instance.driver !== 'claudeAgent') return [];
    const variables = new Map(instance.environment?.map((entry) => [entry.name, entry]));
    const upstream = variables.get('ANTHROPIC_BASE_URL')?.value;
    if (typeof upstream !== 'string') return [];
    const credential = variables.get(T3Win7ClaudeAuth);
    return [{
      id, name: instance.displayName, target: 'claude', protocol: 'messages',
      upstream: upstream.replace(/\/$/u, '') + '/v1/messages',
      binaryPath: instance.config?.binaryPath ?? '',
      models: (instance.config?.customModels ?? []).map((model) => typeof model === 'string' ? model : model.slug),
      hasKey: credential?.valueRedacted === true,
    }];
  });
}

function T3Win7ClaudeMutation(form, old, id) {
  const valid = (value, max) => typeof value === 'string' && value.length <= max && !/[\x00-\x1f\x7f]/u.test(value);
  const fail = (code) => { throw new Error(code); };
  if (!valid(form.name, 100) || !form.name.trim()) fail('invalidName');
  if (!valid(form.binaryPath, 4096)) fail('invalidBinaryPath');
  if (!valid(form.apiKey, 4096)) fail('invalidKey');
  if (form.models.length === 0 || form.models.length > 100 || form.models.some((model) => !valid(model, 256))) {
    fail('invalidModels');
  }
  let endpoint;
  try { endpoint = new URL(form.upstream); } catch { fail('invalidMessagesEndpoint'); }
  const loopback = endpoint.hostname === '127.0.0.1' || endpoint.hostname === '[::1]';
  if (!valid(form.upstream, 2048) || (endpoint.protocol !== 'https:' && !(endpoint.protocol === 'http:' && loopback)) ||
      endpoint.username || endpoint.password || form.upstream.includes('?') || form.upstream.includes('#') ||
      !endpoint.pathname.endsWith('/v1/messages') || endpoint.pathname.endsWith('//v1/messages')) fail('invalidMessagesEndpoint');
  const rootPath = endpoint.pathname.slice(0, -'/v1/messages'.length);
  const upstream = endpoint.origin + rootPath;
  // 仅由宿主 T3 保存或保留秘密，地址变更时不携带原密钥。
  const auth = { name: T3Win7ClaudeAuth, value: '', sensitive: true };
  if (!form.clearKey) {
    const key = form.apiKey.trim();
    if (key) auth.value = key;
    else if (old?.hasKey && old.upstream === endpoint.href) auth.valueRedacted = true;
  }
  return {
    operation: old ? 'upsert' : 'create',
    instanceId: id,
    instance: {
      driver: 'claudeAgent', enabled: true, displayName: form.name.trim(),
      config: { homePath: `~/.${id}`, binaryPath: form.binaryPath.trim() || 'claude', customModels: [...new Set(form.models)] },
      environment: [
        { name: 'ANTHROPIC_BASE_URL', value: upstream, sensitive: false },
        { name: 'ANTHROPIC_API_KEY', value: '', sensitive: false },
        auth,
      ],
    },
  };
}

// 上游 i18n 在语言设置生效时会更新 <html lang>，切换语言不需要重新打开面板。
function T3Win7SubscribeLanguage(callback) {
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  return () => observer.disconnect();
}

function T3Win7GetLanguage() {
  return document.documentElement.lang;
}

async function T3Win7ModelConfigCommand(action, payload) {
  const reply = await window.t3Win7ModelConfig(action, payload);
  if (!reply.ok) throw new Error(reply.code);
  return reply.value;
}

// 随固定的 T3 Providers 路由打包，使用上游 React 实例及供应商保存接口。
function T3Win7ModelConfig({ environmentId, remoteInstances }) {
  const jsx = $.jsx;
  const jsxs = $.jsxs;
  const api = T3Win7ModelConfigCommand;
  const persist = xe(environmentId);
  const locale = Q.useSyncExternalStore(T3Win7SubscribeLanguage, T3Win7GetLanguage);
  const copy = T3Win7ModelConfigText[locale] ?? T3Win7ModelConfigText.en;
  const remote = remoteInstances !== undefined;
  const [localProviders, setProviders] = Q.useState([]);
  const providers = remote ? T3Win7ClaudeProfiles(remoteInstances) : localProviders;
  const [form, setForm] = Q.useState(null);
  const [busy, setBusy] = Q.useState(false);
  const [message, setMessage] = Q.useState('');
  const busyRef = Q.useRef(false);

  Q.useEffect(() => {
    if (remote) return;
    let active = true;
    api('list').then(
      (profiles) => { if (active) setProviders(profiles); },
      (error) => { if (active) setMessage(error.message); },
    );
    return () => { active = false; };
  }, [api, remote]);

  const open = (provider) => {
    setMessage('');
    setForm({
      id: provider?.id,
      name: provider?.name ?? '',
      protocol: provider?.protocol ?? (remote ? 'messages' : 'chat-completions'),
      target: provider?.target ?? (remote ? 'claude' : 'codex'),
      binaryPath: provider?.binaryPath ?? '',
      upstream: provider?.upstream ?? '',
      models: provider?.models.join('\n') ?? '',
      savedUpstream: provider?.upstream,
      hasKey: provider?.hasKey ?? false,
      apiKey: '',
      clearKey: false,
    });
  };

  async function perform(action) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setMessage('');
    try {
      await action();
    } catch (error) {
      setMessage(error.message);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  function save(event) {
    event.preventDefault();
    void perform(async () => {
      const { hasKey, savedUpstream, ...values } = form;
      const profile = {
        ...values,
        models: values.models.split(/\r?\n/u).map((model) => model.trim()).filter(Boolean),
      };
      if (remote) {
        const old = form.id && providers.find((entry) => entry.id === form.id);
        if (form.id && !old) throw new Error('providerMissing');
        // 配对的 HTTP 页面也能生成实例标识。服务端的 create 拒绝碰撞。
        const id = form.id ?? 'claude-t3win7-' + Array.from(crypto.getRandomValues(new Uint8Array(16)),
          (value) => value.toString(16).padStart(2, '0')).join('');
        const result = await persist(T3Win7ClaudeMutation(profile, old, id));
        if (result._tag !== 'Success') throw new Error('saveFailed');
        setForm(null);
        setMessage('saved');
        return;
      }
      const draft = await api('save', profile);
      // 原版 provider 实例写入失败时回退刚保存的代理配置。
      let success = false;
      try {
        const result = await persist({ operation: 'upsert', instanceId: draft.id, instance: draft.instance });
        success = result._tag !== 'Failure';
      } finally {
        setProviders(await api('finish', { operationId: draft.operationId, success }));
      }
      if (!success) throw new Error('saveFailed');
      setForm(null);
      setMessage('saved');
    });
  }

  function remove(provider) {
    void perform(async () => {
      if (!await _n(copy.confirmRemove(provider.name))) return;
      const result = await persist({ operation: 'remove', instanceId: provider.id });
      if (result._tag === 'Failure') throw new Error('removeFailed');
      if (!remote) setProviders(await api('remove', { id: provider.id }));
      setForm(null);
      setMessage('removed');
    });
  }

  function field(label, key, options = {}) {
    const { element = 'input', ...attributes } = options;
    return jsxs('label', {
      className: 'grid gap-2 text-sm',
      children: [label, jsx(element, {
        className: 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm',
        value: form[key],
        onChange: (event) => setForm({ ...form, [key]: event.currentTarget.value }),
        ...attributes,
      })],
    });
  }

  let keepsSavedKey = false;
  if (form?.hasKey && !form.clearKey) {
    try {
      keepsSavedKey = new URL(form.upstream).href === form.savedUpstream;
    } catch {
      // 未输完接口地址时仍然允许继续编辑。
    }
  }

  return jsxs('section', {
    'aria-label': copy.title,
    className: 'space-y-4 rounded-lg border border-border p-4',
    children: [
      jsxs('div', {
        className: 'flex items-center justify-between gap-4',
        children: [
          jsx('h2', { className: 'text-lg font-semibold', children: copy.title }),
          jsx(j, { size: 'sm', variant: 'outline', disabled: busy || form !== null, onClick: () => open(), children: copy.add }),
        ],
      }),
      ...providers.map((provider) => jsxs('div', {
        className: 'flex items-start justify-between gap-4 border-t border-border py-3',
        children: [
          jsxs('div', {
            className: 'min-w-0 space-y-1',
            children: [
              jsx('p', { className: 'truncate font-medium', children: provider.name }),
              jsx('p', { className: 'text-sm text-muted-foreground', children: T3Win7ModelConfigProtocols[provider.protocol].name }),
              jsx('p', { className: 'break-all text-sm text-muted-foreground', children: provider.upstream }),
              jsx('p', { className: 'break-all text-sm text-muted-foreground', children: provider.models.join(', ') }),
            ],
          }),
          jsxs('div', {
            className: 'flex gap-2',
            children: [
              jsx(j, { size: 'sm', variant: 'outline', disabled: busy, onClick: () => open(provider), children: copy.edit }),
              jsx(j, { size: 'sm', variant: 'ghost', disabled: busy, onClick: () => remove(provider), children: copy.remove }),
            ],
          }),
        ],
      }, provider.id)),
      form && jsxs('form', {
        className: 'grid gap-4 border-t border-border pt-4',
        onSubmit: save,
        children: [
          field(copy.name, 'name', { required: true, maxLength: 100 }),
          field(copy.target, 'target', {
            element: 'select',
            disabled: remote || Boolean(form.id),
            children: remote ? [jsx('option', { value: 'claude', children: 'Claude Code' }, 'claude')] : [
              jsx('option', { value: 'codex', children: 'Codex' }, 'codex'),
              jsx('option', { value: 'dsh', children: copy.dsh }, 'dsh'),
            ],
          }),
          field(copy.protocol, 'protocol', {
            element: 'select',
            disabled: remote,
            children: Object.entries(T3Win7ModelConfigProtocols).filter(([value]) => (value === 'messages') === remote)
              .map(([value, { name }]) => jsx('option', { value, children: name }, value)),
          }),
          remote && field(copy.binaryPath, 'binaryPath', { placeholder: 'claude' }),
          field(copy.endpoint, 'upstream', {
            type: 'url',
            required: true,
            placeholder: `http://127.0.0.1:8080/v1${T3Win7ModelConfigProtocols[form.protocol].path}`,
          }),
          field(copy.apiKey, 'apiKey', {
            type: 'password',
            autoComplete: 'new-password',
            disabled: form.clearKey,
            placeholder: keepsSavedKey ? copy.keepKey : copy.optionalKey,
          }),
          form.hasKey && jsxs('label', {
            className: 'flex items-center gap-2 text-sm',
            children: [
              jsx('input', { type: 'checkbox', checked: form.clearKey, onChange: (event) => {
                const clearKey = event.currentTarget.checked;
                setForm({ ...form, clearKey, apiKey: clearKey ? '' : form.apiKey });
              } }),
              copy.clearKey,
            ],
          }),
          field(copy.models, 'models', { element: 'textarea', required: true, rows: 3 }),
          jsxs('div', {
            className: 'flex gap-2',
            children: [
              jsx(j, { type: 'submit', size: 'sm', disabled: busy, children: copy.save }),
              jsx(j, { type: 'button', variant: 'outline', size: 'sm', disabled: busy, onClick: () => setForm(null), children: copy.cancel }),
            ],
          }),
        ],
      }),
      message && jsx('p', { role: 'status', className: 'text-sm text-muted-foreground', children: copy[message] ?? copy.operationFailed }),
    ],
  });
}
