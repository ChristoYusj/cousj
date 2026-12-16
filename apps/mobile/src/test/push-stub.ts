// The app's push module for suites that render the signed-in shell but are not about push (B25): the shell
// registers at each boot (usePushRegistration), and here that registrar does nothing and calls no native
// module. lib/push-native.test.ts and the hook's own suite test the real behaviour.
import type { PushRegistrar, PushTapPort } from '../lib/push';

const quiet: PushRegistrar = {
  createChannels: () => Promise.resolve(),
  register: () => Promise.resolve({ kind: 'unavailable', reason: 'no_project' }),
  ask: () => Promise.resolve({ kind: 'unavailable', reason: 'no_project' }),
  watch: () => ({ remove: () => undefined }),
  unregister: () => Promise.resolve(),
};

const noTaps: PushTapPort = {
  onTap: () => ({ remove: () => undefined }),
  takeLaunchTap: () => Promise.resolve(null),
};

export const pushNativeStub = {
  appPushRegistrar: () => quiet,
  appPushTaps: () => noTaps,
  unregisterPush: () => Promise.resolve(),
};
