import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

function replaceOnce(source, before, after) {
  if (source.split(before).length !== 2) {
    throw new Error(`T3 遥测入口与锁定版本不符：${before.split('\n')[0]}`);
  }
  return source.replace(before, () => after);
}

function replaceSection(source, start, end, expected, replacement) {
  const offset = source.indexOf(start);
  const finish = source.indexOf(end, offset + start.length);
  if (offset < 0 || finish < 0 || !source.slice(offset, finish).includes(expected)) {
    throw new Error(`T3 遥测入口与锁定版本不符：${start}`);
  }
  return replaceOnce(source, source.slice(offset, finish), replacement);
}

export function patchT3DesktopTelemetry(source) {
  return replaceSection(source,
    '\tconst enabled = isRelayTracingEnabled(yield* Environment) && ',
    '\tyield* ipc.handleSync(makeSyncIpcMethod({\n\t\tchannel: GET_RELAY_TELEMETRY_ENABLED_CHANNEL,',
    'document.limits?.telemetry !== false',
    '\tconst enabled = false;\n');
}

export function patchT3Telemetry(scratch) {
  const dist = join(scratch, 'apps', 'server', 'dist');
  const patchFile = (relative, patch) => {
    const file = join(dist, relative);
    writeFileSync(file, patch(readFileSync(file, 'utf8')));
  };

  // Keep the Effect service and layer exports. No identity, buffers or HTTP client are initialized.
  const analyticsMarker = '// src/telemetry/AnalyticsService.ts\n';
  const nextAnalytics = '// src/telemetry/ProviderDimensions.ts';
  patchFile('runtimeLayer-CMUqXtti.mjs', (source) => replaceSection(source,
    analyticsMarker, nextAnalytics, '`${telemetryConfig.posthogHost}/batch/`',
    `${analyticsMarker}var AnalyticsService = class extends Service$1()("t3/telemetry/AnalyticsService") {};
const layer$50 = effect(AnalyticsService, succeed(AnalyticsService.of({
\trecord: () => void_,
\tflush: void_,
\trecordOwners: () => void_
})));
`));

  // The heartbeat reads provider login files before it calls the analytics service.
  patchFile('server-hANTJVk5.mjs', (source) => replaceSection(source,
    'const recordStartupHeartbeat = gen(function* () {',
    'const getAutoBootstrapThreadModelSelection = ',
    'yield* analytics.recordOwners(yield* getServerOwners, "server");',
    'const recordStartupHeartbeat = void_;\n'));

  // Disable both server and renderer exports of T3 Connect relay traces. The service still
  // resolves relay URLs and authentication independently of its trace configuration.
  patchFile('relayTracing-DzPH5i5n.mjs', (source) => replaceSection(source,
    'const buildTimeRelayClientTracing = {',
    'function makeRelayUrlConfig(',
    'env.T3CODE_RELAY_CLIENT_OTLP_TRACES_URL?.trim()',
    'function resolveRelayClientTracingConfig() {\n\treturn null;\n}\n'));

  patchFile('client/assets/publicConfig-ChZzxpAZ.js', (source) => {
    const withoutEndpoint = replaceSection(source,
      'relayTracing:{tracesUrl:g(`https://',
      '}}}function v(){',
      'aws.edge.axiom.co/v1/traces',
      'relayTracing:{tracesUrl:null,tracesDataset:null,tracesToken:null');
    return replaceSection(withoutEndpoint,
      'function v(){if(typeof window',
      'function y(){',
      'desktopBridge?.getRelayTelemetryEnabled()',
      'function v(){return null}');
  });

  // The renderer has inlined copies of its build-time environment. Clear the packaged trace
  // configuration there as well so other web code cannot reuse the built-in exporter settings.
  for (const [file, copies] of [['dist-BTHW0ska.js', 2], ['utils-CwRPUyFv.js', 1]]) {
    patchFile(`client/assets/${file}`, (source) => {
      const traceEnv = /VITE_RELAY_OTLP_TRACES_(URL|DATASET|TOKEN):`[^`]+`/g;
      const expected = ['DATASET', 'TOKEN', 'URL'].flatMap((name) => Array(copies).fill(name));
      const actual = Array.from(source.matchAll(traceEnv), ([, name]) => name).sort();
      if (actual.join(',') !== expected.join(',')) {
        throw new Error(`T3 预置遥测配置与锁定版本不符：${file}`);
      }
      const withoutTraceEnv = source.replace(traceEnv, 'VITE_RELAY_OTLP_TRACES_$1:``');
      if (file !== 'utils-CwRPUyFv.js') return withoutTraceEnv;
      // These two hashes are supplied to the remote environment for analytics only.
      return replaceOnce(withoutTraceEnv,
        ',r?.connect&&e.searchParams.set(`clientOwner`,r.connect),r?.device&&e.searchParams.set(`clientDevice`,r.device)',
        '');
    });
  }
}
