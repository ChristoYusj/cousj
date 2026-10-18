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

function truthy(value: unknown): boolean {
  return value === true || value === 'true';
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
      if (PRESENCE.has(key) || (SWITCHES.has(key) && truthy(child))) {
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

/** The guard on the repository: staging and production carry no cleartext permission. */
export function checkRepo(): string[] {
  return ['staging', 'production'].flatMap((env) => cleartextProblems(env, introspect(env)));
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
