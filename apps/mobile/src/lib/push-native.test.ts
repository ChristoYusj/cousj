// The PushPort over expo-notifications and expo-device (B25 part 3; 05 §10.2; ADR 0014), and the app's one
// registrar that boot and sign-out share. The native modules are fakes; the tokens are fixtures in Expo's format.
import type { PushChannel } from './push';

const TOKEN = 'ExponentPushToken[fixture-0001]';

const mockSetChannel = jest.fn<Promise<null>, [string, unknown]>(() => Promise.resolve(null));
const mockGetPermissions = jest.fn(() =>
  Promise.resolve({ status: 'granted', canAskAgain: true, granted: true, expires: 'never' }),
);
const mockRequestPermissions = jest.fn<
  Promise<{ status: string; canAskAgain: boolean; granted: boolean; expires: string }>,
  [unknown]
>(() =>
  Promise.resolve({ status: 'denied', canAskAgain: false, granted: false, expires: 'never' }),
);
const DEVICE = { type: 'ios', data: 'device-token-fixture-0003' };
// What iOS does (expo-notifications' PushTokenModule.didRegister): each device-token fetch also sends the token
// event, with the same token, to every listener (critical review round 1 of part 3, finding 2). Set
// `mockEchoes` to make the fake do it, and `mockEchoLimit` caps a loop so a failing test still ends.
let mockEchoes = false;
let mockEchoLimit = 50;
const mockGetDeviceToken = jest.fn<Promise<{ type: string; data: string }>, []>(() => {
  if (mockEchoes && mockEchoLimit > 0) {
    mockEchoLimit -= 1;
    mockTokenListeners.forEach((listener) => {
      listener(DEVICE);
    });
  }
  return Promise.resolve(DEVICE);
});
// As the library does (getExpoPushTokenAsync.js): without a devicePushToken it fetches the device's first.
const mockGetToken = jest.fn<Promise<{ type: string; data: string }>, [unknown]>(
  async (options) => {
    const given = (options as { devicePushToken?: unknown } | undefined)?.devicePushToken;
    if (given === undefined) await mockGetDeviceToken();
    return { type: 'expo', data: TOKEN };
  },
);
const mockRemove = jest.fn();
let mockTokenListener: ((token: unknown) => void) | null = null;
const mockTokenListeners = new Set<(token: unknown) => void>();
let mockResponseListener: ((response: unknown) => void) | null = null;
const mockResponseRemove = jest.fn();
let mockLastResponse: unknown = null;
const mockClearLast = jest.fn(() => {
  mockLastResponse = null;
  return Promise.resolve();
});
jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 5, HIGH: 6 },
  DEFAULT_ACTION_IDENTIFIER: 'expo.modules.notifications.actions.DEFAULT',
  addNotificationResponseReceivedListener: (listener: (response: unknown) => void) => {
    mockResponseListener = listener;
    return { remove: mockResponseRemove };
  },
  getLastNotificationResponse: () => mockLastResponse,
  clearLastNotificationResponse: () => {
    void mockClearLast();
  },
  setNotificationChannelAsync: (id: string, channel: unknown) => mockSetChannel(id, channel),
  getPermissionsAsync: () => mockGetPermissions(),
  requestPermissionsAsync: (options: unknown) => mockRequestPermissions(options),
  getExpoPushTokenAsync: (options: unknown) => mockGetToken(options),
  getDevicePushTokenAsync: () => mockGetDeviceToken(),
  addPushTokenListener: (listener: (token: unknown) => void) => {
    mockTokenListener = listener;
    mockTokenListeners.add(listener);
    return {
      remove: () => {
        mockTokenListeners.delete(listener);
        mockRemove();
      },
    };
  },
}));
let mockIsDevice = true;
jest.mock('expo-device', () => ({
  get isDevice() {
    return mockIsDevice;
  },
}));
let mockExpoConfig: { extra?: Record<string, unknown> } | null = {
  extra: { eas: { projectId: 'project-fixture' } },
};
jest.mock('expo-constants', () => ({
  get expoConfig() {
    return mockExpoConfig;
  },
}));
jest.mock('expo-application', () => ({
  nativeApplicationVersion: '1.0.0',
  nativeBuildVersion: '1',
}));
const mockCalls: { name: string; args: unknown }[] = [];
jest.mock('./supabase', () => ({
  getSupabase: () => ({
    rpc: (name: string, args: unknown) => ({
      abortSignal: () => {
        mockCalls.push({ name, args });
        const data = name === 'register_push_token' ? { registered: true } : { removed: true };
        return Promise.resolve({ data, error: null, status: 200 });
      },
    }),
  }),
}));

// Imported after the mocks are declared (jest hoists them anyway).
import {
  appPushRegistrar,
  expoPushPort,
  expoTapPort,
  readProjectId,
  unregisterPush,
} from './push-native';

beforeEach(() => {
  jest.clearAllMocks();
  mockIsDevice = true;
  mockTokenListener = null;
  mockTokenListeners.clear();
  mockEchoes = false;
  mockEchoLimit = 50;
  mockCalls.length = 0;
  mockExpoConfig = { extra: { eas: { projectId: 'project-fixture' } } };
});

describe('expoPushPort: the PushPort over expo-notifications', () => {
  it('creates a channel with its name and importance, high or default', async () => {
    const port = expoPushPort();
    const high: PushChannel = { id: 'requests', name: 'Ride requests', importance: 'high' };
    const normal: PushChannel = { id: 'account', name: 'Account notices', importance: 'default' };
    await port.setChannel(high);
    await port.setChannel(normal);
    expect(mockSetChannel.mock.calls).toEqual([
      ['requests', { name: 'Ride requests', importance: 6 }],
      ['account', { name: 'Account notices', importance: 5 }],
    ]);
  });

  it('reads and asks the permission as a status and whether the phone would ask again, nothing more', async () => {
    const port = expoPushPort();
    expect(await port.getPermission()).toEqual({ status: 'granted', canAskAgain: true });
    expect(await port.requestPermission()).toEqual({ status: 'denied', canAskAgain: false });
  });

  it('reads a status it does not know as not yet asked', async () => {
    mockGetPermissions.mockResolvedValueOnce({
      status: 'provisional',
      canAskAgain: true,
      granted: false,
      expires: 'never',
    });
    expect(await expoPushPort().getPermission()).toEqual({
      status: 'undetermined',
      canAskAgain: true,
    });
  });

  it('asks iOS for alerts and sounds, never for the badge, which CoUSJ does not use', async () => {
    await expoPushPort().requestPermission();
    expect(mockRequestPermissions).toHaveBeenCalledWith({
      ios: { allowAlert: true, allowSound: true, allowBadge: false },
    });
  });

  it("gets Expo's token with the project id on a phone, from the device token it fetched first", async () => {
    expect(await expoPushPort().getToken('project-fixture')).toBe(TOKEN);
    // With its server named, the library never turns on its own registration with Expo, which would post the
    // device token to Expo at every launch, before the boot gate (part 3 review round 2, finding 1).
    expect(mockGetToken).toHaveBeenCalledWith({
      projectId: 'project-fixture',
      devicePushToken: DEVICE,
      baseUrl: 'https://exp.host/--/api/v2/',
    });
  });

  it('gives no token on a simulator, without asking Expo (05 §10.2 step 5)', async () => {
    mockIsDevice = false;
    await expect(expoPushPort().getToken('project-fixture')).rejects.toThrow();
    expect(mockGetToken).not.toHaveBeenCalled();
  });

  it("tells of a new token without passing on the phone's own token, and stops when removed", () => {
    const listener = jest.fn();
    const subscription = expoPushPort().onTokenChange(listener);
    mockTokenListener?.({ type: 'android', data: 'device-token-fixture-0003' });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0]).toEqual([]);
    subscription.remove();
    expect(mockRemove).toHaveBeenCalledTimes(1);
  });
});

describe('readProjectId: the EAS project the build was made for (ADR 0014)', () => {
  it('reads extra.eas.projectId', () => {
    expect(readProjectId()).toBe('project-fixture');
  });

  it('is null when the build has none, an empty one or one that is not text', () => {
    for (const config of [
      null,
      {},
      { extra: {} },
      { extra: { eas: {} } },
      { extra: { eas: { projectId: '' } } },
      { extra: { eas: { projectId: 7 } } },
    ]) {
      mockExpoConfig = config;
      expect(readProjectId()).toBeNull();
    }
  });
});

describe('appPushRegistrar and unregisterPush: one registrar for boot and sign-out', () => {
  it('is the same registrar each time, so sign-out unregisters the token boot registered', async () => {
    expect(appPushRegistrar()).toBe(appPushRegistrar());
    expect(await appPushRegistrar().register()).toEqual({ kind: 'registered' });
    await unregisterPush();
    expect(mockCalls).toEqual([
      {
        name: 'register_push_token',
        args: { p_token: TOKEN, p_platform: 'ios', p_app_version: '1.0.0' },
      },
      { name: 'unregister_push_token', args: { p_token: TOKEN } },
    ]);
  });

  it('unregisters nothing while notifications are off, and never throws', async () => {
    mockGetPermissions.mockResolvedValueOnce({
      status: 'denied',
      canAskAgain: false,
      granted: false,
      expires: 'never',
    });
    await expect(unregisterPush()).resolves.toBeUndefined();
    expect(mockCalls).toEqual([]);
  });
});

// Critical review round 1 of part 3 (each cross-checked).
describe("part 3 review round 1: iOS's echo of the app's own token fetch (finding 2)", () => {
  it('does not pass on the event that the app’s own fetch sends, during or after it', async () => {
    mockEchoes = true;
    const port = expoPushPort();
    const listener = jest.fn();
    port.onTokenChange(listener);
    await port.getToken('project-fixture');
    expect(listener).not.toHaveBeenCalled();
    mockTokenListener?.(DEVICE);
    expect(listener).not.toHaveBeenCalled();
    mockTokenListener?.({ type: 'ios', data: 'device-token-fixture-0004' });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('registers once at boot on iOS, with no loop of fetches and registrations', async () => {
    mockEchoes = true;
    const registrar = appPushRegistrar();
    const watching = registrar.watch();
    await registrar.register();
    for (let round = 0; round < 10; round += 1) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    watching.remove();
    expect(mockGetToken).toHaveBeenCalledTimes(1);
    expect(mockCalls.filter(({ name }) => name === 'register_push_token')).toHaveLength(1);
    await unregisterPush();
  });
});

describe('part 3 review round 2: the token its own fetch got is known (finding 3)', () => {
  it('does not pass on a later event with the device token it fetched, though no event came during the fetch', async () => {
    const port = expoPushPort();
    const listener = jest.fn();
    port.onTokenChange(listener);
    await port.getToken('project-fixture');
    mockTokenListener?.(DEVICE);
    expect(listener).not.toHaveBeenCalled();
  });
});

describe('part 3 review round 1: a sign-out on a cold start (finding 3)', () => {
  it("unregisters this install's token although nothing made the registrar before", async () => {
    let fresh: typeof import('./push-native') | undefined;
    jest.isolateModules(() => {
      fresh = jest.requireActual<typeof import('./push-native')>('./push-native');
    });
    await fresh?.unregisterPush();
    expect(mockCalls).toEqual([{ name: 'unregister_push_token', args: { p_token: TOKEN } }]);
  });
});

// A tapped push (05 §11 Tap; B25): the tap's data and its delivery's id, never a dismissal.
describe('expoTapPort: the taps on delivered pushes', () => {
  const DEFAULT = 'expo.modules.notifications.actions.DEFAULT';
  const response = (identifier: string, data: unknown, actionIdentifier = DEFAULT) => ({
    actionIdentifier,
    notification: { request: { identifier, content: { data } } },
  });

  it('hands each tap on a push to the listener, with its delivery id and its data', () => {
    const seen: unknown[] = [];
    const subscription = expoTapPort().onTap((tap) => seen.push(tap));
    mockResponseListener?.(response('delivery-1', { type: 'request.created', id: 'x' }));
    expect(seen).toEqual([{ key: 'delivery-1', data: { type: 'request.created', id: 'x' } }]);
    subscription.remove();
    expect(mockResponseRemove).toHaveBeenCalledTimes(1);
  });

  it('passes over a response that is not a tap on the push itself (an action button, a dismissal)', () => {
    const seen: unknown[] = [];
    expoTapPort().onTap((tap) => seen.push(tap));
    mockResponseListener?.(
      response('delivery-2', { id: 'x' }, 'expo.modules.notifications.actions.DISMISS'),
    );
    expect(seen).toEqual([]);
  });

  it('takes the tap that opened the app once: it is cleared as it is read', async () => {
    mockLastResponse = response('launch-1', { type: 'reminder.t60', id: 'y' });
    const port = expoTapPort();
    await expect(port.takeLaunchTap()).resolves.toEqual({
      key: 'launch-1',
      data: { type: 'reminder.t60', id: 'y' },
    });
    expect(mockClearLast).toHaveBeenCalledTimes(1);
    await expect(port.takeLaunchTap()).resolves.toBeNull();
  });

  it('never hands over one delivery twice: a tap the listener opened is not the launch tap of a later sign-in', async () => {
    const port = expoTapPort();
    const seen: unknown[] = [];
    port.onTap((tap) => seen.push(tap));
    // A warm tap: the listener opens it, and the library keeps it as its last response.
    const warm = response('delivery-3', { type: 'request.created', id: 'z' });
    mockLastResponse = warm;
    mockResponseListener?.(warm);
    expect(seen).toHaveLength(1);
    // The member signs out and another signs in: the shell asks for the launch tap again.
    await expect(port.takeLaunchTap()).resolves.toBeNull();
    // And a launch tap read first is not handed over again by the listener.
    mockLastResponse = response('launch-2', { id: 'w' });
    await expect(port.takeLaunchTap()).resolves.toEqual({ key: 'launch-2', data: { id: 'w' } });
    mockResponseListener?.(response('launch-2', { id: 'w' }));
    expect(seen).toHaveLength(1);
  });

  it('is null when no tap opened the app, or the library fails', async () => {
    mockLastResponse = null;
    await expect(expoTapPort().takeLaunchTap()).resolves.toBeNull();
    mockLastResponse = { notification: null };
    await expect(expoTapPort().takeLaunchTap()).resolves.toBeNull();
  });
});
