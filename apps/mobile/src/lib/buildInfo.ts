// What the About stub (M66b) shows: the version and build number the phone reports for the installed
// app, and the commit and environment the build was made from (app.config.ts `extra`).
import * as Application from 'expo-application';
import Constants from 'expo-constants';

export interface BuildInfo {
  version: string | null;
  build: string | null;
  commit: string | null;
  environment: string | null;
}

export function getBuildInfo(): BuildInfo {
  const extra: Record<string, unknown> = Constants.expoConfig?.extra ?? {};
  return {
    version: Application.nativeApplicationVersion,
    build: Application.nativeBuildVersion,
    commit: typeof extra['commit'] === 'string' ? extra['commit'] : null,
    // null, like the others, so the screen says it with a key, not an English literal (review round 1).
    environment: typeof extra['appEnv'] === 'string' ? extra['appEnv'] : null,
  };
}
