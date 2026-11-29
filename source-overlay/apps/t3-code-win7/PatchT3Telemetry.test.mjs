import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';
import { patchT3DesktopTelemetry, patchT3Telemetry } from './PatchT3Telemetry.mjs';

const [asarModule, serverArchive, desktopArchive] = process.argv.slice(2);
if (!asarModule || !serverArchive || !desktopArchive) {
  throw new Error('Usage: node PatchT3Telemetry.test.mjs <asarModule> <server.asar> <app.asar>');
}
const asar = await import(pathToFileURL(asarModule).href);
mkdirSync(join(import.meta.dirname, '../../build'), { recursive: true });
const scratch = mkdtempSync(join(import.meta.dirname, '../../build/t3-win7-telemetry-'));
const dist = 'apps/server/dist';
const runtime = `${dist}/runtimeLayer-CMUqXtti.mjs`;
const server = `${dist}/server-hANTJVk5.mjs`;
const relay = `${dist}/relayTracing-DzPH5i5n.mjs`;
const publicConfig = `${dist}/client/assets/publicConfig-ChZzxpAZ.js`;
const utils = `${dist}/client/assets/utils-CwRPUyFv.js`;
const clientDist = `${dist}/client/assets/dist-BTHW0ska.js`;
const desktop = 'apps/desktop/dist-electron/main.cjs';
const files = [runtime, server, relay, publicConfig, utils, clientDist];

const section = (source, first, next) => {
  const start = source.indexOf(first);
  const end = source.indexOf(next, start + first.length);
  assert.ok(start >= 0 && end > start, `${first} → ${next}`);
  return source.slice(start, end);
};

try {
  for (const file of files) {
    const target = join(scratch, file);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, asar.extractFile(serverArchive, join(...file.split('/'))));
  }
  const originalRuntime = readFileSync(join(scratch, runtime), 'utf8');
  assert.match(originalRuntime, /ingest\.t3\.codes/);
  patchT3Telemetry(scratch);

  const desktopFile = join(scratch, desktop);
  const desktopSource = patchT3DesktopTelemetry(asar.extractFile(desktopArchive, join(...desktop.split('/'))).toString('utf8'));
  mkdirSync(dirname(desktopFile), { recursive: true });
  writeFileSync(desktopFile, desktopSource);

  for (const file of [...files, desktop]) {
    const check = spawnSync(process.execPath, ['--check', join(scratch, file)], { encoding: 'utf8' });
    assert.equal(check.status, 0, check.stderr);
    assert.doesNotMatch(readFileSync(join(scratch, file), 'utf8'), /ingest\.t3\.codes|aws\.edge\.axiom\.co/);
  }

  // Evaluate the exact compiled replacement and exercise all three Effect service methods.
  // No client, environment, identity or scheduler is provided to this runtime block.
  const noEffect = Symbol('void Effect');
  const analyticsBlock = section(readFileSync(join(scratch, runtime), 'utf8'),
    '// src/telemetry/AnalyticsService.ts', '// src/telemetry/ProviderDimensions.ts');
  const analytics = runInNewContext(`${analyticsBlock}\nlayer$50`, {
    Service$1: () => () => class { static of(value) { return value; } },
    effect: (_, service) => service,
    succeed: (value) => value,
    void_: noEffect,
    process: { env: { T3CODE_TELEMETRY_ENABLED: 'true', T3CODE_POSTHOG_HOST: 'http://127.0.0.1:1' } },
  });
  assert.equal(analytics.record('boot', { marker: 'private' }), noEffect);
  assert.equal(analytics.flush, noEffect);
  assert.equal(analytics.recordOwners([{ ownerId: 'private' }], 'server'), noEffect);
  assert.match(readFileSync(join(scratch, server), 'utf8'), /const recordStartupHeartbeat = void_;/);

  const relayBlock = section(readFileSync(join(scratch, relay), 'utf8'),
    'function resolveRelayClientTracingConfig(', 'function makeRelayUrlConfig(');
  const relayTracing = runInNewContext(`${relayBlock}\nresolveRelayClientTracingConfig`);
  assert.equal(relayTracing({ T3CODE_RELAY_CLIENT_OTLP_TRACES_URL: 'https://example.test/' }, {
    tracesUrl: 'https://example.test/', tracesDataset: 'trace', tracesToken: 'test',
  }), null);

  const rendererBlock = section(readFileSync(join(scratch, publicConfig), 'utf8'),
    'function v(){', 'function y(){');
  const rendererTracing = runInNewContext(`${rendererBlock}\nv`, {
    window: { desktopBridge: { getRelayTelemetryEnabled: () => true } },
  });
  assert.equal(rendererTracing(), null);
  assert.doesNotMatch(readFileSync(join(scratch, utils), 'utf8'), /searchParams\.set\(`client(?:Owner|Device)`,/);
  const ipc = section(desktopSource, 'const installRelayTelemetryEnabled = ', 'const getSystemLocale = ');
  assert.match(ipc, /const enabled = false;/);
  assert.match(ipc, /handler: \(\) => succeed\$3\(enabled\)/);
  console.log('T3 analytics and relay exporters disabled in the locked Win7 bundles.');
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
