// What this build gives the sign-in (05 §6.1 step 2; 01 §7.3; B24): the callback `<scheme>://auth/callback`
// under the build's own scheme, and an ephemeral browser session in the e2e build only (05 §6.1 step 4).
// Read from app.config.ts through expo-constants. A build with no scheme gives null, never a guess and never
// a throw: the caller shows its error state (the sign-in cannot come back to the app without it).
import Constants from 'expo-constants';

export interface SignInBuild {
  redirectTo: string;
  ephemeral: boolean;
}

export function signInBuild(): SignInBuild | null {
  const config = Constants.expoConfig;
  const scheme = Array.isArray(config?.scheme) ? config.scheme[0] : config?.scheme;
  if (typeof scheme !== 'string' || scheme === '') return null;
  return {
    redirectTo: `${scheme}://auth/callback`,
    ephemeral: config?.extra?.['appEnv'] === 'e2e',
  };
}
