import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

function patchFile(path, replacements) {
  let source = readFileSync(path, 'utf8');
  for (const [before, after] of replacements) {
    if (source.split(before).length !== 2) throw new Error(`Codex skill patch anchor mismatch in ${path}: ${before}`);
    source = source.replace(before, () => after);
  }
  writeFileSync(path, source);
}

function t3Win7CodexSkillsForCwd(response, cwd) {
  // The protocol echoes the requested cwd. Never mix results from another folder.
  const key = (value) => {
    const normalized = NodePath.normalize(value);
    return process.platform === 'win32' ? normalized.toLowerCase() : normalized;
  };
  const skills = response.data.find((entry) => key(entry.cwd) === key(cwd))?.skills ?? [];
  const qualified = skills.map((skill) => {
    if (typeof skill.pluginId !== 'string') return { skill, name: skill.name };
    const [plugin, marketplace] = skill.pluginId.split('@');
    if (!plugin || !marketplace) return { skill, name: skill.name };
    const name = skill.name.includes(':') ? skill.name : `${plugin}:${skill.name}`;
    return { skill, name, marketplace };
  });
  const names = new Map();
  for (const { skill, name } of qualified) {
    if (skill.enabled) names.set(name, (names.get(name) ?? 0) + 1);
  }
  return qualified.map(({ skill, name, marketplace }) => ({
    skill,
    name: marketplace && names.get(name) > 1 ? `${name}:${marketplace}` : name,
  }));
}

function t3Win7CodexSkillInputs(text, skills) {
  const byName = new Map();
  for (const { name, skill } of skills) {
    if (!skill.enabled) continue;
    byName.set(name, byName.has(name) ? null : skill);
  }
  const inputs = [];
  const seenPaths = new Set();
  const rewritten = text.replace(T3_WIN7_CODEX_SKILL_TOKEN, (mention, prefix, token) => {
    const skill = byName.get(token);
    if (!skill) return mention;
    if (!seenPaths.has(skill.path)) {
      seenPaths.add(skill.path);
      inputs.push({ type: 'skill', name: skill.name, path: skill.path });
    }
    // Codex's plain-mention lexer stops at dots. The structured item already identifies the
    // selected skill, so avoid also selecting a different skill from a truncated token.
    return token.includes('.') ? `${prefix}${token}` : mention;
  });
  return { text: rewritten, inputs };
}

const skillNameCharacters = '[a-zA-Z0-9:_.-]';
const originalSkillNameCharacters = '[a-zA-Z0-9:_-]';
const skillToken = /(^|\s)\p{Sc}(?![0-9][0-9_]*(?:[kKmMbBtT]|[eE][0-9]+)?(?:\s|$))(?=[a-zA-Z0-9:_.-]*[a-zA-Z])([a-zA-Z0-9][a-zA-Z0-9:_.-]*)(?=\s|$)/gu;

const workspaceRefresh = `const t3Win7CodexSkillWorkspaces = new Map();
function t3Win7WatchDraftSkillWorkspace(target, cwd) {
  if (target.cwds.has(cwd)) return;
  target.cwds.add(cwd);
  // Codex registers project watches when a thread starts. Draft probes only call skills/list.
  const agents = NodePath.join(cwd, '.agents');
  let folderWatch;
  let rootWatch;
  let pending;
  const refresh = () => {
    clearTimeout(pending);
    pending = setTimeout(() => runFork(offer$1(target.queue, cwd)), 350);
  };
  const watch = (path, recursive, listener) => {
    try {
      const watcher = NodeFS.watch(path, { recursive, persistent: false }, listener);
      watcher.on('error', () => watcher.close());
      return watcher;
    } catch { return undefined; }
  };
  const watchAgents = () => {
    folderWatch?.close();
    folderWatch = watch(agents, true, (_event, name) => {
      if (!name || /^skills(?:[\\\\/]|$)/i.test(name)) refresh();
    });
  };
  watchAgents();
  rootWatch = watch(cwd, false, (_event, name) => {
    if (!name || name.toLowerCase() === '.agents') {
      watchAgents();
      refresh();
    }
  });
  target.close.push(() => { clearTimeout(pending); folderWatch?.close(); rootWatch?.close(); });
}
const t3Win7InvalidateCodexSkills = (instanceId, cwd) => suspend(() => {
  const target = t3Win7CodexSkillWorkspaces.get(instanceId);
  if (!target) return void_;
  if (cwd) t3Win7WatchDraftSkillWorkspace(target, cwd);
  return forEach(target.cwds, (workspace) => offer$1(target.queue, workspace), { discard: true });
});
const t3Win7TrackCodexSkillWorkspaces = fn("t3Win7TrackCodexSkillWorkspaces")(function* (instanceId) {
  const target = { queue: yield* unbounded$2(), cwds: new Set(), close: [] };
  t3Win7CodexSkillWorkspaces.set(instanceId, target);
  yield* addFinalizer(() => suspend(() => {
    if (t3Win7CodexSkillWorkspaces.get(instanceId) === target) t3Win7CodexSkillWorkspaces.delete(instanceId);
    for (const close of target.close) close();
    return end(target.queue);
  }));
  return target;
});
`;

export function patchCodexSkills(scratch) {
  const dist = join(scratch, 'apps/server/dist');
  patchFile(join(dist, 'runtimeLayer-CMUqXtti.mjs'), [
    [
      'function parseCodexSkillsListResponse(response, cwd) {\n\tconst matchingEntry = response.data.find((entry) => entry.cwd === cwd);\n\treturn (matchingEntry ? matchingEntry.skills : response.data.flatMap((entry) => entry.skills)).map((skill) => {',
      `${t3Win7CodexSkillsForCwd}\nfunction parseCodexSkillsListResponse(response, cwd) {\n\treturn t3Win7CodexSkillsForCwd(response, cwd).map(({ skill, name }) => {`,
    ],
    [
      'name: skill.name,\n\t\t\tpath: skill.path,\n\t\t\tenabled: skill.enabled',
      'name,\n\t\t\tpath: skill.path,\n\t\t\tenabled: skill.enabled',
    ],
    [
      'if (skill.interface?.displayName) parsedSkill.displayName = skill.interface.displayName;',
      'if (skill.interface?.displayName) parsedSkill.displayName = skill.pluginId || name.includes(":") ? \`${skill.interface.displayName} (${name})\` : skill.interface.displayName;',
    ],
    [
      'const makeCodexSkillsProbe = fn("makeCodexSkillsProbe")(function* () {',
      'const makeCodexSkillsProbe = fn("makeCodexSkillsProbe")(function* (onSkillsChanged) {',
    ],
    [
      'cwd: process.cwd()\n\t\t}).pipe(map(({ client }) => client)),\n\t\tidleTimeToLive: CODEX_SKILLS_HELPER_IDLE_TTL',
      'cwd: process.cwd()\n\t\t}).pipe(flatMap(({ client }) => onSkillsChanged ? client.handleServerNotification("skills/changed", onSkillsChanged).pipe(as(client)) : succeed(client))),\n\t\tidleTimeToLive: CODEX_SKILLS_HELPER_IDLE_TTL',
    ],
  ]);

  patchFile(join(dist, 'server-hANTJVk5.mjs'), [
    ['function codexSkillMentionText(text) {', `${workspaceRefresh}\nconst T3_WIN7_CODEX_SKILL_TOKEN = ${skillToken};\n${t3Win7CodexSkillsForCwd}\n${t3Win7CodexSkillInputs}\nfunction codexSkillMentionText(text) {`],
    ['return text.replace(SKILL_MENTION_PATTERN$1, "$1$$$2");', 'return text.replace(T3_WIN7_CODEX_SKILL_TOKEN, "$1$$$2");'],
    [
      'const toCodexInput = fn("CodexAdapterV2.toCodexInput")(function* (turnInput) {\n\t\t\t\tconst inputItems = [];',
      `const toCodexInput = fn("CodexAdapterV2.toCodexInput")(function* (turnInput, cwd = turnInput.runtimePolicy?.cwd ?? input.runtimePolicy.cwd ?? process.cwd()) {
				const inputItems = [];
				let message = codexSkillMentionText(turnInput.message.text);
				if (!message.matchAll(T3_WIN7_CODEX_SKILL_TOKEN).next().done) {
					const skills = yield* ensureInitialized.pipe(andThen(client.request("skills/list", {
						cwds: [cwd], forceReload: true
					})), timeout("5 seconds"), map((response) => t3Win7CodexSkillsForCwd(response, cwd)), orElseSucceed(() => []));
					const resolved = t3Win7CodexSkillInputs(message, skills);
					message = resolved.text;
					inputItems.push(...resolved.inputs);
				}`,
    ],
    ['text: codexSkillMentionText(turnInput.message.text),', 'text: message,'],
    ['const codexInput = yield* toCodexInput(turnInput);', 'const codexInput = yield* toCodexInput(turnInput, activeTurn.input?.runtimePolicy?.cwd ?? input.runtimePolicy.cwd ?? process.cwd());'],
    [
      'yield* client.handleServerNotification("item/agentMessage/delta", (payload) => gen(function* () {',
      'yield* client.handleServerNotification("skills/changed", () => t3Win7InvalidateCodexSkills(adapterOptions.instanceId));\n\t\t\tyield* client.handleServerNotification("item/agentMessage/delta", (payload) => gen(function* () {',
    ],
    [
      'const probeSkills = yield* makeCodexSkillsProbe().pipe(provideService(ChildProcessSpawner, spawner));\n\t\tconst snapshotForCwd = (cwd) => !effectiveConfig.enabled ? snapshot.getSnapshot : all([snapshot.getSnapshot, probeSkills({',
      `const skillWorkspaces = yield* t3Win7TrackCodexSkillWorkspaces(instanceId);
		const probeSkills = yield* makeCodexSkillsProbe(() => t3Win7InvalidateCodexSkills(instanceId)).pipe(provideService(ChildProcessSpawner, spawner));
		const snapshotForCwd = (cwd) => !effectiveConfig.enabled ? snapshot.getSnapshot : suspend(() => {
			t3Win7WatchDraftSkillWorkspace(skillWorkspaces, cwd);
			return all([snapshot.getSnapshot, probeSkills({`,
    ],
    [
      'detail: \`Failed to probe Codex skills for \'${cwd}\'\`,\n\t\t\tcause\n\t\t})));\n\t\tconst accountKey',
      'detail: \`Failed to probe Codex skills for \'${cwd}\'\`,\n\t\t\tcause\n\t\t})));\n\t\t});\n\t\tconst accountKey',
    ],
    [
      'snapshot,\n\t\t\tsnapshotForCwd,\n\t\t\tconsumeResetCredit,',
      'snapshot,\n\t\t\tsnapshotForCwd,\n\t\t\tworkspaceRescans: fromQueue(skillWorkspaces.queue),\n\t\t\tconsumeResetCredit,',
    ],
    [
      'const nativeGeneration = yield* makeCodexTextGeneration(config, void 0, models, resolveRuntime);',
      'const skillWorkspaces = yield* t3Win7TrackCodexSkillWorkspaces(instanceId);\n\tconst probeSkills = yield* makeCodexSkillsProbe(() => t3Win7InvalidateCodexSkills(instanceId)).pipe(provideService(ChildProcessSpawner, spawner));\n\tconst nativeGeneration = yield* makeCodexTextGeneration(config, void 0, models, resolveRuntime);',
    ],
    [
      'snapshotForCwd: (cwd) => enabled ? resolveRuntime.pipe(matchEffect({',
      'workspaceRescans: fromQueue(skillWorkspaces.queue),\n\t\tsnapshotForCwd: (cwd) => enabled ? suspend(() => {\n\t\t\tt3Win7WatchDraftSkillWorkspace(skillWorkspaces, cwd);\n\t\t\treturn resolveRuntime.pipe(matchEffect({',
    ],
    ['onSuccess: (effective) => probeCodexSkillsForCwd({', 'onSuccess: (effective) => probeSkills({'],
    [
      'detail: \`Failed to probe Codex skills for \'${cwd}\'\`,\n\t\t\tcause\n\t\t}))) : snapshot.getSnapshot',
      'detail: \`Failed to probe Codex skills for \'${cwd}\'\`,\n\t\t\tcause\n\t\t})));\n\t\t}) : snapshot.getSnapshot',
    ],
  ]);

  const assets = join(dist, 'client/assets');
  for (const name of ['ChatMarkdown-Br88Pn9v.js', 'ThreadDetailsItemsMenu-jow-WTb7.js']) {
    const path = join(assets, name);
    const source = readFileSync(path, 'utf8');
    if (source.split(originalSkillNameCharacters).length !== 3) {
      throw new Error(`Codex skill names do not match the expected editor grammar in ${name}`);
    }
    writeFileSync(path, source.replaceAll(originalSkillNameCharacters, skillNameCharacters));
  }
  patchFile(join(assets, 'providerSkills-DD3lEoGC.js'), [
    ['function _(e,t){return m(e,t)?.skills??e.skills}', 'function _(e,t){return m(e,t)?.skills??(t&&e.driver==="codex"?[]:e.skills)}'],
  ]);
}
