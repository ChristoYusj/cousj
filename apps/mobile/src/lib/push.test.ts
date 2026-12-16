// Push registration's logic (B25; 05 §10.2, §11 and Sign-out; 03 §4.1; 08 §20.4): the channels Android needs
// before it shows the prompt, the registration once notifications are on (never a prompt of its own), the
// just-in-time ask, a new token from Expo, and the best-effort unregister at sign-out. The native module is a
// fake PushPort and the server a fake client; the tokens are fixtures in Expo's format, never a device's.
import { createPushRegistrar, PUSH_CHANNELS, type PushPermission, type PushPort } from './push';

type Answer = { data: unknown; error: unknown; status: number };

const TOKEN = 'ExponentPushToken[fixture-0001]';
const NEW_TOKEN = 'ExponentPushToken[fixture-0002]';
const PROJECT = 'project-fixture';

const granted: PushPermission = { status: 'granted', canAskAgain: true };
const undetermined: PushPermission = { status: 'undetermined', canAskAgain: true };
const deniedForGood: PushPermission = { status: 'denied', canAskAgain: false };

function fakePort(start: PushPermission = granted, afterAsk: PushPermission = granted) {
  let permission = start;
  let listener: ((token: string) => void) | null = null;
  const events: string[] = [];
  const port: PushPort & { emitToken(token: string): void; tokenFails: boolean } = {
    tokenFails: false,
    setChannel: jest.fn((channel) => {
      events.push(`channel:${channel.id}`);
      return Promise.resolve();
    }),
    getPermission: jest.fn(() => Promise.resolve(permission)),
    requestPermission: jest.fn(() => {
      events.push('prompt');
      permission = afterAsk;
      return Promise.resolve(permission);
    }),
    getToken: jest.fn((projectId: string) => {
      events.push(`token:${projectId}`);
      return port.tokenFails
        ? Promise.reject(new Error('no APNs token on a simulator'))
        : Promise.resolve(TOKEN);
    }),
    onTokenChange: jest.fn((next: (token: string) => void) => {
      listener = next;
      return {
        remove: () => {
          listener = null;
        },
      };
    }),
    emitToken: (token: string) => listener?.(token),
  };
  return { port, events };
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
    const { port } = fakePort();
    const registrar = createPushRegistrar({ port, client: fakeClient().client, ...base });
    await registrar.createChannels(t);
    expect(port.setChannel).toHaveBeenCalledTimes(PUSH_CHANNELS.length);
    expect(port.setChannel).toHaveBeenCalledWith({
      id: 'trip_updates',
      name: 't:push.channel.tripUpdates',
      importance: 'high',
    });
  });

  it('creates none on iOS, which has no channels', async () => {
    const { port } = fakePort();
    const registrar = createPushRegistrar({
      port,
      client: fakeClient().client,
      ...base,
      platform: 'ios',
    });
    await registrar.createChannels(t);
    expect(port.setChannel).not.toHaveBeenCalled();
  });
});

describe('register: at each boot, only when notifications are already on', () => {
  it('fetches the token with the project id and registers it, platform and version as given', async () => {
    const { port } = fakePort();
    const { client, calls } = fakeClient();
    const registrar = createPushRegistrar({ port, client, ...base });
    expect(await registrar.register()).toEqual({ kind: 'registered' });
    expect(port.getToken).toHaveBeenCalledWith(PROJECT);
    expect(calls.map(({ name, args }) => ({ name, args }))).toEqual([
      {
        name: 'register_push_token',
        args: { p_token: TOKEN, p_platform: 'android', p_app_version: '1.0.0' },
      },
    ]);
    expect(port.requestPermission).not.toHaveBeenCalled();
  });

  it('never asks and never fetches a token while notifications are off or not yet asked', async () => {
    for (const permission of [undetermined, deniedForGood]) {
      const { port } = fakePort(permission);
      const { client, calls } = fakeClient();
      const registrar = createPushRegistrar({ port, client, ...base });
      expect(await registrar.register()).toEqual({ kind: 'off', permission });
      expect(port.requestPermission).not.toHaveBeenCalled();
      expect(port.getToken).not.toHaveBeenCalled();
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
    const { port } = fakePort();
    port.tokenFails = true;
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
    const { port } = fakePort(undetermined, refused);
    const { client, calls } = fakeClient();
    const registrar = createPushRegistrar({ port, client, ...base });
    expect(await registrar.ask(t)).toEqual({ kind: 'off', permission: refused });
    expect(port.getToken).not.toHaveBeenCalled();
    expect(calls).toEqual([]);
  });

  it('does not show the prompt when the phone will not show it again (denied for good)', async () => {
    const { port } = fakePort(deniedForGood);
    const registrar = createPushRegistrar({ port, client: fakeClient().client, ...base });
    expect(await registrar.ask(t)).toEqual({ kind: 'off', permission: deniedForGood });
    expect(port.requestPermission).not.toHaveBeenCalled();
  });

  it('does not show the prompt again when notifications are already on, and registers', async () => {
    const { port } = fakePort(granted);
    const registrar = createPushRegistrar({ port, client: fakeClient().client, ...base });
    expect(await registrar.ask(t)).toEqual({ kind: 'registered' });
    expect(port.requestPermission).not.toHaveBeenCalled();
  });
});

describe('watch: a new token from Expo (05 §10.2 step 3, addPushTokenListener)', () => {
  it('registers the new token as the one held, and stops when removed', async () => {
    const { port } = fakePort();
    const { client, calls } = fakeClient();
    const registrar = createPushRegistrar({ port, client, ...base });
    const watching = registrar.watch();
    port.emitToken(NEW_TOKEN);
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
    port.emitToken(TOKEN);
    await settled();
    expect(calls).toHaveLength(2);
  });

  it('ignores a new token while notifications are off', async () => {
    const { port } = fakePort(deniedForGood);
    const { client, calls } = fakeClient();
    const registrar = createPushRegistrar({ port, client, ...base });
    registrar.watch();
    port.emitToken(NEW_TOKEN);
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
