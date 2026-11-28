const T3Win7ModelConfigText = {
  en: {
    title: 'Model providers',
    add: 'Add provider',
    edit: 'Edit',
    remove: 'Delete',
    confirmRemove: (name) => `Delete provider “${name}”?`,
    removeDetails: 'The saved API settings and model entries will be deleted. Conversation history will remain. To continue a conversation that used this provider, select another provider.',
    name: 'Name',
    namePlaceholder: 'e.g. Company provider',
    note: 'Notes',
    notePlaceholder: 'e.g. Company account (optional)',
    website: 'Website',
    websitePlaceholder: 'https://example.com (optional)',
    invalidNote: 'Enter a note of up to 240 characters.',
    invalidWebsite: 'Enter an HTTP or HTTPS website URL without credentials.',
    protocol: 'Upstream protocol',
    target: 'Agent',
    dsh: 'DeepSeek Harness',
    binaryPath: 'Claude Code binary path on this environment',
    invalidMessagesEndpoint: 'Enter an HTTPS or loopback HTTP URL ending in /v1.',
    invalidBinaryPath: 'Enter a valid Claude Code binary path.',
    harnessUnavailable: 'The Win7 DeepSeek Harness installation was not found.',
    invalidTarget: 'Select an agent when adding a provider.',
    endpoint: 'API base URL',
    endpointHint: 'Enter the base URL up to /v1. The request path is added automatically.',
    manageEndpoint: 'Manage & test latency',
    testEndpoint: 'Test connection',
    endpointTestHint: 'Measures the model-list request for the current API address.',
    endpointLatency: (ms) => `The model list endpoint is reachable (${ms} ms).`,
    apiKey: 'API Key',
    showKey: 'Show API key',
    hideKey: 'Hide API key',
    keepKey: 'Leave blank to keep the saved key',
    optionalKey: 'Optional',
    clearKey: 'Clear the saved API key',
    models: 'Model list',
    fetchModels: 'Fetch model list',
    manualAdd: 'Add manually',
    modelId: 'Model IDs (one per line)',
    addModel: 'Add model',
    removeModel: (model) => `Remove model ${model}`,
    addSelected: 'Add selected models',
    availableModels: 'Models returned by the provider',
    noNewModels: 'The provider returned no additional models.',
    truncatedModels: 'Showing the first 1,000 unique model IDs returned by the provider.',
    tooManyModels: 'A provider can have up to 100 models.',
    invalidModelId: 'Enter a valid model ID (up to 256 characters).',
    duplicateModel: 'This model is already in the list.',
    modelListBusy: 'A model list request is already running.',
    modelListFailed: 'Could not reach the model list. Check the API address and try again.',
    modelListAuthFailed: 'The model list request was denied. Check the API key.',
    modelListUnavailable: 'This provider does not expose a model list. Add model IDs manually.',
    modelListInvalid: 'The provider returned an invalid model list.',
    modelListTimedOut: 'The model list request timed out.',
    defaultModel: 'Default model',
    firstListedModel: 'First listed model',
    defaultModelHint: 'Used when the Agent starts without an explicit model selection.',
    invalidDefaultModel: 'Select a model from this provider’s model list.',
    save: 'Save',
    cancel: 'Cancel',
    saved: 'Saved. You can select this provider in the chat model picker.',
    removed: 'Provider deleted.',
    invalidName: 'Enter a provider name (up to 100 characters).',
    invalidProtocol: 'Select an upstream protocol.',
    invalidChatEndpoint: 'Enter an HTTPS or loopback HTTP URL ending in /v1.',
    invalidResponsesEndpoint: 'Enter an HTTPS or loopback HTTP URL ending in /v1.',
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
    title: '模型供应商',
    add: '添加供应商',
    edit: '编辑',
    remove: '删除',
    confirmRemove: (name) => `删除供应商「${name}」？`,
    removeDetails: '将删除已保存的 API 配置和模型项。会话记录会保留。要继续使用过此供应商的会话，请选择其他供应商。',
    name: '名称',
    namePlaceholder: '例如：公司专用供应商',
    note: '备注',
    notePlaceholder: '例如：公司专用账号（可选）',
    website: '官网链接',
    websitePlaceholder: 'https://example.com（可选）',
    invalidNote: '备注最多为 240 字符。',
    invalidWebsite: '请输入不含登录凭据的 HTTP 或 HTTPS 官网链接。',
    protocol: '上游协议',
    target: 'Agent',
    dsh: 'DeepSeek Harness',
    binaryPath: '此环境上的 Claude Code 程序路径',
    invalidMessagesEndpoint: '请输入以 /v1 结尾的 HTTPS 或本机回环 HTTP 地址。',
    invalidBinaryPath: '请输入有效的 Claude Code 程序路径。',
    harnessUnavailable: '未找到 Win7 DeepSeek Harness 安装。',
    invalidTarget: '请在添加供应商时选择下游 Agent。',
    endpoint: 'API 地址',
    endpointHint: '填写到 /v1，后续请求路径会自动补全。',
    manageEndpoint: '管理与测速',
    testEndpoint: '测试连通性',
    endpointTestHint: '测速使用当前 API 地址对应的模型列表接口。',
    endpointLatency: (ms) => `模型列表接口可访问，用时 ${ms} 毫秒。`,
    apiKey: 'API Key',
    showKey: '显示 API 密钥',
    hideKey: '隐藏 API 密钥',
    keepKey: '留空保留已保存的密钥',
    optionalKey: '可选',
    clearKey: '清除已保存的 API 密钥',
    models: '模型列表',
    fetchModels: '获取模型列表',
    manualAdd: '手动添加',
    modelId: '模型 ID（每行一个）',
    addModel: '添加模型',
    removeModel: (model) => `移除模型 ${model}`,
    addSelected: '添加所选模型',
    availableModels: '供应商返回的模型',
    noNewModels: '供应商没有返回可添加的新模型。',
    truncatedModels: '仅显示供应商返回的前 1,000 个不同模型 ID。',
    tooManyModels: '一个供应商最多可配置 100 个模型。',
    invalidModelId: '请输入有效的模型 ID（最多 256 字符）。',
    duplicateModel: '模型列表中已有此模型。',
    modelListBusy: '正在请求模型列表。',
    modelListFailed: '无法连接模型列表接口，请检查 API 请求地址后重试。',
    modelListAuthFailed: '模型列表请求被拒绝，请检查 API 密钥。',
    modelListUnavailable: '此供应商未开放模型列表接口，请手动添加模型 ID。',
    modelListInvalid: '供应商返回的模型列表格式无效。',
    modelListTimedOut: '模型列表请求超时。',
    defaultModel: '默认模型',
    firstListedModel: '列表中的第一个模型',
    defaultModelHint: 'Agent 启动时未指定模型，则使用此模型。',
    invalidDefaultModel: '请从该供应商的模型列表中选择默认模型。',
    save: '保存',
    cancel: '取消',
    saved: '已保存。可在聊天模型选择器中选择此供应商。',
    removed: '已删除供应商。',
    invalidName: '请输入供应商名称（最多 100 字符）。',
    invalidProtocol: '请选择上游协议。',
    invalidChatEndpoint: '请输入以 /v1 结尾的 HTTPS 或本机回环 HTTP 地址。',
    invalidResponsesEndpoint: '请输入以 /v1 结尾的 HTTPS 或本机回环 HTTP 地址。',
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

function T3Win7ProviderBaseUrl(address, protocol) {
  const url = new URL(address);
  const suffix = T3Win7ModelConfigProtocols[protocol].path;
  if (url.pathname.endsWith('/v1' + suffix)) url.pathname = url.pathname.slice(0, -suffix.length);
  if (url.pathname.endsWith('/v1/')) url.pathname = url.pathname.slice(0, -1);
  return url;
}

function T3Win7ClaudeProfiles(instances) {
  return Object.entries(instances).flatMap(([id, instance]) => {
    if (!T3Win7ClaudeId.test(id) || instance.driver !== 'claudeAgent') return [];
    const variables = new Map(instance.environment?.map((entry) => [entry.name, entry]));
    const upstream = variables.get('ANTHROPIC_BASE_URL')?.value;
    if (typeof upstream !== 'string') return [];
    const credential = variables.get(T3Win7ClaudeAuth);
    return [{
      id, name: instance.displayName, target: 'claude', protocol: 'messages',
      upstream: upstream.replace(/\/$/u, '') + '/v1',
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
  try { endpoint = T3Win7ProviderBaseUrl(form.upstream, 'messages'); } catch { fail('invalidMessagesEndpoint'); }
  const loopback = endpoint.hostname === '127.0.0.1' || endpoint.hostname === '[::1]';
  if (!valid(form.upstream, 2048) || (endpoint.protocol !== 'https:' && !(endpoint.protocol === 'http:' && loopback)) ||
      endpoint.username || endpoint.password || form.upstream.includes('?') || form.upstream.includes('#') ||
      !endpoint.pathname.endsWith('/v1') || endpoint.pathname.endsWith('//v1')) fail('invalidMessagesEndpoint');
  const rootPath = endpoint.pathname.slice(0, -'/v1'.length);
  const upstream = endpoint.origin + rootPath;
  // 仅由宿主 T3 保存或保留秘密，地址变更时不携带原密钥。
  const auth = { name: T3Win7ClaudeAuth, value: '', sensitive: true };
  if (!form.clearKey) {
    const key = form.apiKey.trim();
    if (key) auth.value = key;
    else if (old?.hasKey && T3Win7ProviderBaseUrl(old.upstream, 'messages').href === endpoint.href) auth.valueRedacted = true;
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

const T3Win7OfficialCopy = {
  en: {
    official: 'Official', thirdParty: 'Third-party providers', account: 'ChatGPT account',
    api: 'OpenAI API key', current: 'Active connection', signIn: 'Sign in to ChatGPT',
    signingIn: 'Complete sign-in in your browser.', cancel: 'Cancel sign-in',
    useAccount: 'Use ChatGPT account', useApi: 'Use API key', refresh: 'Refresh models',
    models: 'Available models', none: 'No models available.', password: 'OpenAI API key',
    optional: 'Leave blank to use the saved key', show: 'Show API key', hide: 'Hide API key',
    officialSignInRequired: 'Sign in to ChatGPT first.',
    officialConnectionFailed: 'Could not connect. Try again.',
    officialNoModels: 'The API key has no supported Codex models.',
    up: 'Move up', down: 'Move down',
  },
  zh: {
    official: '官方', thirdParty: '第三方供应商', account: 'ChatGPT 账号',
    api: 'OpenAI API 密钥', current: '当前连接方式', signIn: '登录 ChatGPT',
    signingIn: '请在浏览器中完成登录。', cancel: '取消登录',
    useAccount: '使用 ChatGPT 账号', useApi: '使用 API 密钥', refresh: '刷新模型',
    models: '可用模型', none: '暂无可用模型。', password: 'OpenAI API 密钥',
    optional: '留空使用已保存的密钥', show: '显示 API 密钥', hide: '隐藏 API 密钥',
    officialSignInRequired: '请先登录 ChatGPT。',
    officialConnectionFailed: '连接失败，请重试。',
    officialNoModels: '该 API 密钥没有可用的 Codex 模型。',
    up: '上移', down: '下移',
  },
};

function T3Win7OfficialModels({ environmentId, labels, errors }) {
  const jsx = $.jsx;
  const jsxs = $.jsxs;
  const api = T3Win7ModelConfigCommand;
  const persist = xe(environmentId);
  const current = Se(environmentId).providerInstances?.codex;
  const [status, setStatus] = Q.useState(null);
  const [key, setKey] = Q.useState('');
  const [visible, setVisible] = Q.useState(false);
  const [savedKey, setSavedKey] = Q.useState(null);
  const [busy, setBusy] = Q.useState(false);
  const [message, setMessage] = Q.useState('');
  const busyRef = Q.useRef(false);
  Q.useEffect(() => {
    let active = true;
    api('officialInspect', { current }).then(
      (result) => { if (active) setStatus(result); },
      (error) => {
        if (!active) return;
        setMessage(error.message);
        api('officialStatus').then((result) => { if (active) setStatus(result); }).catch(() => {});
      },
    );
    return () => { active = false; };
  }, []);

  async function perform(fn) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setMessage('');
    try { await fn(); }
    catch (error) { setMessage(error.message); }
    finally { busyRef.current = false; setBusy(false); }
  }

  async function commit(draft) {
    let success = false;
    try {
      const result = await persist({ operation: 'upsert', instanceId: draft.id, instance: draft.instance });
      success = result._tag === 'Success';
    } finally {
      setStatus(await api('officialFinish', { operationId: draft.operationId, success }));
    }
    if (!success) throw new Error('saveFailed');
  }

  async function apply(mode) {
    setVisible(false);
    setSavedKey(null);
    await commit(await api('officialApply', { current, mode, ...(mode === 'api' && key ? { apiKey: key } : {}) }));
    setKey('');
  }

  Q.useEffect(() => {
    if (!status?.loginPending) return;
    let active = true;
    const timer = setInterval(async () => {
      try {
        const updated = await api('officialStatus');
        if (!active) return;
        setStatus(updated);
        if (updated.loginPending) return;
        clearInterval(timer);
        if (updated.accountStatus === 'connected') void perform(() => apply('account'));
        else setMessage('officialSignInRequired');
      } catch (error) {
        if (active) setMessage(error.message);
      }
    }, 1000);
    return () => { active = false; clearInterval(timer); };
  }, [status?.loginPending]);

  const button = (text, onClick, disabled = false) => jsx(j, {
    size: 'sm', variant: 'outline', type: 'button', disabled: busy || disabled, onClick, children: text,
  });
  const changeMode = (mode) => perform(() => apply(mode));
  return jsxs('section', {
    'aria-label': labels.official,
    className: 'space-y-4 rounded-lg border border-border p-4',
    children: [
      status && jsx('p', { className: 'font-medium', children: labels.current + ' · ' + labels[status.mode] }),
      jsxs('div', { className: 'space-y-3 border-b border-border pb-4', children: [
        jsx('h2', { className: 'font-medium', children: labels.account }),
        status?.loginPending
          ? jsxs('div', { className: 'flex items-center gap-3', children: [
            jsx('p', { role: 'status', children: labels.signingIn }),
            button(labels.cancel, () => perform(async () => setStatus(await api('officialCancelLogin')))),
          ] })
          : jsxs('div', { className: 'flex flex-wrap gap-2', children: [
            button(labels.signIn, () => perform(async () => setStatus(await api('officialStartLogin', { current })))),
            status?.accountStatus === 'connected' && (status.mode !== 'account' || !status.configured) &&
              button(labels.useAccount, () => changeMode('account')),
          ] }),
      ] }),
      jsxs('form', {
        className: 'space-y-2 border-b border-border pb-4',
        onSubmit: (event) => { event.preventDefault(); changeMode('api'); },
        children: [
          jsx('label', { htmlFor: 't3-win7-official-key', className: 'block font-medium', children: labels.password }),
          jsx('div', { className: 'text-sm text-muted-foreground', children: status?.endpoint ?? 'https://api.openai.com/v1' }),
          jsxs('div', { className: 'flex flex-wrap items-center gap-2', children: [
            jsx('input', {
              id: 't3-win7-official-key', className: 'min-w-48 flex-1 rounded-md border border-border bg-background px-2 py-1',
              type: visible ? 'text' : 'password', autoComplete: 'new-password', maxLength: 4096,
              spellCheck: false, value: savedKey ?? key, disabled: busy, placeholder: status?.hasKey ? labels.optional : undefined,
              onChange: (event) => { setSavedKey(null); setKey(event.currentTarget.value); },
            }),
            jsx(j, { size: 'sm', variant: 'ghost', type: 'button', disabled: busy || (!key && !status?.hasKey),
              onClick: () => perform(async () => {
                if (visible) setSavedKey(null);
                else if (!key) setSavedKey(await api('officialRevealKey'));
                setVisible(!visible);
              }), 'aria-label': visible ? labels.hide : labels.show,
              children: jsx(visible ? T3Win7EyeOff : T3Win7Eye, {}) }),
            jsx(j, { size: 'sm', type: 'submit', disabled: busy || (!key && !status?.hasKey), children: labels.useApi }),
          ] }),
        ],
      }),
      jsxs('div', { className: 'space-y-2', children: [
        jsxs('div', { className: 'flex items-center justify-between', children: [
          jsx('h2', { className: 'font-medium', children: labels.models }),
          button(labels.refresh, () => perform(async () => commit(await api('officialRefresh', { current })))),
        ] }),
        status?.models.length
          ? jsx('ul', { className: 'space-y-1 text-sm', children: status.models.map((model) => jsx('li', { children: model }, model)) })
          : jsx('p', { className: 'text-sm text-muted-foreground', children: labels.none }),
      ] }),
      message && jsx('p', { role: 'alert', className: 'text-sm text-muted-foreground',
        children: labels[message] ?? errors[message] ?? labels.officialConnectionFailed }),
    ],
  });
}

// 随固定的 T3 Providers 路由打包，使用上游 React 实例及供应商保存接口。
function T3Win7ModelConfig({ environmentId, remoteInstances }) {
  const jsx = $.jsx;
  const jsxs = $.jsxs;
  const api = T3Win7ModelConfigCommand;
  const persist = xe(environmentId);
  const locale = Q.useSyncExternalStore(T3Win7SubscribeLanguage, T3Win7GetLanguage);
  const copy = T3Win7ModelConfigText[locale] ?? T3Win7ModelConfigText.en;
  const labels = locale?.startsWith('zh') ? T3Win7OfficialCopy.zh : T3Win7OfficialCopy.en;
  const remote = remoteInstances !== undefined;
  const [tab, setTab] = Q.useState('official');
  const [localProviders, setProviders] = Q.useState([]);
  const providers = remote ? T3Win7ClaudeProfiles(remoteInstances) : localProviders;
  const [form, setForm] = Q.useState(null);
  const [keyVisible, setKeyVisible] = Q.useState(false);
  const [revealedKey, setRevealedKey] = Q.useState(null);
  const [busy, setBusy] = Q.useState(false);
  const [message, setMessage] = Q.useState('');
  const [showEndpointTools, setShowEndpointTools] = Q.useState(false);
  const [latency, setLatency] = Q.useState(null);
  const [catalog, setCatalog] = Q.useState(null);
  const [manualModel, setManualModel] = Q.useState(null);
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
    hideKey();
    setMessage('');
    setShowEndpointTools(false);
    setLatency(null);
    setCatalog(null);
    setManualModel(null);
    setForm({
      id: provider?.id,
      name: provider?.name ?? '',
      note: provider?.note ?? '',
      website: provider?.website ?? '',
      protocol: provider?.protocol ?? (remote ? 'messages' : 'chat-completions'),
      target: provider?.target ?? (remote ? 'claude' : 'codex'),
      binaryPath: provider?.binaryPath ?? '',
      upstream: provider?.upstream ?? '',
      models: provider?.models ?? [],
      defaultModel: provider?.defaultModel ?? '',
      savedUpstream: provider?.upstream,
      savedProtocol: provider?.protocol,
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
    hideKey();
    return perform(async () => {
      const { hasKey, savedUpstream, savedProtocol, defaultModel, note, website, ...values } = form;
      const profile = {
        ...values,
        ...(!remote && defaultModel ? { defaultModel } : {}),
        ...(!remote ? { note: note.trim(), website: website.trim() } : {}),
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

  function updateModels(models) {
    setForm({
      ...form,
      models,
      defaultModel: models.includes(form.defaultModel) ? form.defaultModel : '',
    });
    setMessage('');
  }

  function moveModel(index, offset) {
    const models = [...form.models];
    const destination = index + offset;
    if (destination < 0 || destination >= models.length) return;
    [models[index], models[destination]] = [models[destination], models[index]];
    updateModels(models);
  }

  function appendModels(ids) {
    const models = [...new Set([...form.models, ...ids])];
    if (models.length > 100) {
      setMessage('tooManyModels');
      return false;
    }
    updateModels(models);
    return true;
  }

  function addManualModel() {
    const models = [...new Set(manualModel.split(/\r?\n/u).map((model) => model.trim()).filter(Boolean))];
    if (models.length === 0 || models.some((model) => model.length > 256 || /[\x00-\x1f\x7f]/u.test(model))) {
      setMessage('invalidModelId');
    } else if (models.every((model) => form.models.includes(model))) {
      setMessage('duplicateModel');
    } else if (appendModels(models)) {
      setManualModel(null);
    }
  }

  function updateForm(key, value) {
    if (key === 'apiKey') setRevealedKey(null);
    if (key === 'upstream' || key === 'protocol') hideKey();
    if (['upstream', 'protocol', 'apiKey', 'clearKey'].includes(key)) {
      setLatency(null);
      setCatalog(null);
      setMessage('');
    }
    setForm({ ...form, [key]: value });
  }

  function runEndpointCommand(action) {
    const { id, upstream, protocol, apiKey, clearKey } = form;
    return perform(async () => {
      if (action === 'testEndpoint') setLatency(null);
      else setCatalog(null);
      const result = await api(action, { id, upstream, protocol, apiKey, clearKey });
      if (action === 'testEndpoint') {
        setLatency(result.elapsedMs);
        return;
      }
      const models = result.models.filter((model) => !form.models.includes(model));
      if (models.length === 0) {
        setMessage('noNewModels');
        return;
      }
      setCatalog({ models, selected: [], truncated: result.truncated });
    });
  }

  function remove(provider) {
    return perform(async () => {
      const message = `${copy.confirmRemove(provider.name.replace(/[\r\n]+/gu, ' '))}\n${copy.removeDetails}`;
      const confirmation = await O(() => le().dialogs.confirm(message, { variant: 'destructive' }));
      if (confirmation._tag !== 'Success' || !confirmation.value) return;
      const result = await persist({ operation: 'remove', instanceId: provider.id });
      if (result._tag === 'Failure') throw new Error('removeFailed');
      if (!remote) setProviders(await api('remove', { id: provider.id }));
      hideKey();
      setForm(null);
      setMessage('removed');
    });
  }

  function field(label, key, options = {}) {
    const { element = 'input', hint, action, end, ...attributes } = options;
    const id = `t3-model-provider-${key}`;
    const input = jsx(element, {
      id,
      className: end ? `${inputClass} pr-10` : inputClass,
      value: form[key],
      onChange: (event) => updateForm(key, event.currentTarget.value),
      ...attributes,
      disabled: busy || attributes.disabled,
    });
    return jsxs('div', {
      className: 'grid min-w-0 content-start gap-1.5 text-sm',
      children: [jsxs('div', {
        className: 'flex flex-wrap items-center justify-between gap-2',
        children: [jsx('label', { htmlFor: id, className: 'font-medium', children: label }), action],
      }), end ? jsxs('div', { className: 'relative', children: [input, end] }) : input,
      hint && jsx('span', { className: 'text-xs text-muted-foreground', children: hint })],
    });
  }

  const inputClass = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm';
  const formButton = (label, onClick, attributes = {}) => jsx(j, {
    type: 'button', size: 'sm', variant: 'outline', onClick, children: label, ...attributes,
    disabled: busy || attributes.disabled,
  });

  let keepsSavedKey = false;
  if (form?.hasKey && !form.clearKey && form.protocol === form.savedProtocol) {
    try {
      keepsSavedKey = T3Win7ProviderBaseUrl(form.upstream, form.protocol).href === form.savedUpstream;
    } catch {
      // 未输完接口地址时仍然允许继续编辑。
    }
  }

  function hideKey() {
    setKeyVisible(false);
    setRevealedKey(null);
  }

  function toggleKey() {
    if (keyVisible) return hideKey();
    if (!remote && keepsSavedKey && !form.apiKey) {
      const { id, upstream, protocol } = form;
      return perform(async () => {
        setRevealedKey(await api('revealKey', { id, upstream, protocol }));
        setKeyVisible(true);
      });
    }
    setKeyVisible(true);
  }

  const thirdPartyPanel = tab === 'thirdParty' || remote ? jsxs('section', {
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
              provider.note && jsx('p', { className: 'break-words text-sm text-muted-foreground', children: provider.note }),
              provider.website && jsx('a', { className: 'block break-all text-sm underline', href: provider.website,
                target: '_blank', rel: 'noopener noreferrer', children: provider.website }),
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
          jsxs('div', {
            className: 'grid gap-4 sm:grid-cols-2',
            children: [
              field(copy.name, 'name', { required: true, maxLength: 100, placeholder: copy.namePlaceholder }),
              !remote && field(copy.note, 'note', { maxLength: 240, placeholder: copy.notePlaceholder }),
            ],
          }),
          !remote && field(copy.website, 'website', { type: 'url', maxLength: 2048, placeholder: copy.websitePlaceholder }),
          field(copy.apiKey, 'apiKey', {
            type: keyVisible ? 'text' : 'password',
            value: revealedKey ?? form.apiKey,
            autoComplete: 'new-password',
            disabled: form.clearKey,
            placeholder: keepsSavedKey ? '••••••••' : copy.optionalKey,
            hint: keepsSavedKey ? copy.keepKey : undefined,
            end: jsx(j, {
              type: 'button', size: 'icon-sm', variant: 'ghost',
              className: 'absolute right-1 top-1/2 -translate-y-1/2 text-muted-foreground',
              disabled: busy || form.clearKey || (remote && keepsSavedKey && !form.apiKey && !keyVisible),
              'aria-controls': 't3-model-provider-apiKey',
              'aria-label': keyVisible ? copy.hideKey : copy.showKey,
              title: keyVisible ? copy.hideKey : copy.showKey,
              onClick: toggleKey,
              children: jsx(keyVisible ? T3Win7EyeOff : T3Win7Eye, { 'aria-hidden': true }),
            }),
          }),
          form.hasKey && jsxs('label', {
            className: 'flex items-center gap-2 text-sm',
            children: [
              jsx('input', { type: 'checkbox', checked: form.clearKey, disabled: busy, onChange: (event) => {
                const clearKey = event.currentTarget.checked;
                setLatency(null);
                setCatalog(null);
                setMessage('');
                hideKey();
                setForm({ ...form, clearKey, apiKey: clearKey ? '' : form.apiKey });
              } }),
              copy.clearKey,
            ],
          }),
          jsxs('div', {
            className: 'grid gap-4 sm:grid-cols-2',
            children: [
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
            ],
          }),
          remote && field(copy.binaryPath, 'binaryPath', { placeholder: 'claude' }),
          field(copy.endpoint, 'upstream', {
            type: 'url',
            required: true,
            hint: copy.endpointHint,
            placeholder: 'https://example.com/v1',
            action: !remote && formButton(copy.manageEndpoint, () => setShowEndpointTools(!showEndpointTools), {
              variant: 'ghost', 'aria-expanded': showEndpointTools,
            }),
          }),
          showEndpointTools && jsxs('div', {
            className: 'flex flex-wrap items-center gap-2 rounded-md border border-border p-3 text-sm',
            children: [
              formButton(copy.testEndpoint, () => runEndpointCommand('testEndpoint'), { disabled: !form.upstream.trim() }),
              jsx('span', { className: 'text-muted-foreground', children: copy.endpointTestHint }),
              latency !== null && jsx('span', { role: 'status', children: copy.endpointLatency(latency) }),
            ],
          }),
          jsxs('div', {
            className: 'grid min-w-0 gap-2 text-sm',
            children: [
              jsxs('div', {
                className: 'flex flex-wrap items-center justify-between gap-2',
                children: [
                  jsx('span', { className: 'font-medium', children: copy.models }),
                  jsxs('div', {
                    className: 'flex flex-wrap gap-2',
                    children: [
                      !remote && formButton(copy.fetchModels, () => runEndpointCommand('fetchModels'), { disabled: !form.upstream.trim() }),
                      formButton(copy.manualAdd, () => setManualModel(manualModel === null ? '' : null), { 'aria-expanded': manualModel !== null }),
                    ],
                  }),
                ],
              }),
              manualModel !== null && jsxs('div', {
                className: 'flex items-center gap-2',
                children: [
                  jsx('textarea', {
                    rows: 2, className: inputClass, autoFocus: true,
                    'aria-label': copy.modelId, placeholder: copy.modelId, maxLength: 25700, disabled: busy,
                    value: manualModel, onChange: (event) => setManualModel(event.currentTarget.value),
                  }),
                  formButton(copy.addModel, addManualModel),
                ],
              }),
              catalog && jsxs('fieldset', {
                className: 'space-y-2 rounded-md border border-border p-3',
                disabled: busy,
                children: [
                  jsx('legend', { className: 'font-medium', children: copy.availableModels }),
                  catalog.truncated && jsx('p', { className: 'text-muted-foreground', children: copy.truncatedModels }),
                  jsx('div', {
                    className: 'grid max-h-48 gap-2 overflow-y-auto',
                    children: catalog.models.map((model) => jsxs('label', {
                      className: 'flex items-center gap-2 break-all',
                      children: [
                        jsx('input', {
                          type: 'checkbox', checked: catalog.selected.includes(model),
                          onChange: (event) => setCatalog({ ...catalog, selected: event.currentTarget.checked
                            ? [...catalog.selected, model] : catalog.selected.filter((id) => id !== model) }),
                        }),
                        model,
                      ],
                    }, model)),
                  }),
                  jsxs('div', {
                    className: 'flex gap-2',
                    children: [
                      formButton(copy.addSelected, () => { if (appendModels(catalog.selected)) setCatalog(null); }, {
                        disabled: catalog.selected.length === 0,
                      }),
                      formButton(copy.cancel, () => setCatalog(null), { variant: 'ghost' }),
                    ],
                  }),
                ],
              }),
              form.models.length > 0 && jsx('ul', {
                className: 'divide-y divide-border rounded-md border border-border',
                children: form.models.map((model, index) => jsxs('li', {
                  className: 'flex items-center justify-between gap-2 px-3 py-1',
                  children: [
                    jsx('span', { className: 'break-all', children: model }),
                    jsxs('div', { className: 'flex flex-wrap items-center gap-1', children: [
                      formButton(labels.up, () => moveModel(index, -1), { variant: 'ghost', disabled: index === 0 }),
                      formButton(labels.down, () => moveModel(index, 1), { variant: 'ghost', disabled: index === form.models.length - 1 }),
                      formButton(copy.remove, () => updateModels(form.models.filter((id) => id !== model)), {
                        variant: 'ghost', 'aria-label': copy.removeModel(model),
                      }),
                    ] }),
                  ],
                }, model)),
              }),
            ],
          }),
          !remote && field(copy.defaultModel, 'defaultModel', {
            element: 'select',
            hint: copy.defaultModelHint,
            children: [
              jsx('option', { value: '', children: copy.firstListedModel }, ''),
              ...form.models.map((model) => jsx('option', { value: model, children: model }, model)),
            ],
          }),
          jsxs('div', {
            className: 'flex gap-2',
            children: [
              jsx(j, { type: 'submit', size: 'sm', disabled: busy, children: copy.save }),
              jsx(j, { type: 'button', variant: 'outline', size: 'sm', disabled: busy, onClick: () => { hideKey(); setForm(null); }, children: copy.cancel }),
            ],
          }),
        ],
      }),
      message && jsx('p', { role: 'status', className: 'text-sm text-muted-foreground', children: copy[message] ?? copy.operationFailed }),
    ],
  }) : null;
  if (remote) return thirdPartyPanel;
  return jsxs('div', {
    className: 'space-y-4',
    children: [
      jsx('div', { role: 'tablist', 'aria-label': copy.title, className: 'flex gap-2', children:
        ['official', 'thirdParty'].map((id) => jsx(j, {
          role: 'tab', 'aria-selected': tab === id, size: 'sm',
          variant: tab === id ? 'default' : 'outline', disabled: busy,
          onClick: () => { hideKey(); setTab(id); }, children: labels[id],
        }, id)),
      }),
      tab === 'official'
        ? jsx(T3Win7OfficialModels, { environmentId, labels, errors: copy })
        : thirdPartyPanel,
    ],
  });
}
