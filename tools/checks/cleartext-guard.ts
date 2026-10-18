// cleartext-guard (design 01 §5.2.4, §6.5): evaluates the app's configuration for APP_ENV=staging and
// APP_ENV=production with `expo config --type introspect` (the Android manifest and the iOS Info.plist as
// the plugins leave them) and fails on any cleartext permission: usesCleartextTraffic, a network security
// config, NSAllowsArbitraryLoads (and its media and web-content forms), NSAllowsLocalNetworking or an ATS
// exception domain. Only the development build may have its sslip.io exception (plugins/with-dev-cleartext.ts).
// Usage: node tools/checks/cleartext-guard.ts
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { repoRoot } from './lib/repo.ts';

const SWITCHES = new Set([
  'usesCleartextTraffic',
  'android:usesCleartextTraffic',
  'NSAllowsArbitraryLoads',
  'NSAllowsArbitraryLoadsForMedia',
  'NSAllowsArbitraryLoadsInWebContent',
  'NSAllowsLocalNetworking',
  'cleartextTrafficPermitted',
]);
// Present at all, whatever the value, is an exception.
const PRESENCE = new Set(['android:networkSecurityConfig', 'NSExceptionDomains']);

// A switch is safe only when explicitly off: anything else, a resource reference such as @bool/x
// included, may allow HTTP (fail closed; review round 1).
function explicitlyOff(value: unknown): boolean {
  return value === false || value === 'false';
}

/** Every cleartext permission in an introspected configuration, by its path. */
export function cleartextProblems(env: string, config: unknown): string[] {
  const problems: string[] = [];
  const visit = (value: unknown, path: string[]): void => {
    if (Array.isArray(value)) {
      value.forEach((item, index) => {
        visit(item, [...path, String(index)]);
      });
      return;
    }
    if (typeof value !== 'object' || value === null) return;
    for (const [key, child] of Object.entries(value)) {
      const at = [...path, key];
      if (PRESENCE.has(key) || (SWITCHES.has(key) && !explicitlyOff(child))) {
        problems.push(
          `${env}: ${at.join('.')} allows cleartext HTTP (01 §5.2.4: only the development build may)`,
        );
        continue;
      }
      visit(child, at);
    }
  };
  visit(config, []);
  return problems;
}

/** The app's configuration for one profile, as the plugins leave it. */
export function introspect(env: string): unknown {
  // Expo's CLI run by this Node, with no shell in between (the workspace hoists it to the root).
  const cli = join(repoRoot, 'node_modules/expo/bin/cli');
  const out = execFileSync(process.execPath, [cli, 'config', '--type', 'introspect', '--json'], {
    cwd: join(repoRoot, 'apps/mobile'),
    encoding: 'utf8',
    env: { ...process.env, APP_ENV: env, EXPO_NO_TELEMETRY: '1' },
    maxBuffer: 64 << 20,
  });
  return JSON.parse(out) as unknown;
}

/**
 * The switches staging and production must set themselves: Android 8 (API 26 and 27, which minSdk 26
 * supports) allows HTTP when the manifest says nothing (review round 1).
 */
export function missingSwitches(env: string, config: unknown): string[] {
  const internal = (config as { _internal?: { modResults?: { android?: unknown } } } | null)
    ?._internal;
  const android = internal?.modResults?.android as
    { manifest?: { manifest?: { application?: { $?: Record<string, string> }[] } } } | undefined;
  const applications = android?.manifest?.manifest?.application ?? [];
  const off =
    applications.length > 0 &&
    applications.every((app) => app.$?.['android:usesCleartextTraffic'] === 'false');
  return off
    ? []
    : [
        `${env}: the Android manifest does not set android:usesCleartextTraffic="false" (Android 8, API 26 and 27, allows HTTP by default)`,
      ];
}

/** The guard on the repository: staging and production carry no cleartext permission. */
export function checkRepo(): string[] {
  return ['staging', 'production'].flatMap((env) => {
    const config = introspect(env);
    return [...cleartextProblems(env, config), ...missingSwitches(env, config)];
  });
}

/* v8 ignore next -- @preserve */
function main(): void {
  const problems = checkRepo();
  if (problems.length > 0) {
    console.error('cleartext-guard: refused (design 01 §5.2.4)');
    for (const problem of problems) console.error(`  - ${problem}`);
    process.exitCode = 1;
    return;
  }
  console.log('cleartext-guard: OK (staging and production allow no cleartext HTTP)');
}

/* v8 ignore next -- @preserve */
if (import.meta.main) main();
