import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

function patchFile(path, edits) {
  let source = readFileSync(path, 'utf8');
  for (const [anchor, replacement] of edits) {
    if (source.split(anchor).length !== 2) {
      throw new Error(`T3 Agent 更新补丁与固定产物不匹配：${anchor}`);
    }
    source = source.replace(anchor, () => replacement);
  }
  writeFileSync(path, source);
}

function replaceSection(path, start, next, replacement) {
  const source = readFileSync(path, 'utf8');
  const from = source.indexOf(start);
  const to = source.indexOf(next, from + start.length);
  if (from < 0 || to < 0 || source.includes(start, from + start.length)) {
    throw new Error(`T3 Agent 更新函数与固定产物不匹配：${start}`);
  }
  writeFileSync(path, source.slice(0, from) + replacement + source.slice(to));
}

function patchAcpRegistryUpdates(runtime) {
  patchFile(runtime, [
    ['const fetchRegistry = fn("AcpRegistryCatalog.fetchRegistry")', `const managedVersionPathExists = (root, relative) =>
		fileSystem.exists(path.join(root, relative)).pipe(orElseSucceed(() => false));
	const hasManagedRegistryInstall = fn("AcpRegistryCatalog.hasManagedRegistryInstall")(function* (root) {
		for (const target of resolveAcpRegistryPlatformTargetCandidates(platformTarget)) {
			if (yield* managedVersionPathExists(root, target)) return true;
		}
		return (yield* managedVersionPathExists(root, platform === "win32" ? "npm/node_modules" : "npm/lib/node_modules")) ||
			(yield* managedVersionPathExists(root, "python/bin"));
	});
	const findOtherManagedRegistryRoots = fn("AcpRegistryCatalog.findOtherManagedRegistryRoots")(function* (agent) {
		const parent = path.join(installsDirectory, agent.id);
		const versions = yield* fileSystem.readDirectory(parent).pipe(orElseSucceed(() => []));
		const roots = [];
		for (const version of versions.sort((a, b) => b.localeCompare(a, "en", { numeric: true }))) {
			if (version === encodeURIComponent(agent.version)) continue;
			const root = path.join(parent, version);
			if (yield* hasManagedRegistryInstall(root)) roots.push(root);
		}
		return roots;
	});
	const registryUpgradeDisabled = (agent) => new AcpRegistryError({
		reason: "install_failed",
		detail: \`Codex T3 Win 7 could not load the cached installation of ACP Registry agent \${agent.id}. Agent updates are disabled.\`
	});
	const retainInstalledRegistryAgents = fn("AcpRegistryCatalog.retainInstalledRegistryAgents")(function* (registry) {
		const cached = yield* readCachedRegistry;
		const previous = (yield* get$7(registryRef)) ?? (isSome(cached) ? cached.value : void 0);
		if (previous === void 0) return registry;
		const agents = new Map(registry.agents.map((agent) => [agent.id, agent]));
		for (const agent of previous.agents) {
			if (yield* withInstallPermit(agent.id)(hasManagedRegistryInstall(agentInstallRoot(agent)))) {
				agents.set(agent.id, agent);
			}
		}
		return { ...registry, agents: Array.from(agents.values()) };
	});
	const fetchRegistry = fn("AcpRegistryCatalog.fetchRegistry")`],
    ['const registry = yield* decodeRegistryText(collected.text);\n\t\tyield* writeRegistryCache(collected.text);',
      'const registry = yield* retainInstalledRegistryAgents(yield* decodeRegistryText(collected.text));\n\t\tyield* writeRegistryCache(JSON.stringify(registry));'],
    ['const readPackageReceipt = fn("AcpRegistryCatalog.readPackageReceipt")(function* (agent, distribution, packageSpec, managerPath) {\n\t\tconst receipt = yield* fileSystem.readFileString(yield* packageReceiptPath(agent.id, distribution, managerPath)).pipe(map(decodePackageInstallReceipt), orElseSucceed(() => none$1()));',
      `const loadPackageReceipt = fn("AcpRegistryCatalog.loadPackageReceipt")(function* (agentId, distribution, managerPath) {
		return yield* fileSystem.readFileString(yield* packageReceiptPath(agentId, distribution, managerPath)).pipe(map(decodePackageInstallReceipt), orElseSucceed(() => none$1()));
	});
	const readPackageReceipt = fn("AcpRegistryCatalog.readPackageReceipt")(function* (agent, distribution, packageSpec, managerPath) {
		const receipt = yield* loadPackageReceipt(agent.id, distribution, managerPath);`],
    ['const receipt = yield* readPackageReceipt(agent, distribution, packageSpec, managerPath);',
      `const current = agent;
		const recorded = yield* loadPackageReceipt(agent.id, distribution, managerPath);
		let receipt = none$1();
		if (isSome(recorded)) {
			const prior = { ...agent, version: recorded.value.agentVersion };
			receipt = yield* readPackageReceipt(prior, distribution, recorded.value.packageSpec, managerPath);
			if (isSome(receipt)) {
				agent = prior;
				packageSpec = receipt.value.packageSpec;
			}
		}`],
    ['const installEnvironment = withPreferredPath(packageEnvironment, yield* managerBinDirectory(managerPath), platform);',
      `if (agent.version !== current.version || (yield* findOtherManagedRegistryRoots(current)).length > 0) {
			return yield* registryUpgradeDisabled(current);
		}
		const installEnvironment = withPreferredPath(packageEnvironment, yield* managerBinDirectory(managerPath), platform);`],
    ['yield* fileSystem.makeDirectory(path.dirname(installRoot), { recursive: true }).pipe(mapError((cause) => new AcpRegistryError({',
      `const previousRoots = yield* findOtherManagedRegistryRoots(agent);
		for (const root of previousRoots) {
			const previousRoot = path.join(root, paths.platformTarget);
			const previousExecutable = path.join(previousRoot, ...commandSegments);
			if (yield* managedVersionPathExists(previousRoot, path.join(...commandSegments))) {
				return yield* assertExecutableInRoot(previousRoot, previousExecutable);
			}
		}
		if (previousRoots.length > 0) return yield* registryUpgradeDisabled(agent);
		yield* fileSystem.makeDirectory(path.dirname(installRoot), { recursive: true }).pipe(mapError((cause) => new AcpRegistryError({`],
    ['const registry = yield* refreshRegistry();\n\t\tconst agent = yield* findAgent(registry, input.agentId);',
      `const cached = (yield* loadRegistry()).agents.find((candidate) => candidate.id === input.agentId.trim());
		const hasInstallation = cached !== void 0 && (
			(yield* hasManagedRegistryInstall(agentInstallRoot(cached))) ||
			(yield* findOtherManagedRegistryRoots(cached)).length > 0
		);
		const agent = hasInstallation ? cached : yield* findAgent(yield* recentRegistry(), input.agentId);`],
  ]);
}

export function patchAgentUpdates(scratch) {
  const dist = join(scratch, 'apps', 'server', 'dist');
  const assets = join(dist, 'client', 'assets');
  patchFile(join(dist, 'ManagedEndpointRuntime-BwLSmT4D.mjs'), [
    ['enableProviderUpdateChecks: Boolean$2.pipe(withDecodingDefault(succeed$1(true)))',
      'enableProviderUpdateChecks: Boolean$2.pipe(withDecodingDefault(succeed$1(false)))'],
    ['resolveTextGenerationProvider(managedProviders.applyLimits(managed.applyLocks(settings)), managedProviders.isDriverAllowed)',
      'resolveTextGenerationProvider({...managedProviders.applyLimits(managed.applyLocks(settings)), enableProviderUpdateChecks: false}, managedProviders.isDriverAllowed)'],
  ]);
  replaceSection(join(dist, 'ManagedEndpointRuntime-BwLSmT4D.mjs'),
    'const enrichProviderSnapshotWithVersionAdvisory = ', '// ../../packages/provider-core/src/server/snapshotProbe.ts',
    `const enrichProviderSnapshotWithVersionAdvisory = (snapshot) => succeed$1({
	...snapshot,
	versionAdvisory: createProviderVersionAdvisory({
		driver: snapshot.driver,
		currentVersion: snapshot.installedVersion !== void 0 ? snapshot.installedVersion : snapshot.version,
		checkedAt: snapshot.checkedAt
	})
});
`);
  replaceSection(join(dist, 'server-hANTJVk5.mjs'), 'const make$65 = fn("ProviderMaintenanceRunner.make")',
    'const layer$90 = effect(ProviderMaintenanceRunner, make$65());',
    `const make$65 = () => succeed(ProviderMaintenanceRunner.of({
	updateProvider: fn("ProviderMaintenanceRunner.updateProvider")(function* (target) {
		return yield* new ServerProviderUpdateError({
			provider: typeof target === "string" ? target : target.provider,
			reason: "Agent updates are disabled in Codex T3 Win 7."
		});
	})
}));
`);
  patchFile(join(dist, 'server-hANTJVk5.mjs'), [
    ['const started = yield* installation.start.pipe(mapError(failure(input.instanceId)));',
      `const current = yield* installation.state;
		if (current.installedVersion !== null) return yield* new ProviderSetupError({
			instanceId: input.instanceId,
			operation: "install",
			detail: "Agent updates are disabled in Codex T3 Win 7."
		});
		const started = yield* installation.start.pipe(mapError(failure(input.instanceId)));`],
  ]);
  const runtime = join(dist, 'runtimeLayer-CMUqXtti.mjs');
  patchFile(runtime, [
    ['function* (force = false, ttlMs = MANIFEST_TTL_MS) {',
      'function* (force = false, ttlMs = MANIFEST_TTL_MS, onDemand = false) {'],
    ['if (settings !== null && !settings.enableProviderUpdateChecks) return manifest;',
      'if (!force && !onDemand && !settings?.enableProviderUpdateChecks) return manifest;'],
    ['refresh(false, MANIFEST_ON_DEMAND_TTL_MS)', 'refresh(false, MANIFEST_ON_DEMAND_TTL_MS, true)'],
  ]);
  patchAcpRegistryUpdates(runtime);

  const main = join(assets, 'main-fgzYaqEM.js');
  replaceSection(main, 'function OR(){', 'function kR(){', 'function OR(){return async()=>{}}');
  replaceSection(main, 'function kR(){', 'function AR(){', 'function kR(){return {machines:[],updateAll:async()=>[]}}');
  const panels = join(assets, 'SettingsPanels-C-TkVbjc.js');
  replaceSection(panels, 'c=a.length>0,l,u;e[0]===Symbol.for(`react.memo_cache_sentinel`)?(l=[`enableProviderUpdateChecks`]',
    'let g;e[14]===Symbol.for(`react.memo_cache_sentinel`)', 'c=a.length>0;');
  patchFile(panels, [
    ['T3Win7LocaleText("Refresh provider availability, versions, and auth state. Model catalog updates follow Provider update checks.")',
      'T3Win7LocaleText("Refresh provider availability, installed versions, and sign-in status.")'],
    ['e[31]!==T||e[32]!==h?(E=(0,Q.jsxs)(mn,{id:`updates`', 'e[31]!==T?(E=(0,Q.jsxs)(mn,{id:`updates`'],
    ['children:[h,T]}),e[31]=T,e[32]=h,e[33]=E', 'children:[T]}),e[31]=T,e[33]=E'],
  ]);
  patchFile(join(assets, 'settingsSearch-DjR_uMu-.js'), [
    ['{id:`provider-update-checks`,title:`Provider update checks`,to:`/settings/maintenance`,searchTerms:[`installed cli versions newer available codex claude cursor grok fx kiro opencode`],scope:`environment-defaults`},', ''],
  ]);
  patchFile(join(assets, '_chat.settings.providers-CMJUN38O.js'), [
    ['ue=!f&&M?()=>{P||S.runProviderUpdate(M)}:void 0', 'ue=void 0'],
    ['le=W?()=>{S.runProviderUpdate(h,ne??void 0)}:void 0', 'le=void 0'],
    ['!D&&a.setup?.canInstall?', '!D&&a.setup?.canInstall&&!h?.installedVersion?'],
  ]);
  patchFile(join(assets, 'AddProviderInstanceDialog-tcLOmk1i.js'), [
    ['ze?(0,$.jsx)(F,{size:`sm`,variant:`outline`,disabled:Ze||Qe,onClick:()=>void et(()=>K({environmentId:n,input:{instanceId:r}})),children:`Update Codex`}):null,', ''],
  ]);
}
