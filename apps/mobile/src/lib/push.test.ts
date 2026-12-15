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
    mocks: { setChannel, getPermission, requestPermission, getToken, onTokenChange },
  };
}

function fakeClient(answers: Record<string, (signal: AbortSignal) => Promise<Answer>> = {}) {
  const calls: { name: string; args: unknown; signal: AbortSignal }[] = [];
  const client = {
    rpc: (name: string, args: unknown) => ({
      abortSignal: (signal: AbortSignal) => {
        calls.push({ name, args, signal });
        const answer = answers[name];
        if (answer) return answer(signal);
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
    const { port, state } = fakePort();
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
    // No token from the phone at sign-out either, so this pins what is held (part 3 round 1 added the fetch).
    state.tokenFails = true;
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
  it('unregisters the token it registered, then holds none', async () => {
    const { port, mocks, state } = fakePort();
    const { client, calls } = fakeClient();
    const registrar = createPushRegistrar({ port, client, ...base });
    await registrar.register();
    await registrar.unregister();
    expect(calls.map(({ name, args }) => ({ name, args }))).toEqual([
      {
        name: 'register_push_token',
        args: { p_token: TOKEN, p_platform: 'android', p_app_version: '1.0.0' },
      },
      { name: 'unregister_push_token', args: { p_token: TOKEN } },
    ]);
    // Held: sign-out fetched no token of its own (part 3 round 1 adds the fetch for when none is held).
    expect(mocks.getToken).toHaveBeenCalledTimes(1);
    // None is held now: with no token from the phone either, a second sign-out sends nothing.
    state.tokenFails = true;
    await registrar.unregister();
    expect(calls).toHaveLength(2);
  });

  it('never throws and forgets the token on a refusal or a fault, so sign-out goes on', async () => {
    const { port, state } = fakePort();
    const offline = () => Promise.reject(new TypeError('Network request failed'));
    const { client, calls } = fakeClient({ unregister_push_token: offline });
    const registrar = createPushRegistrar({ port, client, ...base });
    await registrar.register();
    await expect(registrar.unregister()).resolves.toBeUndefined();
    // Forgotten: with no token from the phone either, a second sign-out sends nothing.
    state.tokenFails = true;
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

// Review round 1 of part 2 (two findings in the code, four gaps in the tests; each cross-checked).
describe('review round 1: sign-out while a registration is on its way', () => {
  /** A client whose register_push_token answers only when the test says so, in any order. */
  function heldClient() {
    const pending: { token: string; answer: () => void }[] = [];
    const { client, calls } = fakeClient({
      register_push_token: () =>
        new Promise<Answer>((resolve) => {
          const args = calls[calls.length - 1]?.args as { p_token: string };
          pending.push({
            token: args.p_token,
            answer: () => resolve({ data: { registered: true }, error: null, status: 200 }),
          });
        }),
    });
    return { client, calls, pending };
  }

  it('waits for the registration on its way, then unregisters that token (finding 1)', async () => {
    const { port, state } = fakePort();
    const { client, calls, pending } = heldClient();
    const registrar = createPushRegistrar({ port, client, ...base });
    const boot = registrar.register();
    await settled();
    const signOut = registrar.unregister();
    await settled();
    pending[0]?.answer();
    await signOut;
    await boot;
    expect(calls.map(({ name, args }) => [name, (args as { p_token: string }).p_token])).toEqual([
      ['register_push_token', TOKEN],
      ['unregister_push_token', TOKEN],
    ]);
    // Nothing is left held for a later sign-out.
    // No token from the phone at sign-out either, so this pins what is held (part 3 round 1 added the fetch).
    state.tokenFails = true;
    await registrar.unregister();
    expect(calls).toHaveLength(2);
  });

  it('sends no registration that sign-out overtook before the token came', async () => {
    const { port, mocks, state } = fakePort();
    let giveToken: (token: string) => void = () => undefined;
    mocks.getToken.mockImplementationOnce(
      () =>
        new Promise<string>((resolve) => {
          giveToken = resolve;
        }),
    );
    const { client, calls } = fakeClient();
    const registrar = createPushRegistrar({ port, client, ...base });
    const boot = registrar.register();
    await settled();
    // No token from the phone at sign-out either, so this pins what is held (part 3 round 1 added the fetch).
    state.tokenFails = true;
    await registrar.unregister();
    giveToken(TOKEN);
    expect(await boot).toEqual({ kind: 'cancelled' });
    expect(calls).toEqual([]);
  });

  it('holds no token whose answer came after sign-out gave up, so the next sign-out sends nothing stale', async () => {
    jest.useFakeTimers();
    try {
      const { port, state } = fakePort();
      const { client, calls, pending } = heldClient();
      const registrar = createPushRegistrar({ port, client, ...base });
      void registrar.register();
      await jest.advanceTimersByTimeAsync(0);
      const signOut = registrar.unregister();
      await jest.advanceTimersByTimeAsync(3_000);
      await signOut;
      pending[0]?.answer();
      await jest.advanceTimersByTimeAsync(0);
      // No token from the phone at sign-out either, so this pins what is held (part 3 round 1 added the fetch).
      state.tokenFails = true;
      await registrar.unregister();
      expect(calls.map(({ name }) => name)).toEqual(['register_push_token']);
    } finally {
      jest.useRealTimers();
    }
  });

  it('holds the newest token, whichever answer comes last (finding 2)', async () => {
    const { port, state, emitToken } = fakePort();
    const { client, calls, pending } = heldClient();
    const registrar = createPushRegistrar({ port, client, ...base });
    registrar.watch();
    void registrar.register();
    await settled();
    state.token = NEW_TOKEN;
    emitToken(NEW_TOKEN);
    await settled();
    expect(pending.map(({ token }) => token)).toEqual([TOKEN, NEW_TOKEN]);
    pending[1]?.answer();
    await settled();
    pending[0]?.answer();
    await settled();
    await registrar.unregister();
    expect(calls[2]).toMatchObject({ name: 'unregister_push_token', args: { p_token: NEW_TOKEN } });
  });
});

describe('review round 1: what the tests did not pin', () => {
  it('passes each channel its own importance, the account channel default (gap 1)', async () => {
    const { port, mocks } = fakePort();
    const registrar = createPushRegistrar({ port, client: fakeClient().client, ...base });
    await registrar.createChannels(t);
    expect(mocks.setChannel.mock.calls.map(([channel]) => channel)).toEqual(
      PUSH_CHANNELS.map(({ id, nameKey, importance }) => ({ id, name: t(nameKey), importance })),
    );
    expect(mocks.setChannel).toHaveBeenCalledWith({
      id: 'account',
      name: 't:push.channel.account',
      importance: 'default',
    });
  });

  it("refuses, with no call, a version the server's x.y.z rule refuses (gap 2)", async () => {
    for (const appVersion of ['1.0.0-beta', 'v1.0.0', '1234.0.0', '1.0.12345', ' 1.0.0']) {
      const { port } = fakePort();
      const { client, calls } = fakeClient();
      const registrar = createPushRegistrar({ port, client, ...base, appVersion });
      expect(await registrar.register()).toEqual({ kind: 'unavailable', reason: 'no_version' });
      expect(calls).toEqual([]);
    }
  });

  it('lets no failure of a token change escape as an unhandled rejection (gap 3)', async () => {
    const escaped: unknown[] = [];
    const onRejection = (reason: unknown) => escaped.push(reason);
    process.on('unhandledRejection', onRejection);
    try {
      const { port, mocks, emitToken } = fakePort();
      const offline = () => Promise.reject(new TypeError('Network request failed'));
      const registrar = createPushRegistrar({
        port,
        client: fakeClient({ register_push_token: offline }).client,
        ...base,
      });
      registrar.watch();
      emitToken(NEW_TOKEN);
      await settled();
      mocks.getPermission.mockImplementationOnce(() => Promise.reject(new Error('native fault')));
      emitToken(NEW_TOKEN);
      await settled();
      await new Promise((resolve) => setImmediate(resolve));
      expect(escaped).toEqual([]);
    } finally {
      process.off('unhandledRejection', onRejection);
    }
  });

  it('leaves no timer behind once a registration has answered (gap 4)', async () => {
    jest.useFakeTimers();
    try {
      const { port } = fakePort();
      const registrar = createPushRegistrar({ port, client: fakeClient().client, ...base });
      await registrar.register();
      expect(jest.getTimerCount()).toBe(0);
      await registrar.unregister();
      expect(jest.getTimerCount()).toBe(0);
    } finally {
      jest.useRealTimers();
    }
  });
});

// Review round 2 of part 2 (two findings in the round 1 fix, one gap; each cross-checked).
describe('review round 2: nothing registers while sign-out runs, and sign-outs never overlap', () => {
  function heldClient() {
    const pending: { token: string; answer: () => void }[] = [];
    const { client, calls } = fakeClient({
      register_push_token: () =>
        new Promise<Answer>((resolve) => {
          const args = calls[calls.length - 1]?.args as { p_token: string };
          pending.push({
            token: args.p_token,
            answer: () => resolve({ data: { registered: true }, error: null, status: 200 }),
          });
        }),
    });
    return { client, calls, pending };
  }
  const named = (calls: { name: string; args: unknown }[]) =>
    calls.map(({ name, args }) => `${name}:${(args as { p_token: string }).p_token}`);

  it('sends no registration that starts while sign-out waits, by boot or by a new token (finding 1)', async () => {
    const { port, state, emitToken } = fakePort();
    const { client, calls, pending } = heldClient();
    const registrar = createPushRegistrar({ port, client, ...base });
    registrar.watch();
    void registrar.register();
    await settled();
    const signOut = registrar.unregister();
    state.token = NEW_TOKEN;
    const late = registrar.register();
    emitToken(NEW_TOKEN);
    await settled();
    expect(await late).toEqual({ kind: 'cancelled' });
    pending[0]?.answer();
    await signOut;
    expect(named(calls)).toEqual([
      `register_push_token:${TOKEN}`,
      `unregister_push_token:${TOKEN}`,
    ]);
  });

  it('lets a second sign-out join the first: one wait, one unregister, both done together (finding 2)', async () => {
    jest.useFakeTimers();
    try {
      const { port } = fakePort();
      const { client, calls, pending } = heldClient();
      const registrar = createPushRegistrar({ port, client, ...base });
      void registrar.register();
      await jest.advanceTimersByTimeAsync(0);
      let first = false;
      let second = false;
      void registrar.unregister().then(() => {
        first = true;
      });
      await jest.advanceTimersByTimeAsync(2_000);
      void registrar.unregister().then(() => {
        second = true;
      });
      await jest.advanceTimersByTimeAsync(500);
      pending[0]?.answer();
      await jest.advanceTimersByTimeAsync(0);
      expect([first, second]).toEqual([true, true]);
      expect(named(calls)).toEqual([
        `register_push_token:${TOKEN}`,
        `unregister_push_token:${TOKEN}`,
      ]);
      expect(jest.getTimerCount()).toBe(0);
    } finally {
      jest.useRealTimers();
    }
  });

  it('registers again after sign-out, for the next member (a new session of the registrar)', async () => {
    const { port } = fakePort();
    const { client, calls } = fakeClient();
    const registrar = createPushRegistrar({ port, client, ...base });
    await registrar.register();
    await registrar.unregister();
    expect(await registrar.register()).toEqual({ kind: 'registered' });
    await registrar.unregister();
    expect(calls.map(({ name }) => name)).toEqual([
      'register_push_token',
      'unregister_push_token',
      'register_push_token',
      'unregister_push_token',
    ]);
  });

  it('holds the new token once the phone changed it, so sign-out removes the live one (gap)', async () => {
    const { port, state, emitToken } = fakePort();
    const { client, calls } = fakeClient();
    const registrar = createPushRegistrar({ port, client, ...base });
    registrar.watch();
    await registrar.register();
    state.token = NEW_TOKEN;
    emitToken(NEW_TOKEN);
    await settled();
    await registrar.unregister();
    expect(named(calls)).toEqual([
      `register_push_token:${TOKEN}`,
      `register_push_token:${NEW_TOKEN}`,
      `unregister_push_token:${NEW_TOKEN}`,
    ]);
  });
});

// Review round 1 of part 3 (finding 3, cross-checked): a sign-out reached on a cold start (/restricted,
// /charter) holds no token, but the server may still hold this install's from an earlier run (05 §6.1
// Sign-out step 1; 08's push_tokens row, "until logout").
describe('part 3 review round 1: sign-out with no token held', () => {
  it("fetches this install's token again, with no prompt, and unregisters it", async () => {
    const { port, mocks } = fakePort();
    const { client, calls } = fakeClient();
    const registrar = createPushRegistrar({ port, client, ...base });
    await registrar.unregister();
    expect(mocks.requestPermission).not.toHaveBeenCalled();
    expect(mocks.getToken).toHaveBeenCalledWith(PROJECT);
    expect(calls.map(({ name, args }) => ({ name, args }))).toEqual([
      { name: 'unregister_push_token', args: { p_token: TOKEN } },
    ]);
  });

  it('fetches nothing and sends nothing while notifications are off, or without a project id', async () => {
    for (const setup of [
      { start: deniedForGood, projectId: PROJECT },
      { start: undetermined, projectId: PROJECT },
      { start: granted, projectId: null },
      { start: granted, projectId: '' },
    ]) {
      const { port, mocks } = fakePort(setup.start);
      const { client, calls } = fakeClient();
      const registrar = createPushRegistrar({ port, client, ...base, projectId: setup.projectId });
      await registrar.unregister();
      expect(mocks.getToken).not.toHaveBeenCalled();
      expect(mocks.requestPermission).not.toHaveBeenCalled();
      expect(calls).toEqual([]);
    }
  });

  it('sends nothing and never throws when the phone gives no token', async () => {
    const { port, state } = fakePort();
    state.tokenFails = true;
    const { client, calls } = fakeClient();
    const registrar = createPushRegistrar({ port, client, ...base });
    await expect(registrar.unregister()).resolves.toBeUndefined();
    expect(calls).toEqual([]);
  });

  it('keeps the whole sign-out inside the same 3 s when the token never comes', async () => {
    jest.useFakeTimers();
    try {
      const { port, mocks } = fakePort();
      mocks.getToken.mockImplementation(() => new Promise<string>(() => undefined));
      const { client, calls } = fakeClient();
      const registrar = createPushRegistrar({ port, client, ...base });
      let done = false;
      void registrar.unregister().then(() => {
        done = true;
      });
      await jest.advanceTimersByTimeAsync(2_999);
      expect(done).toBe(false);
      await jest.advanceTimersByTimeAsync(1);
      expect(done).toBe(true);
      expect(calls).toEqual([]);
    } finally {
      jest.useRealTimers();
    }
  });

  it('starts no registration from the token it fetched for sign-out', async () => {
    const { port, emitToken } = fakePort();
    const { client, calls } = fakeClient();
    const registrar = createPushRegistrar({ port, client, ...base });
    registrar.watch();
    const signingOut = registrar.unregister();
    // iOS sends a token event for the app's own fetch (part 3 round 1, finding 1).
    emitToken(TOKEN);
    await signingOut;
    await settled();
    expect(calls.map(({ name }) => name)).toEqual(['unregister_push_token']);
  });
});

// Sonnet critique (the different-model rule of Wed 9 Dec 2026): a registration whose outcome is unknown (a
// timeout, a lost answer, a malformed answer) may have landed on the server; sign-out must remove it too.

// What supabase-js gives back when the answer never came (it never rejects): `network` once settled.
const LOST: Answer = {
  data: null,
  error: { message: 'TypeError: Network request failed' },
  status: 0,
};

describe('Sonnet critique: sign-out removes a token whose registration may have landed', () => {
  it('unregisters a new token whose registration was lost on the way, as well as the one held', async () => {
    const { port, emitToken } = fakePort();
    let registers = 0;
    const firstOkThenLost = () => {
      registers += 1;
      return registers === 1
        ? Promise.resolve({ data: { registered: true }, error: null, status: 200 })
        : Promise.resolve(LOST);
    };
    const { client, calls } = fakeClient({ register_push_token: firstOkThenLost });
    const registrar = createPushRegistrar({ port, client, ...base });
    await registrar.register();
    registrar.watch();
    emitToken(NEW_TOKEN);
    await settled();
    await registrar.unregister();
    const removed = calls
      .filter(({ name }) => name === 'unregister_push_token')
      .map(({ args }) => (args as { p_token: string }).p_token);
    expect(removed.sort()).toEqual([TOKEN, NEW_TOKEN].sort());
  });

  it('unregisters a token whose registration answer was lost, even with no token from the phone at sign-out', async () => {
    const { port, state } = fakePort();
    const lost = () => Promise.resolve(LOST);
    const { client, calls } = fakeClient({ register_push_token: lost });
    const registrar = createPushRegistrar({ port, client, ...base });
    expect((await registrar.register()).kind).toBe('failed');
    state.tokenFails = true;
    await registrar.unregister();
    expect(calls.map(({ name, args }) => ({ name, args }))).toContainEqual({
      name: 'unregister_push_token',
      args: { p_token: TOKEN },
    });
    // Sent once: a second sign-out has nothing left to remove.
    await registrar.unregister();
    expect(calls.filter(({ name }) => name === 'unregister_push_token')).toHaveLength(1);
  });

  it('removes nothing the server clearly refused (it holds no such token)', async () => {
    const { port, state } = fakePort();
    const refused = () =>
      Promise.resolve({
        data: null,
        error: {
          code: '22023',
          message: 'invalid_input',
          details: null,
          hint: 'errors.invalid_input',
        },
        status: 400,
      });
    const { client, calls } = fakeClient({ register_push_token: refused });
    const registrar = createPushRegistrar({ port, client, ...base });
    await registrar.register();
    state.tokenFails = true;
    await registrar.unregister();
    expect(calls.map(({ name }) => name)).toEqual(['register_push_token']);
  });

  // Its targeted check: a gateway's page after the commit is `edge_blocked`, so every fault on the way counts.
  it.each([
    ['timeout', 'the 10 s limit ended the call'],
    ['unknown', 'the answer could not be read'],
    ['edge_blocked', "a gateway's page came back after the commit"],
  ])('unregisters a token whose registration ended as %s (%s)', async (code) => {
    jest.useFakeTimers();
    try {
      const { port, state } = fakePort();
      const answers: Record<string, (signal: AbortSignal) => Promise<Answer>> = {
        timeout: (signal) =>
          new Promise<Answer>((resolve) => {
            signal.addEventListener('abort', () =>
              resolve({ data: null, error: { message: 'AbortError: Aborted' }, status: 0 }),
            );
          }),
        unknown: () => Promise.resolve({ data: { registered: 'yes' }, error: null, status: 200 }),
        edge_blocked: () =>
          Promise.resolve({
            data: null,
            error: { message: '<html><body>504 Gateway Time-out</body></html>' },
            status: 504,
          }),
      };
      const answer = answers[code];
      if (answer === undefined) throw new Error(`no fake answer for ${code}`);
      const { client, calls } = fakeClient({ register_push_token: answer });
      const registrar = createPushRegistrar({ port, client, ...base });
      const registering = registrar.register();
      await jest.advanceTimersByTimeAsync(10_000);
      const outcome = await registering;
      expect(outcome).toMatchObject({ kind: 'failed', error: { code } });
      state.tokenFails = true;
      const signingOut = registrar.unregister();
      await jest.advanceTimersByTimeAsync(0);
      await signingOut;
      expect(calls.map(({ name, args }) => ({ name, args }))).toContainEqual({
        name: 'unregister_push_token',
        args: { p_token: TOKEN },
      });
    } finally {
      jest.useRealTimers();
    }
  });

  it('keeps the whole sign-out inside 3 s when every unregister stalls', async () => {
    jest.useFakeTimers();
    try {
      const { port, emitToken } = fakePort();
      let registers = 0;
      const firstOkThenLost = () => {
        registers += 1;
        return Promise.resolve(
          registers === 1 ? { data: { registered: true }, error: null, status: 200 } : LOST,
        );
      };
      const hanging = () => new Promise<Answer>(() => undefined);
      const { client, calls } = fakeClient({
        register_push_token: firstOkThenLost,
        unregister_push_token: hanging,
      });
      const registrar = createPushRegistrar({ port, client, ...base });
      await registrar.register();
      registrar.watch();
      emitToken(NEW_TOKEN);
      await jest.advanceTimersByTimeAsync(0);
      let done = false;
      void registrar.unregister().then(() => {
        done = true;
      });
      await jest.advanceTimersByTimeAsync(2_999);
      expect(done).toBe(false);
      await jest.advanceTimersByTimeAsync(1);
      expect(done).toBe(true);
      const removals = calls.filter(({ name }) => name === 'unregister_push_token');
      expect(removals).toHaveLength(2);
      expect(removals.every(({ signal }) => signal.aborted)).toBe(true);
    } finally {
      jest.useRealTimers();
    }
  });
});

// Lane review (Sonnet, 15 Dec 2026): a registration still on its way when sign-out's 3 s end could land after
// the unregister, leaving the signed-out member's token on the phone. Sign-out now aborts it at once, so it
// settles as a fault on the way (it may have landed) and its token is unregistered inside the same 3 s.
describe('lane review: sign-out aborts a registration on its way', () => {
  it('aborts a slow registration at once and unregisters its token well inside 3 s', async () => {
    jest.useFakeTimers();
    try {
      const { port } = fakePort();
      const untilAborted = (signal: AbortSignal) =>
        new Promise<Answer>((resolve) => {
          signal.addEventListener('abort', () => {
            resolve({ data: null, error: { message: 'AbortError: Aborted' }, status: 0 });
          });
        });
      const { client, calls } = fakeClient({ register_push_token: untilAborted });
      const registrar = createPushRegistrar({ port, client, ...base });
      void registrar.register();
      await jest.advanceTimersByTimeAsync(0);
      expect(calls.map(({ name }) => name)).toEqual(['register_push_token']);
      let done = false;
      void registrar.unregister().then(() => {
        done = true;
      });
      await jest.advanceTimersByTimeAsync(0);
      expect(calls[0]?.signal.aborted).toBe(true);
      expect(done).toBe(true);
      expect(calls.map(({ name, args }) => ({ name, args }))).toContainEqual({
        name: 'unregister_push_token',
        args: { p_token: TOKEN },
      });
    } finally {
      jest.useRealTimers();
    }
  });
});
