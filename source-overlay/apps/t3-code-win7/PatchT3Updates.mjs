import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const disabledMessage = '此 Windows 7 版本已停用 T3 Code 更新。';

function replaceOnce(source, before, after) {
  if (source.split(before).length !== 2) {
    throw new Error(`T3 更新入口与已锁定的版本不符：${before.slice(0, 140)}`);
  }
  return source.replace(before, () => after);
}

function patchFile(scratch, relative, patch) {
  const path = join(scratch, relative);
  writeFileSync(path, patch(readFileSync(path, 'utf8')));
}

export function patchT3DesktopUpdates(source) {
  const reason = JSON.stringify(disabledMessage);
  let patched = replaceOnce(source, '\tconst resolveDisabledReason = gen(function* () {\n\t\tconst hasFeedConfig = yield* hasUpdateFeedConfig;',
    `\tconst resolveDisabledReason = gen(function* () {\n\t\tif (environment.platform === "win32") return some(${reason});\n\t\tconst hasFeedConfig = yield* hasUpdateFeedConfig;`);
  const configureStart = '\t\tconfigure: gen(function* () {\n\t\t\tconst context = yield* context$1();\n\t\t\tconst runEffect = (effect) => {\n\t\t\t\trunPromiseWith(context)(effect);\n\t\t\t};\n\t\t\tconst appUpdateYmlConfig = yield* readAppUpdateYml;';
  patched = replaceOnce(patched, configureStart, configureStart.replace(
    '\t\t\tconst appUpdateYmlConfig',
    '\t\t\tif (environment.platform === "win32") {\n\t\t\t\tconst settings = yield* desktopSettings.get;\n\t\t\t\tyield* set$2(desktopState.canInstallUpdates, false);\n\t\t\t\tyield* setState(yield* baseUpdateState(settings.updateChannel, yield* resolveDisabledReason));\n\t\t\t\treturn;\n\t\t\t}\n\t\t\tconst appUpdateYmlConfig',
  ));
  patched = replaceOnce(patched,
    '\t\tsetChannel: fn("desktop.updates.setChannel")(function* (nextChannel, options) {\n\t\t\tyield* annotateCurrentSpan({ channel: nextChannel });',
    '\t\tsetChannel: fn("desktop.updates.setChannel")(function* (nextChannel, options) {\n\t\t\tif (environment.platform === "win32") return yield* get$5(updateStateRef);\n\t\t\tyield* annotateCurrentSpan({ channel: nextChannel });');
  return replaceOnce(patched,
    '{ label: "Check for Updates...", click: checkForUpdatesClick },',
    '...environment.platform === "win32" ? [] : [{ label: "Check for Updates...", click: checkForUpdatesClick }],');
}

export function patchT3ServerUpdates(scratch) {
  const dist = 'apps/server/dist';
  const reason = JSON.stringify(disabledMessage);
  patchFile(scratch, `${dist}/binCli-BVyffdQS.mjs`, (source) => {
    const start = 'const updateCommand = make$1("update", {\n\t...updateFlags,\n\tversion: versionArgument\n})';
    const end = 'const findForegroundServer = fn("cli.update.find_foreground_server")';
    const original = source.slice(source.indexOf(start), source.indexOf(end));
    if (!original.startsWith(start) || !original.includes('yield* runUpdate(')) {
      throw new Error('T3 CLI 更新入口与已锁定的版本不符。');
    }
    const serviceStart = 'const serviceUpdateCommand = make$1("update", serviceReconcileFlags)';
    const serviceEnd = 'const serviceRestartCommand = ';
    const serviceUpdate = source.slice(source.indexOf(serviceStart), source.indexOf(serviceEnd));
    const patched = replaceOnce(source, original,
      `${start}.pipe(withDescription(${reason}), withHandler(() => log(${reason})));\n`);
    if (!serviceUpdate.startsWith(serviceStart) || !serviceUpdate.includes('yield* reconcileService(')) {
      throw new Error('T3 后台服务 CLI 更新入口与已锁定的版本不符。');
    }
    return replaceOnce(patched, serviceUpdate,
      `${serviceStart}.pipe(withDescription(${reason}), unlisted, withHandler(() => log(${reason})));\n`);
  });
  patchFile(scratch, `${dist}/ManagedEndpointRuntime-BwLSmT4D.mjs`, (source) => {
    let patched = replaceOnce(source,
      'function resolveServerSelfUpdateCapability(input) {\n\tif (input.desktopManaged) return "desktop-managed";\n\treturn input.launcherManaged ? "boot-service" : null;\n}',
      'function resolveServerSelfUpdateCapability(input) {\n\treturn null;\n}');
    const begin = 'const make$26 = fn("cloud.server_self_update.make")(function* () {';
    const finish = 'const layer$33 = effect(ServerSelfUpdate, make$26()).pipe(provide(layer$81));';
    const layer = patched.indexOf(finish);
    const start = patched.lastIndexOf(begin, layer);
    const original = patched.slice(start, layer);
    if (!original.startsWith(begin) || !original.includes('ensurePinnedRuntimeInstalled(') || !original.includes('desktopAppUpdate.commit(')) {
      throw new Error('T3 服务端更新入口与已锁定的版本不符。');
    }
    patched = replaceOnce(patched, original, `${begin}
\tconst disabled = () => new ServerSelfUpdateError({ reason: ${reason} });
\treturn ServerSelfUpdate.of({ update: disabled, commitDesktopUpdate: disabled });
});
`);
    patched = replaceOnce(patched, 'const serverInstallation = serverSelfUpdate === null ? yield* resolveServerInstallation : null;', 'const serverInstallation = null;');
    return replaceOnce(patched, '\t\t\tnpmReleaseLookup: true,\n', '');
  });
  patchFile(scratch, `${dist}/server-hANTJVk5.mjs`, (source) => replaceOnce(source,
    '[WS_METHODS.serverGetNpmRelease]: (input) => npmRelease.get(input),',
    '[WS_METHODS.serverGetNpmRelease]: () => succeed(null),'));
  patchFile(scratch, `${dist}/client/assets/SettingsPanels-C-TkVbjc.js`, (source) => replaceOnce(replaceOnce(source,
    'title:D,description:T,managed:w,control:M',
    'title:D,description:T3Win7LocaleText("Current version of the application.")'),
    'children:[N,P,L,B]', 'children:[N,L]'));
}
