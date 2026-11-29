function* t3Win7CodexSettings(client, initialized, input, cwd, threadId) {
  const call = (method, params) => client.raw.request(method, params);
  const config = () => call('config/read', { includeLayers: false, ...(cwd ? { cwd } : {}) });
  if (input.action === 'memory' || input.action === 'set-memory') {
    if (input.action === 'set-memory') {
      if (typeof input.enabled !== 'boolean') return { error: 'Invalid memory setting.' };
      const status = yield* call('config/batchWrite', { edits: [
        { keyPath: 'features.memories', value: input.enabled, mergeStrategy: 'replace' },
        { keyPath: 'memories.generate_memories', value: input.enabled, mergeStrategy: 'replace' },
        { keyPath: 'memories.use_memories', value: input.enabled, mergeStrategy: 'replace' },
      ], reloadUserConfig: true });
      if (status.status === 'okOverridden') return { error: 'A higher priority Codex setting overrides this value.' };
    }
    const { config: current } = yield* config();
    const enabled = current.features?.memories === true;
    const generate = enabled && current.memories?.generate_memories !== false;
    const use = enabled && current.memories?.use_memories !== false;
    if (input.action === 'set-memory' && (generate !== input.enabled || use !== input.enabled)) {
      return { error: 'A higher priority Codex setting overrides this value.' };
    }
    return { generate, use };
  }

  if (threadId) {
    const { config: current } = yield* config();
    if (current.features?.memories !== true || current.memories?.generate_memories === false) {
      return { error: 'Enable memory generation for this Codex profile first.' };
    }
    if (current.thread_store?.type === 'remote') return { error: 'The remote thread store does not expose this chat’s memory mode.' };
    const readMode = () => {
      const sqliteHome = current.sqlite_home ?? process.env.CODEX_SQLITE_HOME ?? initialized.codexHome;
      const db = new NodeSqlite.DatabaseSync(NodePath.join(sqliteHome, 'state_5.sqlite'), { readOnly: true });
      try { return db.prepare('SELECT memory_mode FROM threads WHERE id = ?').get(threadId)?.memory_mode; }
      finally { db.close(); }
    };
    let mode;
    try { mode = readMode(); } catch { return { error: 'Codex has not saved a readable memory mode for this chat.' }; }
    if (!['enabled', 'disabled', 'polluted'].includes(mode)) return { error: 'Codex has not saved a readable memory mode for this chat.' };
    if (input.action === 'set-thread-memory') {
      if (typeof input.enabled !== 'boolean') return { error: 'Invalid memory setting.' };
      const expected = input.enabled ? 'enabled' : 'disabled';
      yield* call('thread/memoryMode/set', { threadId, mode: expected });
      try { mode = readMode(); } catch { mode = undefined; }
      if (mode !== expected) return { error: 'Codex could not confirm the saved memory mode.' };
    }
    return { mode };
  }

  const scope = cwd ? { cwds: [cwd] } : {};
  const list = (marketplaces) => marketplaces.flatMap((store) => store.plugins.map((plugin) => ({
    id: plugin.id, name: plugin.name, store: store.name, storeLabel: store.interface?.displayName ?? store.name,
    marketplacePath: store.path, label: plugin.interface?.displayName ?? plugin.name,
    installed: plugin.installed, enabled: plugin.enabled, authPolicy: plugin.authPolicy,
    canInstall: plugin.installPolicy !== 'NOT_AVAILABLE' && plugin.availability !== 'DISABLED_BY_ADMIN',
  })));
  if (input.action === 'plugins') {
    const method = input.available ? 'plugin/list' : 'plugin/installed';
    const result = yield* call(method, scope);
    return { plugins: list(result.marketplaces).filter((plugin) => input.available ? !plugin.installed : plugin.installed),
      incomplete: result.marketplaceLoadErrors.length > 0 };
  }
  const method = input.action === 'install' || (input.action === 'details' && input.available) ? 'plugin/list' : 'plugin/installed';
  const result = yield* call(method, scope);
  const plugin = list(result.marketplaces).find((row) => row.id === input.pluginId && row.store === input.store);
  if (!plugin) return { error: 'Codex could not find this plugin in the selected scope.' };
  const source = plugin.marketplacePath ? { marketplacePath: plugin.marketplacePath } : { remoteMarketplaceName: plugin.store };
  const selector = { ...source, pluginName: plugin.name };
  if (input.action === 'details') {
    const { plugin: details } = yield* call('plugin/read', selector);
    return { description: details.description, authPolicy: details.summary.authPolicy,
      skills: details.skills.map(({ name, description }) => ({ name, description })),
      apps: details.apps.map(({ name, description, isAccessible }) => ({ name, description, isAccessible })),
      mcpServers: details.mcpServers };
  }
  let apps = [];
  if (input.action === 'install' && !plugin.installed && plugin.canInstall) {
    const installed = yield* call('plugin/install', selector);
    apps = installed.appsNeedingAuth.map((app) => app.name);
  } else if (input.action === 'uninstall' && plugin.installed) {
    yield* call('plugin/uninstall', { pluginId: plugin.id });
  } else if (input.action === 'set-plugin' && plugin.installed && typeof input.enabled === 'boolean') {
    const written = yield* call('config/batchWrite', { edits: [
      { keyPath: `plugins.${JSON.stringify(plugin.id)}.enabled`, value: input.enabled, mergeStrategy: 'replace' },
    ], reloadUserConfig: true });
    if (written.status === 'okOverridden') return { error: 'A higher priority Codex setting overrides this value.' };
  } else return { error: 'This action is unavailable for the selected plugin.' };
  const confirmed = list((yield* call('plugin/installed', scope)).marketplaces)
    .find((row) => row.id === plugin.id && row.store === plugin.store && row.installed);
  if (input.action === 'uninstall' ? confirmed : !confirmed || (input.action === 'set-plugin' && confirmed.enabled !== input.enabled)) {
    return { error: 'Codex could not confirm the saved plugin state.' };
  }
  return { apps };
}
