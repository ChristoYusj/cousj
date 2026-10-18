// One configuration for the four build profiles, driven by APP_ENV (design 05 §18.2, 01 §7.3). Only the
// plugins of the packages installed so far: maps, location, notifications and the rest join with their
// steps; the U3 icon and the splash with B04c (S0-147). No over-the-air updates in any profile.
import { execFileSync } from 'node:child_process';
import type { ConfigContext, ExpoConfig } from 'expo/config';
import { z } from 'zod';

const ENV = z.enum(['development', 'e2e', 'staging', 'production']).parse(process.env.APP_ENV);

// lb.edu.usj.cousj is USJ's, built only in USJ's store accounts (01 §7.3).
const ID = {
  development: 'app.cousj.dev',
  e2e: 'app.cousj.dev',
  staging: 'app.cousj.staging',
  production: 'lb.edu.usj.cousj',
}[ENV];

/** The commit the build is made from, for the About stub (M66b). */
function commit(): string | null {
  const fromCi: unknown = process.env.GIT_COMMIT; // expo-modules-core types env values as `any`
  if (typeof fromCi === 'string' && fromCi !== '') return fromCi.slice(0, 7);
  try {
    return execFileSync('git', ['rev-parse', '--short=7', 'HEAD'], { encoding: 'utf8' }).trim();
  } catch {
    return null;
  }
}

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: {
    development: 'CoUSJ Dev',
    e2e: 'CoUSJ E2E',
    staging: 'CoUSJ Staging',
    production: 'CoUSJ',
  }[ENV],
  slug: 'cousj',
  scheme: {
    development: 'cousj-dev',
    e2e: 'cousj-dev',
    staging: 'cousj-staging',
    production: 'cousj',
  }[ENV],
  version: '1.0.0',
  orientation: 'default',
  userInterfaceStyle: 'light',
  ios: { bundleIdentifier: ID, supportsTablet: false },
  android: {
    package: ID,
    allowBackup: false,
    // No permission until a step needs one (location, notifications, camera come with their steps).
    permissions: [],
    // Foreground location only, ever (08 L-2); and none of the permissions Expo's template adds, which
    // 08 §16.2 does not list (review round 1; cleartext-guard checks the list).
    blockedPermissions: [
      'android.permission.ACCESS_BACKGROUND_LOCATION',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.VIBRATE',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
    ],
  },
  updates: { enabled: false },
  plugins: [
    'expo-router',
    [
      'expo-build-properties',
      { android: { minSdkVersion: 26 }, ios: { deploymentTarget: '16.4' } },
    ],
    // Cleartext: the development build's LAN exception; none in any other profile (01 §5.2.4).
    ['./plugins/with-dev-cleartext', { development: ENV === 'development' }],
  ],
  extra: { appEnv: ENV, commit: commit() },
});
