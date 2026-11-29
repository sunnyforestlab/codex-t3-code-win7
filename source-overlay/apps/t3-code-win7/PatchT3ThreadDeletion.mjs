import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

function replaceOnce(source, anchor, replacement) {
  const start = source.indexOf(anchor);
  if (start === -1 || source.indexOf(anchor, start + anchor.length) !== -1) {
    throw new Error(`T3 0.1.10 会话删除补丁锚点不匹配：${anchor.split('\n')[0]}`);
  }
  return source.slice(0, start) + replacement + source.slice(start + anchor.length);
}

const effectType = 'thread-content.purge';

// Backport the lifecycle changes from pingdotgg/t3code#42119 to the fixed 0.1.10 bundle.
export function patchT3ThreadDeletion(scratch) {
  const dist = join(scratch, 'apps', 'server', 'dist');
  const managedPath = join(dist, 'ManagedEndpointRuntime-BwLSmT4D.mjs');
  const runtimePath = join(dist, 'runtimeLayer-CMUqXtti.mjs');
  const serverPath = join(dist, 'server-hANTJVk5.mjs');

  let managed = readFileSync(managedPath, 'utf8');
  const outboxTitleSchema = '\tStruct({\n\t\ttype: Literal("thread-title.generate"),';
  managed = replaceOnce(managed, outboxTitleSchema,
    `\tStruct({ type: Literal("${effectType}") }),\n${outboxTitleSchema}`);
  const replaySafeTitle = '\t"attachment.cleanup",\n\t"thread-title.generate",';
  managed = replaceOnce(managed, replaySafeTitle,
    `\t"attachment.cleanup",\n\t"${effectType}",\n\t"thread-title.generate",`);

  const attachmentCleanup = '\t\t\tattachmentIds\n\t\t}\n\t});\n\treturn {\n\t\tevents,\n\t\teffects\n\t};\n});\n// src/provider/ProjectSettingsOverrideSweep.ts';
  const purgeRequest = [
    '\teffects.push({',
    '\t\tid: `effect:${command.commandId}:' + effectType + '`,',
    '\t\tcommandId: command.commandId,',
    '\t\tthreadId: command.threadId,',
    `\t\trequest: { type: "${effectType}" }`,
    '\t});',
  ].join('\n');
  managed = replaceOnce(managed, attachmentCleanup,
    attachmentCleanup.replace('\n\treturn {', `\n${purgeRequest}\n\treturn {`));
  const projectDelete = '\t\t\tacceptedAt: now$3,\n\t\t\tevents: plan.events,\n\t\t\teffects: plan.effects\n\t\t});';
  managed = replaceOnce(managed, projectDelete, projectDelete.replace('\n\t\t});', [
    ',',
    '\t\t\tcancelUnsettledEffects: {',
    '\t\t\t\teffectTypes: ["provider-runtime.continue", "thread-title.generate"],',
    '\t\t\t\treason: "Thread deleted."',
    '\t\t\t}',
    '\t\t});',
  ].join('\n')));

  let runtime = readFileSync(runtimePath, 'utf8');
  const maintenanceImport = 'Lo as layer$92,';
  runtime = replaceOnce(runtime, maintenanceImport, `Io as ProjectionMaintenanceV2, ${maintenanceImport}`);
  const threadDeletePlan = '\t\t\t\t\teffects: plans.flatMap((plan) => plan.effects)\n\t\t\t\t};\n\t\t\t}\n\t\t\tcase "thread.archive":';
  runtime = replaceOnce(runtime, threadDeletePlan, threadDeletePlan.replace('\n\t\t\t\t};', [
    ',',
    '\t\t\t\t\tcancelUnsettledEffects: {',
    '\t\t\t\t\t\teffectTypes: ["provider-runtime.continue", "thread-title.generate"],',
    '\t\t\t\t\t\treason: "Thread deleted."',
    '\t\t\t\t\t}',
    '\t\t\t\t};',
  ].join('\n')));
  const executorDependencies = '\tconst threads = yield* ThreadManagementService;\n\tconst projectionStore = yield* ProjectionStoreV2;\n\tconst settings = yield* ServerSettingsService;\n\tconst startRun =';
  runtime = replaceOnce(runtime, executorDependencies, executorDependencies.replace('\tconst settings',
    '\tconst projectionMaintenance = yield* ProjectionMaintenanceV2;\n\tconst settings'));
  const titleExecution = '\t\t\tcase "thread-title.generate": return threadTitleRegeneration.execute({';
  const purgeExecution = [
    `\t\t\tcase "${effectType}": return projectionMaintenance.purgeDeletedThread(effect.threadId).pipe(mapError((cause) => new OrchestrationEffectExecutionError({`,
    '\t\t\t\teffectId: effect.id,',
    '\t\t\t\teffectType: effect.request.type,',
    '\t\t\t\tcause',
    '\t\t\t})));',
  ].join('\n');
  runtime = replaceOnce(runtime, titleExecution, `${purgeExecution}\n${titleExecution}`);
  const effectExecutorLayer = 'layerThreadTitleRegenerationProvided, layerThreadManagementProvided, layer$89)));';
  runtime = replaceOnce(runtime, effectExecutorLayer,
    'layerThreadTitleRegenerationProvided, layerThreadManagementProvided, layer$89, layerProjectionMaintenanceProvided)));');

  let server = replaceOnce(readFileSync(serverPath, 'utf8'),
    'if (result.deletedEventCount > 0 || result.deletedReceiptCount > 0) yield* logInfo("Compacted orchestration history", result);',
    'if (result.deletedEventCount > 0 || result.deletedReceiptCount > 0 || result.purgedRowCount > 0) yield* logInfo("Compacted orchestration history", result);');
  const maintenancePass = [
    '\tconst compact = gen(function* () {',
    '\t\tlet sliceStarted = yield* monotonicTimeNanos;',
    '\t\tconst betweenPages = gen(function* () {',
    '\t\t\tconst elapsed = (yield* monotonicTimeNanos) - sliceStarted;',
    '\t\t\tif (elapsed < 25000000n) return;',
    '\t\t\tyield* sleep(Number(elapsed) / 1e6 * 9);',
    '\t\t\tsliceStarted = yield* monotonicTimeNanos;',
    '\t\t});',
  ].join('\n');
  server = replaceOnce(server, maintenancePass, maintenancePass
    .replace('const compact = gen(function* () {', 'const makeBetweenPages = gen(function* () {')
    .replace('const betweenPages = gen', 'return gen') + [
      '',
      '\t});',
      '\tconst sweepDeletedHistory = gen(function* () {',
      '\t\tconst purgedRowCount = yield* maintenance.purgeDeletedThreads(yield* makeBetweenPages);',
      '\t\tif (purgedRowCount > 0) yield* logInfo("Purged deleted conversation history", { purgedRowCount });',
      '\t}).pipe(catch_((cause) => logWarning("Deleted conversation history purge failed", { cause })));',
      '\tconst compact = gen(function* () {',
      '\t\tconst betweenPages = yield* makeBetweenPages;',
    ].join('\n'));
  const compactionSchedule = '\tyield* forkParked(sleep(firstCompactionDelay).pipe(andThen(compact.pipe(andThen(publishStatus), repeat(spaced(COMPACTION_INTERVAL))))));';
  server = replaceOnce(server, compactionSchedule, [
    '\t// Effects recovering after startup can temporarily keep deleted history in use.',
    '\t// Retry without waiting for the next full compaction.',
    '\tyield* forkParked(sleep("5 seconds").pipe(andThen(sweepDeletedHistory.pipe(repeat(spaced("1 minute"))))));',
    compactionSchedule,
  ].join('\n'));

  writeFileSync(managedPath, managed);
  writeFileSync(runtimePath, runtime);
  writeFileSync(serverPath, server);
}
