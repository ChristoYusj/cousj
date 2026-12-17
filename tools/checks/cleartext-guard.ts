// cleartext-guard (design 01 §5.2.4, §6.5): evaluates the app's configuration for APP_ENV=staging and
// APP_ENV=production with `expo config --type introspect` (the Android manifest and the iOS Info.plist as
// the plugins leave them) and fails on any cleartext permission: usesCleartextTraffic, a network security
// config, NSAllowsArbitraryLoads (and its media and web-content forms), NSAllowsLocalNetworking or an ATS
// exception domain; it also requires Android's cleartext switch explicitly off, and the Android permissions to be
// those of 08 §16.2 only (review round 1). Only the development build may have its sslip.io exception
// (plugins/with-dev-cleartext.ts).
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

interface Element {
  $?: Record<string, string>;
}
interface Manifest {
  application?: Element[];
  'uses-permission'?: Element[];
  'uses-permission-sdk-23'?: Element[];
}

/** The Android manifest as the plugins leave it, from an introspected configuration. */
function androidManifest(config: unknown): Manifest | undefined {
  const internal = (config as { _internal?: { modResults?: { android?: unknown } } } | null)
    ?._internal;
  return (internal?.modResults?.android as { manifest?: { manifest?: Manifest } } | undefined)
    ?.manifest?.manifest;
}

// 08 §16.2's permission list, as far as the steps so far need it. Foreground location, fine and coarse, joined with B14b: MapLibre's own manifest asks for
// both, and the app asks the member the first time a map opens (Q8b, the student's answer of Wed 9 Dec 2026).
// Background location never joins (08 L-2). The network state joined with B14b too (the student's answer of
// Tue 15 Dec 2026, option A): MapLibre's connectivity check reads it; its Wi-Fi state does not join and
// app.config.ts removes it. B25 adds push (08 §16.2, amended Wed 9 Dec 2026 with the student's yes): the
// notification prompt, and the three that Firebase Cloud Messaging's library declares to receive pushes
// (the network state among them, already on the list). The foreground service and its location type joined
// with B38a (the student's answer of Thu 17 Dec 2026): live car sharing shows a visible notification while the
// driver shares. They are exactly these two; background location stays out.
export const ALLOWED_PERMISSIONS = new Set([
  'android.permission.INTERNET',
  'android.permission.ACCESS_FINE_LOCATION',
  'android.permission.ACCESS_COARSE_LOCATION',
  'android.permission.ACCESS_NETWORK_STATE',
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.FOREGROUND_SERVICE_LOCATION',
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.WAKE_LOCK',
  'com.google.android.c2dm.permission.RECEIVE',
]);

/**
 * The launcher badge permissions of ShortcutBadger 1.1.22, which expo-notifications links (its AAR's manifest,
 * read from Maven Central, B25). 08 §16.2 allows none of them: app.config.ts removes each one, and the tests
 * check that the real staging and production manifests do.
 */
export const BADGE_PERMISSIONS: readonly string[] = [
  'com.android.launcher.permission.READ_SETTINGS',
  'com.android.launcher.permission.WRITE_SETTINGS',
  'com.android.launcher.permission.INSTALL_SHORTCUT',
  'com.android.launcher.permission.UNINSTALL_SHORTCUT',
  'com.sec.android.provider.badge.permission.READ',
  'com.sec.android.provider.badge.permission.WRITE',
  'com.htc.launcher.permission.READ_SETTINGS',
  'com.htc.launcher.permission.UPDATE_SHORTCUT',
  'com.sonyericsson.home.permission.BROADCAST_BADGE',
  'com.sonymobile.home.permission.PROVIDER_INSERT_BADGE',
  'com.anddoes.launcher.permission.UPDATE_COUNT',
  'com.majeur.launcher.permission.UPDATE_BADGE',
  'com.huawei.android.launcher.permission.CHANGE_BADGE',
  'com.huawei.android.launcher.permission.READ_SETTINGS',
  'com.huawei.android.launcher.permission.WRITE_SETTINGS',
  'android.permission.READ_APP_BADGE',
  'com.oppo.launcher.permission.READ_SETTINGS',
  'com.oppo.launcher.permission.WRITE_SETTINGS',
  'me.everything.badger.permission.BADGE_COUNT_READ',
  'me.everything.badger.permission.BADGE_COUNT_WRITE',
];

/**
 * Every permission the Android manifest asks for that 08 §16.2 does not list. Expo's template adds a few
 * (SYSTEM_ALERT_WINDOW, VIBRATE, storage); app.config.ts removes them with blockedPermissions.
 */
export function permissionProblems(env: string, config: unknown): string[] {
  const manifest = androidManifest(config);
  // uses-permission-sdk-23 grants as well on every Android minSdk 26 supports (review round 2).
  return [...(manifest?.['uses-permission'] ?? []), ...(manifest?.['uses-permission-sdk-23'] ?? [])]
    .filter((element) => element.$?.['tools:node'] !== 'remove')
    .map((element) => element.$?.['android:name'] ?? '')
    .filter((name) => !ALLOWED_PERMISSIONS.has(name))
    .map((name) => `${env}: the Android manifest asks for ${name}, which 08 §16.2 does not list`);
}

/**
 * The switches staging and production must set themselves: Android 8 (API 26 and 27, which minSdk 26
 * supports) allows HTTP when the manifest says nothing (review round 1).
 */
export function missingSwitches(env: string, config: unknown): string[] {
  const applications = androidManifest(config)?.application ?? [];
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
    return [
      ...cleartextProblems(env, config),
      ...missingSwitches(env, config),
      ...permissionProblems(env, config),
    ];
  });
}

/* v8 ignore next -- @preserve */
function main(): void {
  const problems = checkRepo();
  if (problems.length > 0) {
    console.error('cleartext-guard: refused (design 01 §5.2.4, 08 §16.2)');
    for (const problem of problems) console.error(`  - ${problem}`);
    process.exitCode = 1;
    return;
  }
  console.log(
    'cleartext-guard: OK (staging and production: no cleartext HTTP, 08 §16.2 permissions only)',
  );
}

/* v8 ignore next -- @preserve */
if (import.meta.main) main();
