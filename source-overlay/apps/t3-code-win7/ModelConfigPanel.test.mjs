import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createContext, runInContext } from 'node:vm';

const source = readFileSync(new URL('./ModelConfigPanel.js', import.meta.url), 'utf8');

function find(node, predicate) {
  if (Array.isArray(node)) {
    for (const child of node) {
      const match = find(child, predicate);
      if (match) return match;
    }
  } else if (node && typeof node === 'object') {
    if (predicate(node)) return node;
    return find(node.props?.children, predicate);
  }
}

test('官方已保存的 Key 只在点击显示时读取，隐藏后清除输入框中的明文', async () => {
  const states = [];
  let cursor = 0;
  let mounted = false;
  const calls = [];
  const jsx = (type, props) => ({ type, props });
  const context = createContext({
    $: { jsx, jsxs: jsx }, j: 'button', T3Win7Eye: 'eye', T3Win7EyeOff: 'eye-off',
    Se: () => ({}), xe: () => async () => ({ _tag: 'Success' }),
    Q: {
      useState(initial) {
        const slot = cursor++;
        if (!(slot in states)) states[slot] = initial;
        return [states[slot], (next) => { states[slot] = next; }];
      },
      useRef: (current) => ({ current }),
      useEffect: (effect) => { if (!mounted) effect(); },
    },
    window: { addEventListener() {}, removeEventListener() {}, async t3Win7ModelConfig(action) {
      calls.push(action);
      if (action === 'officialInspect') return { ok: true, value: { mode: 'api', models: [], hasKey: true } };
      assert.equal(action, 'officialRevealKey');
      return { ok: true, value: 'synthetic-saved-key' };
    } },
  });
  runInContext(source, context);
  function render() {
    cursor = 0;
    const tree = runInContext('T3Win7OfficialModels({environmentId:"local",labels:{show:"show",hide:"hide"},errors:{}})', context);
    mounted = true;
    return { input: find(tree, ({ type }) => type === 'input').props,
      eye: find(tree, ({ props }) => ['show', 'hide'].includes(props['aria-label'])).props };
  }
  render();
  await new Promise((resolve) => setImmediate(resolve));
  let view = render();
  assert.equal(view.input.type, 'password');
  assert.equal(view.input.value, '');
  assert.deepEqual(calls, ['officialInspect']);
  assert.equal(view.eye.disabled, false);
  await view.eye.onClick();
  view = render();
  assert.equal(view.input.type, 'text');
  assert.equal(view.input.value, 'synthetic-saved-key');
  await view.eye.onClick();
  view = render();
  assert.equal(view.input.type, 'password');
  assert.equal(view.input.value, '');
  assert.deepEqual(calls, ['officialInspect', 'officialRevealKey']);
});

test('面板跟随原版语言切换并保留未提交的表单', async () => {
  const html = { lang: 'en' };
  const state = [];
  let cursor = 0;
  let changed;
  let unsubscribe;
  let tree;
  const calls = [];
  const mutations = [];
  const confirmations = [];
  let confirmRemoval = false;
  const jsx = (type, props) => ({ type, props });
  const render = () => {
    cursor = 0;
    tree = runInContext('T3Win7ModelConfig({ environmentId: "local" })', context);
  };
  const context = createContext({
    $: { jsx, jsxs: jsx },
    Q: {
      useSyncExternalStore(subscribe, read) {
        unsubscribe ??= subscribe(render);
        return read();
      },
      useState(value) {
        const index = cursor++;
        if (!(index in state)) state[index] = value;
        return [state[index], (next) => { state[index] = next; }];
      },
      useRef: (current) => ({ current }),
      useEffect() {},
    },
    j: 'button',
    URL,
    T3Win7Eye: 'eye',
    T3Win7EyeOff: 'eye-off',
    O: async (invoke) => ({ _tag: 'Success', value: await invoke() }),
    le: () => ({
      dialogs: {
        confirm(message, options) {
          confirmations.push({ message, variant: options.variant });
          return confirmRemoval;
        },
      },
    }),
    xe: (environmentId) => async (mutation) => {
      mutations.push({ environmentId, mutation });
      return { _tag: 'Success' };
    },
    window: {
      async t3Win7ModelConfig(action, payload) {
        calls.push({ action, payload });
        if (action === 'fetchModels') return { ok: true, value: { models: ['a', 'sdk/b'], truncated: false } };
        if (action === 'testEndpoint') return { ok: true, value: { elapsedMs: 15 } };
        if (action === 'revealKey') return { ok: true, value: 'synthetic API key' };
        if (action === 'save') return { ok: true, value: { id: 'saved', instance: {}, operationId: 'transaction' } };
        if (action === 'finish') {
          return { ok: true, value: [{ id: 'saved', name: '测试供应商', protocol: 'responses',
            upstream: 'https://example.test/v1', hasKey: true, models: ['a', 'sdk/b'] }] };
        }
        return { ok: true, value: [] };
      },
    },
    document: { documentElement: html },
    MutationObserver: class {
      constructor(callback) { changed = callback; }
      observe(element, options) {
        assert.equal(element, html);
        assert.equal(options.attributeFilter.join(','), 'lang');
      }
      disconnect() { changed = undefined; }
    },
  });
  runInContext(source, context);
  render();
  assert.ok(find(tree, ({ props }) => props.role === 'tablist' && props['aria-label'] === 'Model providers'));
  assert.ok(find(tree, ({ type, props }) => type === 'button' && props.children === 'Official'));
  find(tree, ({ type, props }) => type === 'button' && props.children === 'Third-party providers').props.onClick();
  render();
  find(tree, ({ type, props }) => type === 'button' && props.children === 'Add provider').props.onClick();
  render();
  const select = () => find(tree, ({ type, props }) => type === 'select' &&
    props.children.some((option) => option.props.value === 'responses'));
  const target = () => find(tree, ({ type, props }) => type === 'select' &&
    props.children.some((option) => option.props.value === 'dsh'));
  assert.equal(target().props.value, 'codex');
  assert.equal(target().props.children.find((option) => option.props.value === 'dsh').props.children, 'DeepSeek Harness');
  target().props.onChange({ currentTarget: { value: 'dsh' } });
  render();
  assert.equal(select().props.value, 'chat-completions');
  select().props.onChange({ currentTarget: { value: 'responses' } });
  render();

  // 模拟原版 i18n 激活 locale 后写入 <html lang>。
  html.lang = 'zh';
  changed();
  assert.ok(find(tree, ({ props }) => props.role === 'tablist' && props['aria-label'] === '模型供应商'));
  assert.ok(find(tree, ({ type, props }) => type === 'h2' && props.children === '模型供应商'));
  assert.ok(find(tree, ({ type, props }) => type === 'button' && props.children === '添加供应商'));
  assert.equal(target().props.value, 'dsh');
  assert.equal(select().props.value, 'responses');
  const endpoint = () => find(tree, ({ props }) => props.type === 'url' && props.required);
  assert.equal(endpoint().props.placeholder, 'https://example.com/v1');
  const key = () => find(tree, ({ props }) => props.id === 't3-model-provider-apiKey');
  assert.equal(key().props.type, 'password');
  assert.equal(key().props.placeholder, '可选');
  assert.equal(target().props.children.find((option) => option.props.value === 'dsh').props.children, 'DeepSeek Harness');
  const scope = find(tree, ({ type, props }) => type === 'label' && props.children === 'Agent');
  assert.ok(scope);
  const notes = find(tree, ({ props }) => props.placeholder === '例如：公司专用账号（可选）');
  assert.ok(notes);
  assert.ok(find(tree, ({ props }) => props.placeholder === 'https://example.com（可选）'));
  const defaultModel = () => find(tree, ({ type, props }) => type === 'select' && props.children[0].props.value === '');
  const button = (label) => find(tree, ({ type, props }) => type === 'button' &&
    (props.children === label || props['aria-label'] === label));
  key().props.onChange({ currentTarget: { value: 'synthetic draft key' } });
  render();
  assert.equal(button('显示 API 密钥').props.type, 'button');
  button('显示 API 密钥').props.onClick();
  render();
  assert.equal(key().props.type, 'text');
  assert.equal(key().props.value, 'synthetic draft key');
  button('隐藏 API 密钥').props.onClick();
  render();
  assert.equal(key().props.type, 'password');
  assert.equal(key().props.value, 'synthetic draft key');
  const manual = (value) => {
    button('手动添加').props.onClick();
    render();
    find(tree, ({ type }) => type === 'textarea').props.onChange({ currentTarget: { value } });
    render();
    button('添加模型').props.onClick();
    render();
  };
  manual('a\n b  \nb\n');
  assert.equal(defaultModel().props.children.map((option) => option.props.value).join(','), ',a,b');
  assert.equal(button('获取模型列表').props.disabled, true);
  endpoint().props.onChange({ currentTarget: { value: 'https://example.test/v1' } });
  render();
  button('管理与测速').props.onClick();
  render();
  await button('测试连通性').props.onClick();
  render();
  assert.ok(find(tree, ({ props }) => props.role === 'status' && props.children === '模型列表接口可访问，用时 15 毫秒。'));
  await button('获取模型列表').props.onClick();
  render();
  const selectReturnedModel = find(tree, ({ type, props }) => type === 'label' &&
    Array.isArray(props.children) && props.children[1] === 'sdk/b');
  selectReturnedModel.props.children[0].props.onChange({ currentTarget: { checked: true } });
  render();
  button('添加所选模型').props.onClick();
  render();
  assert.equal(defaultModel().props.children.map((option) => option.props.value).join(','), ',a,b,sdk/b');
  defaultModel().props.onChange({ currentTarget: { value: 'b' } });
  render();
  const moveUp = [];
  const collectUp = (node) => {
    if (Array.isArray(node)) node.forEach(collectUp);
    else if (node && typeof node === 'object') {
      if (node.type === 'button' && node.props.children === '上移') moveUp.push(node);
      collectUp(node.props?.children);
    }
  };
  collectUp(tree);
  moveUp[1].props.onClick();
  render();
  assert.equal(defaultModel().props.children.map((option) => option.props.value).join(','), ',b,a,sdk/b');
  assert.equal(defaultModel().props.value, 'b');
  button('下移').props.onClick();
  render();
  button('移除模型 b').props.onClick();
  render();
  assert.equal(defaultModel().props.value, '');
  html.lang = 'en';
  changed();
  assert.ok(find(tree, ({ props }) => props.role === 'tablist' && props['aria-label'] === 'Model providers'));
  assert.equal(select().props.value, 'responses');
  await find(tree, ({ type }) => type === 'form').props.onSubmit({ preventDefault() {} });
  assert.equal(calls.find(({ action }) => action === 'save').payload.models.join(','), 'a,sdk/b');
  assert.equal(calls.find(({ action }) => action === 'fetchModels').payload.upstream, 'https://example.test/v1');
  assert.equal(mutations[0].environmentId, 'local');
  assert.equal(mutations[0].mutation.instanceId, 'saved');
  render();
  html.lang = 'zh';
  changed();
  button('编辑').props.onClick();
  render();
  assert.equal(key().props.type, 'password');
  assert.equal(key().props.value, '');
  await button('显示 API 密钥').props.onClick();
  render();
  assert.equal(key().props.value, 'synthetic API key');
  assert.equal(calls.find(({ action }) => action === 'revealKey').payload.upstream, 'https://example.test/v1');
  button('隐藏 API 密钥').props.onClick();
  render();
  assert.equal(key().props.value, '');
  button('取消').props.onClick();
  render();
  await button('删除').props.onClick();
  assert.match(confirmations[0].message, /^删除供应商「测试供应商」？\n将删除已保存的 API 配置和模型项。/u);
  assert.match(confirmations[0].message, /要继续使用过此供应商的会话，请选择其他供应商。$/u);
  assert.equal(confirmations[0].variant, 'destructive');
  assert.equal(mutations.length, 1);
  confirmRemoval = true;
  await button('删除').props.onClick();
  assert.equal(mutations[1].mutation.operation, 'remove');
  assert.equal(mutations[1].mutation.instanceId, 'saved');
  assert.equal(calls.find(({ action }) => action === 'remove').payload.id, 'saved');
  unsubscribe();
  assert.equal(changed, undefined);
});

test('Claude 远端绑定创建独立实例，换址清除敏感字段且保留同址密钥', () => {
  const context = createContext({ URL });
  runInContext(source, context);
  const mutation = runInContext('T3Win7ClaudeMutation', context);
  const profiles = runInContext('T3Win7ClaudeProfiles', context);
  const id = 'claude-t3win7-' + 'a'.repeat(32);
  const form = { name: 'Host Claude', binaryPath: 'C:\\fixtures\\claude.exe',
    upstream: 'https://example.test/provider/v1', models: ['same', 'same'], apiKey: 'synthetic only' };
  const created = mutation(form, undefined, id);
  assert.equal(created.operation, 'create');
  assert.equal(created.instance.driver, 'claudeAgent');
  assert.equal(created.instance.config.homePath, '~/.claude-t3win7-' + 'a'.repeat(32));
  assert.equal(created.instance.config.customModels.join(','), 'same');
  assert.equal(created.instance.environment[0].value, 'https://example.test/provider');
  assert.equal(created.instance.environment.at(-1).sensitive, true);
  const safe = JSON.parse(JSON.stringify(created.instance));
  Object.assign(safe.environment.at(-1), { value: '', valueRedacted: true });
  const result = profiles({ [id]: safe, claude: safe, codex: { driver: 'codex' } });
  assert.equal(result.length, 1);
  assert.equal(result[0].upstream, form.upstream);
  assert(result[0].hasKey);
  const keep = mutation({ ...form, apiKey: '' }, result[0], id);
  assert.equal(keep.operation, 'upsert');
  assert.equal(keep.instance.environment.at(-1).valueRedacted, true);
  for (const upstream of [form.upstream + '/', form.upstream + '/messages']) {
    const legacy = mutation({ ...form, upstream, apiKey: '' }, result[0], id);
    assert.equal(legacy.instance.environment[0].value, 'https://example.test/provider');
    assert.equal(legacy.instance.environment.at(-1).valueRedacted, true);
  }
  const clear = mutation({ ...form, clearKey: true }, result[0], id);
  assert.equal(clear.instance.environment.at(-1).value, '');
  assert.equal(clear.instance.environment.at(-1).valueRedacted, undefined);
  for (const origin of ['http://127.0.0.1:8080', 'http://192.0.2.10:8080', 'http://[2001:db8::10]:8080', 'http://example.test']) {
    const moved = mutation({ ...form, upstream: `${origin}/v1/messages`, apiKey: '' }, result[0], id);
    assert.equal(moved.instance.environment[0].value, origin);
    assert.equal(moved.instance.environment.at(-1).valueRedacted, undefined);
  }
  for (const upstream of ['ftp://example.test/v1/messages', 'http://u:p@example.test/v1/messages',
    'https://example.test//v1/messages', 'https://example.test/v1/messages?', 'https://example.test/v1/messages#', 'https://example.test/v1/responses']) {
    assert.throws(() => mutation({ ...form, upstream }, undefined, id), { message: 'invalidMessagesEndpoint' });
  }
});
