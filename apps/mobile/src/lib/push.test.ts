// Push registration's logic (B25; 05 §10.2, §11 and Sign-out; 03 §4.1; 08 §20.4): the channels Android needs
// before it shows the prompt, the registration once notifications are on (never a prompt of its own), the
// just-in-time ask, a new token from Expo, and the best-effort unregister at sign-out. The native module is a
// fake PushPort and the server a fake client; the tokens are fixtures in Expo's format, never a device's.
import { createPushRegistrar, PUSH_CHANNELS, type PushPermission, type PushPort } from './push';

type Answer = { data: unknown; error: unknown; status: number };

const TOKEN = 'ExponentPushToken[fixture-0001]';
const NEW_TOKEN = 'ExponentPushToken[fixture-0002]';
// What expo-notifications' token listener hands over: the phone's own FCM or APNs token, never the Expo token.
const DEVICE_TOKEN = 'device-token-fixture-0003';
const PROJECT = 'project-fixture';

const granted: PushPermission = { status: 'granted', canAskAgain: true };
const undetermined: PushPermission = { status: 'undetermined', canAskAgain: true };
const deniedForGood: PushPermission = { status: 'denied', canAskAgain: false };

function fakePort(start: PushPermission = granted, afterAsk: PushPermission = granted) {
  let permission = start;
  let listener: ((native: string) => void) | null = null;
  const events: string[] = [];
  const state = { tokenFails: false, token: TOKEN };
  const setChannel = jest.fn((channel: { id: string }) => {
    events.push(`channel:${channel.id}`);
    return Promise.resolve();
  });
  const getPermission = jest.fn(() => Promise.resolve(permission));
  const requestPermission = jest.fn(() => {
    events.push('prompt');
    permission = afterAsk;
    return Promise.resolve(permission);
  });
  const getToken = jest.fn((projectId: string) => {
    events.push(`token:${projectId}`);
    return state.tokenFails
      ? Promise.reject(new Error('no APNs token on a simulator'))
      : Promise.resolve(state.token);
  });
  const onTokenChange = jest.fn((next: (native: string) => void) => {
    listener = next;
    return {
      remove: () => {
        listener = null;
      },
    };
  });
  const port: PushPort = { setChannel, getPermission, requestPermission, getToken, onTokenChange };
  // The phone's token changed: Expo's token for the install is now `token`, and the listener gets the device's.
  const emitToken = (token: string) => {
    state.token = token;
    listener?.(DEVICE_TOKEN);
  };
  return {
    port,
    events,
    state,
    emitToken,
    mocks: { setChannel, requestPermission, getToken, onTokenChange },
  };
}

function fakeClient(answers: Record<string, () => Promise<Answer>> = {}) {
  const calls: { name: string; args: unknown; signal: AbortSignal }[] = [];
  const client = {
    rpc: (name: string, args: unknown) => ({
      abortSignal: (signal: AbortSignal) => {
        calls.push({ name, args, signal });
        const answer = answers[name];
        if (answer) return answer();
        const data = name === 'register_push_token' ? { registered: true } : { removed: true };
        return Promise.resolve({ data, error: null, status: 200 });
      },
    }),
  };
  return { client, calls };
}

const base = { platform: 'android' as const, appVersion: '1.0.0', projectId: PROJECT };
const t = (key: string) => `t:${key}`;

/** Lets every pending promise chain run (a listener's registration is not awaited by its caller). */
async function settled() {
  for (let round = 0; round < 5; round += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

describe('PUSH_CHANNELS: the core channels of 05 §10.2', () => {
  it('names trip updates, requests, reminders, messages and account, high but account', () => {
    expect(PUSH_CHANNELS.map(({ id, importance }) => [id, importance])).toEqual([
      ['trip_updates', 'high'],
      ['requests', 'high'],
      ['reminders', 'high'],
      ['messages', 'high'],
      ['account', 'default'],
    ]);
  });
});

describe('createChannels', () => {
  it('creates every channel on Android with its translated name', async () => {
    const { port, mocks } = fakePort();
    const registrar = createPushRegistrar({ port, client: fakeClient().client, ...base });
    await registrar.createChannels(t);
    expect(mocks.setChannel).toHaveBeenCalledTimes(PUSH_CHANNELS.length);
    expect(mocks.setChannel).toHaveBeenCalledWith({
      id: 'trip_updates',
      name: 't:push.channel.tripUpdates',
      importance: 'high',
    });
  });

  it('creates none on iOS, which has no channels', async () => {
    const { port, mocks } = fakePort();
    const registrar = createPushRegistrar({
      port,
      client: fakeClient().client,
      ...base,
      platform: 'ios',
    });
    await registrar.createChannels(t);
    expect(mocks.setChannel).not.toHaveBeenCalled();
  });
});

describe('register: at each boot, only when notifications are already on', () => {
  it('fetches the token with the project id and registers it, platform and version as given', async () => {
    const { port, mocks } = fakePort();
    const { client, calls } = fakeClient();
    const registrar = createPushRegistrar({ port, client, ...base });
    expect(await registrar.register()).toEqual({ kind: 'registered' });
    expect(mocks.getToken).toHaveBeenCalledWith(PROJECT);
    expect(calls.map(({ name, args }) => ({ name, args }))).toEqual([
      {
        name: 'register_push_token',
        args: { p_token: TOKEN, p_platform: 'android', p_app_version: '1.0.0' },
      },
    ]);
    expect(mocks.requestPermission).not.toHaveBeenCalled();
  });

  it('never asks and never fetches a token while notifications are off or not yet asked', async () => {
    for (const permission of [undetermined, deniedForGood]) {
      const { port, mocks } = fakePort(permission);
      const { client, calls } = fakeClient();
      const registrar = createPushRegistrar({ port, client, ...base });
      expect(await registrar.register()).toEqual({ kind: 'off', permission });
      expect(mocks.requestPermission).not.toHaveBeenCalled();
      expect(mocks.getToken).not.toHaveBeenCalled();
      expect(calls).toEqual([]);
    }
  });

  it('is unavailable, with no call, without a project id or an x.y.z version', async () => {
    for (const [change, reason] of [
      [{ projectId: '' }, 'no_project'],
      [{ projectId: null }, 'no_project'],
      [{ appVersion: null }, 'no_version'],
      [{ appVersion: '1.0' }, 'no_version'],
    ] as const) {
      const { port } = fakePort();
      const { client, calls } = fakeClient();
      const registrar = createPushRegistrar({ port, client, ...base, ...change });
      expect(await registrar.register()).toEqual({ kind: 'unavailable', reason });
      expect(calls).toEqual([]);
    }
  });

  it('is unavailable when the phone gives no token (an iOS simulator without an Apple team)', async () => {
    const { port, state } = fakePort();
    state.tokenFails = true;
    const { client, calls } = fakeClient();
    const registrar = createPushRegistrar({ port, client, ...base });
    expect(await registrar.register()).toEqual({ kind: 'unavailable', reason: 'no_token' });
    expect(calls).toEqual([]);
  });

  it("returns the server's refusal, parsed, and keeps no token it could not register", async () => {
    const limited = () =>
      Promise.resolve({
        data: null,
        error: {
          code: 'PT429',
          message: 'rate_limited',
          details: '{"limit":10,"retry_after_s":3600}',
          hint: 'errors.rate_limited',
        },
        status: 429,
      });
    const { port } = fakePort();
    const { client, calls } = fakeClient({ register_push_token: limited });
    const registrar = createPushRegistrar({ port, client, ...base });
    expect(await registrar.register()).toEqual({
      kind: 'failed',
      error: {
        code: 'rate_limited',
        params: { limit: 10, retry_after_s: 3600 },
        hint: 'errors.rate_limited',
      },
    });
    // With no token held, sign-out has nothing to unregister.
    await registrar.unregister();
    expect(calls.map(({ name }) => name)).toEqual(['register_push_token']);
  });

  it('gives the server 10 s, then the registration fails as a timeout', async () => {
    jest.useFakeTimers();
    try {
      const { port } = fakePort();
      const hanging = () => new Promise<Answer>(() => undefined);
      const { client, calls } = fakeClient({ register_push_token: hanging });
      const registrar = createPushRegistrar({ port, client, ...base });
      const pending = registrar.register();
      await jest.advanceTimersByTimeAsync(9_999);
      expect(calls[0]?.signal.aborted).toBe(false);
      await jest.advanceTimersByTimeAsync(1);
      expect(calls[0]?.signal.aborted).toBe(true);
      // The fake never settles itself; the abort is what the real client turns into a timeout.
      expect(calls).toHaveLength(1);
      void pending;
    } finally {
      jest.useRealTimers();
    }
  });
});

describe("ask: the just-in-time prompt (05 §10.2 step 2; the sheet is the screen's)", () => {
  it('creates the channels first, then shows the prompt, then registers once granted', async () => {
    const { port, events } = fakePort(undetermined, granted);
    const { client, calls } = fakeClient();
    const registrar = createPushRegistrar({ port, client, ...base });
    expect(await registrar.ask(t)).toEqual({ kind: 'registered' });
    expect(events).toEqual([
      ...PUSH_CHANNELS.map(({ id }) => `channel:${id}`),
      'prompt',
      `token:${PROJECT}`,
    ]);
    expect(calls.map(({ name }) => name)).toEqual(['register_push_token']);
  });

  it('is off, with no token fetched, when the member refuses in the prompt', async () => {
    const refused: PushPermission = { status: 'denied', canAskAgain: true };
    const { port, mocks } = fakePort(undetermined, refused);
    const { client, calls } = fakeClient();
    const registrar = createPushRegistrar({ port, client, ...base });
    expect(await registrar.ask(t)).toEqual({ kind: 'off', permission: refused });
    expect(mocks.getToken).not.toHaveBeenCalled();
    expect(calls).toEqual([]);
  });

  it('does not show the prompt when the phone will not show it again (denied for good)', async () => {
    const { port, mocks } = fakePort(deniedForGood);
    const registrar = createPushRegistrar({ port, client: fakeClient().client, ...base });
    expect(await registrar.ask(t)).toEqual({ kind: 'off', permission: deniedForGood });
    expect(mocks.requestPermission).not.toHaveBeenCalled();
  });

  it('does not show the prompt again when notifications are already on, and registers', async () => {
    const { port, mocks } = fakePort(granted);
    const registrar = createPushRegistrar({ port, client: fakeClient().client, ...base });
    expect(await registrar.ask(t)).toEqual({ kind: 'registered' });
    expect(mocks.requestPermission).not.toHaveBeenCalled();
  });
});

describe('watch: a new token from Expo (05 §10.2 step 3, addPushTokenListener)', () => {
  it("fetches Expo's token afresh, registers it as the one held, and stops when removed", async () => {
    const { port, emitToken } = fakePort();
    const { client, calls } = fakeClient();
    const registrar = createPushRegistrar({ port, client, ...base });
    const watching = registrar.watch();
    emitToken(NEW_TOKEN);
    await settled();
    expect(calls.map(({ args }) => args)).toEqual([
      { p_token: NEW_TOKEN, p_platform: 'android', p_app_version: '1.0.0' },
    ]);
    await registrar.unregister();
    expect(calls[1]).toMatchObject({
      name: 'unregister_push_token',
      args: { p_token: NEW_TOKEN },
    });
    watching.remove();
    emitToken(TOKEN);
    await settled();
    expect(calls).toHaveLength(2);
  });

  it('ignores a new token while notifications are off', async () => {
    const { port, emitToken } = fakePort(deniedForGood);
    const { client, calls } = fakeClient();
    const registrar = createPushRegistrar({ port, client, ...base });
    registrar.watch();
    emitToken(NEW_TOKEN);
    await settled();
    expect(calls).toEqual([]);
  });
});

describe('unregister: sign-out step 1 (best effort, 3 s)', () => {
  it('unregisters the token it registered, once, then holds none', async () => {
    const { port } = fakePort();
    const { client, calls } = fakeClient();
    const registrar = createPushRegistrar({ port, client, ...base });
    await registrar.register();
    await registrar.unregister();
    await registrar.unregister();
    expect(calls.map(({ name, args }) => ({ name, args }))).toEqual([
      {
        name: 'register_push_token',
        args: { p_token: TOKEN, p_platform: 'android', p_app_version: '1.0.0' },
      },
      { name: 'unregister_push_token', args: { p_token: TOKEN } },
    ]);
  });

  it('never throws and forgets the token on a refusal or a fault, so sign-out goes on', async () => {
    const { port } = fakePort();
    const offline = () => Promise.reject(new TypeError('Network request failed'));
    const { client, calls } = fakeClient({ unregister_push_token: offline });
    const registrar = createPushRegistrar({ port, client, ...base });
    await registrar.register();
    await expect(registrar.unregister()).resolves.toBeUndefined();
    await registrar.unregister();
    expect(calls.filter(({ name }) => name === 'unregister_push_token')).toHaveLength(1);
  });

  it('gives up after 3 s, so a stalled server never holds sign-out', async () => {
    jest.useFakeTimers();
    try {
      const { port } = fakePort();
      const hanging = () => new Promise<Answer>(() => undefined);
      const { client, calls } = fakeClient({ unregister_push_token: hanging });
      const registrar = createPushRegistrar({ port, client, ...base });
      await registrar.register();
      let done = false;
      void registrar.unregister().then(() => {
        done = true;
      });
      await jest.advanceTimersByTimeAsync(2_999);
      expect(done).toBe(false);
      await jest.advanceTimersByTimeAsync(1);
      expect(done).toBe(true);
      expect(calls[1]?.signal.aborted).toBe(true);
    } finally {
      jest.useRealTimers();
    }
  });
});
