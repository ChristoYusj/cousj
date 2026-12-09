// The PushPort over expo-notifications and expo-device (B25 part 3; 05 §10.2; ADR 0012), and the app's one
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
const mockGetToken = jest.fn<Promise<{ type: string; data: string }>, [unknown]>(() =>
  Promise.resolve({ type: 'expo', data: TOKEN }),
);
const mockRemove = jest.fn();
let mockTokenListener: ((token: unknown) => void) | null = null;
jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 5, HIGH: 6 },
  setNotificationChannelAsync: (id: string, channel: unknown) => mockSetChannel(id, channel),
  getPermissionsAsync: () => mockGetPermissions(),
  requestPermissionsAsync: (options: unknown) => mockRequestPermissions(options),
  getExpoPushTokenAsync: (options: unknown) => mockGetToken(options),
  addPushTokenListener: (listener: (token: unknown) => void) => {
    mockTokenListener = listener;
    return { remove: mockRemove };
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
import { appPushRegistrar, expoPushPort, readProjectId, unregisterPush } from './push-native';

beforeEach(() => {
  jest.clearAllMocks();
  mockIsDevice = true;
  mockTokenListener = null;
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

  it("gets Expo's token with the project id on a phone", async () => {
    expect(await expoPushPort().getToken('project-fixture')).toBe(TOKEN);
    expect(mockGetToken).toHaveBeenCalledWith({ projectId: 'project-fixture' });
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

describe('readProjectId: the EAS project the build was made for (ADR 0012)', () => {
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

  it('unregisters nothing when nothing was registered, and never throws', async () => {
    await expect(unregisterPush()).resolves.toBeUndefined();
    expect(mockCalls).toEqual([]);
  });
});
