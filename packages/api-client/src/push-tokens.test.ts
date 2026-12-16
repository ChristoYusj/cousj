// The push token writes (B25; 03 §4.1; 05 §10.2 and Sign-out; 09 §2.6: every answer is parsed with
// @cousj/schemas before the app sees it): register_push_token(token, platform, app version) and
// unregister_push_token(token). Each is one call under the caller's abort signal and returns what the other
// writes return (first-run-reads.ts, the same settle): the parsed answer, or the server's parsed error
// (rpc-matrix.yaml's rule codes: invalid_input, rate_limited, account_inactive), or a fault on the way (timeout,
// network, edge_blocked), never both. An error wins beside a good answer; a malformed answer is `unknown`.
// The tokens are fixtures in the Expo format the server checks, never a real device's.
import { describe, expect, it } from 'vitest';
import {
  createClient,
  registerPushToken,
  unregisterPushToken,
  type Database,
  type PushRegistrationClient,
  type PushUnregistrationClient,
  type RpcResult,
} from '../index.ts';

type Client = PushRegistrationClient & PushUnregistrationClient;
type Answer = () => Promise<{ data: unknown; error: unknown; status: number }>;

const TOKEN = 'ExponentPushToken[fixture-0001]';

/** One write, with what it sends, a good answer as the migration builds it, and how the server refuses it. */
interface Write {
  name: string;
  write: (client: Client, signal: AbortSignal) => Promise<RpcResult<unknown>>;
  args: Record<string, unknown>;
  answer: Record<string, unknown>;
  parsed: Record<string, unknown>;
  malformed: unknown[];
  refused: { field: string; rule: string };
}

const writes: Write[] = [
  {
    name: 'register_push_token',
    write: (client, signal) =>
      registerPushToken(client, { token: TOKEN, platform: 'android', appVersion: '1.0.0' }, signal),
    args: { p_token: TOKEN, p_platform: 'android', p_app_version: '1.0.0' },
    answer: { registered: true },
    parsed: { registered: true },
    malformed: [null, [], 'ok', { registered: false }, {}],
    refused: { field: 'token', rule: 'format' },
  },
  {
    name: 'unregister_push_token',
    write: (client, signal) => unregisterPushToken(client, TOKEN, signal),
    args: { p_token: TOKEN },
    answer: { removed: true },
    parsed: { removed: true },
    malformed: [null, [], 'ok', { removed: 'yes' }, {}],
    refused: { field: 'token', rule: 'format' },
  },
];

function rpcClient(answer: Answer) {
  const calls: { name: string; args: unknown; signal: AbortSignal }[] = [];
  const call = (name: string, args?: unknown) => ({
    abortSignal: (signal: AbortSignal) => {
      calls.push({ name, args, signal });
      return answer();
    },
  });
  const client: Client = { rpc: call };
  return { client, calls };
}

const ok =
  (data: unknown): Answer =>
  () =>
    Promise.resolve({ data, error: null, status: 200 });
const raised = (code: string, status: number, params: object, data: unknown = null): Answer => {
  const error = { code: `PT${String(status)}`, message: code, details: JSON.stringify(params) };
  return () => Promise.resolve({ data, error: { ...error, hint: `errors.${code}` }, status });
};
const unknownError = { code: 'unknown', params: {}, hint: null };
const invalidInput = (params: object) => ({
  code: 'invalid_input',
  params,
  hint: 'errors.invalid_input',
});

// The real client, with a fetch that plays the server or a fault: what supabase-js really sends and hands back.
type Fetch = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

function realClient(fetch: Fetch) {
  return createClient<Database>('http://127.0.0.1:54321', 'publishable-key-placeholder', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch },
  });
}

const respond =
  (body: string, status: number, type: string): Fetch =>
  () =>
    Promise.resolve(new Response(body, { status, headers: { 'Content-Type': type } }));

describe.each(writes)('$name', (w) => {
  it("sends its arguments once, under the caller's signal, and parses the answer", async () => {
    const controller = new AbortController();
    const { client, calls } = rpcClient(ok(w.answer));
    expect(await w.write(client, controller.signal)).toEqual({ data: w.parsed, error: null });
    expect(calls.map(({ name, args }) => ({ name, args }))).toEqual([
      { name: w.name, args: w.args },
    ]);
    expect(calls[0]?.signal).toBe(controller.signal);
  });

  it("returns the server's invalid_input with its values", async () => {
    const signal = new AbortController().signal;
    expect(
      await w.write(rpcClient(raised('invalid_input', 400, w.refused)).client, signal),
    ).toEqual({ data: null, error: invalidInput(w.refused) });
  });

  it('returns the unknown error on a malformed answer, and an error wins beside a good answer', async () => {
    const signal = new AbortController().signal;
    for (const data of w.malformed) {
      expect(await w.write(rpcClient(ok(data)).client, signal)).toEqual({
        data: null,
        error: unknownError,
      });
    }
    const both = raised('invalid_input', 400, w.refused, w.answer);
    expect(await w.write(rpcClient(both).client, signal)).toEqual({
      data: null,
      error: invalidInput(w.refused),
    });
  });

  it('goes through the real client as one POST of its arguments, and parses the answer', async () => {
    const sent: { path: string; method: string | undefined; body: unknown }[] = [];
    const server: Fetch = (input, init) => {
      const url = input instanceof Request ? input.url : input.toString();
      const raw = init?.body;
      const body = typeof raw === 'string' ? (JSON.parse(raw) as unknown) : null;
      sent.push({ path: new URL(url).pathname, method: init?.method, body });
      return respond(JSON.stringify(w.answer), 200, 'application/json')(input, init);
    };
    expect(await w.write(realClient(server), new AbortController().signal)).toEqual({
      data: w.parsed,
      error: null,
    });
    expect(sent).toEqual([{ path: `/rest/v1/rpc/${w.name}`, method: 'POST', body: w.args }]);
  });

  it('is timeout, network or edge_blocked on a fault on the way, through the real client', async () => {
    const controller = new AbortController();
    let started: () => void = () => undefined;
    const sent = new Promise<void>((resolve) => {
      started = resolve;
    });
    // A fetch that never answers until the caller's time limit ends it, as a stalled server does.
    const hanging: Fetch = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('This operation was aborted', 'AbortError'));
        });
        started();
      });
    const pending = w.write(realClient(hanging), controller.signal);
    await sent;
    controller.abort();
    expect(await pending).toEqual({
      data: null,
      error: { code: 'timeout', params: {}, hint: null, status: 0 },
    });

    const signal = new AbortController().signal;
    const offline: Fetch = () => Promise.reject(new TypeError('Network request failed'));
    expect(await w.write(realClient(offline), signal)).toEqual({
      data: null,
      error: { code: 'network', params: {}, hint: null, status: 0 },
    });
    const block = '{"code":"edge_blocked","support_id":"a1b2-c3d4"}';
    expect(await w.write(realClient(respond(block, 403, 'application/json')), signal)).toEqual({
      data: null,
      error: { code: 'edge_blocked', params: { supportId: 'a1b2-c3d4' }, hint: null, status: 403 },
    });
  });
});

describe('registerPushToken', () => {
  it('sends the platform and the app version as given, for iOS too', async () => {
    const { client, calls } = rpcClient(ok({ registered: true }));
    const signal = new AbortController().signal;
    await registerPushToken(
      client,
      { token: TOKEN, platform: 'ios', appVersion: '2.3.14' },
      signal,
    );
    expect(calls[0]?.args).toEqual({ p_token: TOKEN, p_platform: 'ios', p_app_version: '2.3.14' });
  });

  it('returns rate_limited with its limit and wait, and account_inactive for a member being deleted', async () => {
    const signal = new AbortController().signal;
    const limit = { limit: 10, retry_after_s: 3600 };
    expect(
      await registerPushToken(
        rpcClient(raised('rate_limited', 429, limit)).client,
        { token: TOKEN, platform: 'android', appVersion: '1.0.0' },
        signal,
      ),
    ).toEqual({
      data: null,
      error: { code: 'rate_limited', params: limit, hint: 'errors.rate_limited' },
    });
    const reason = { reason: 'deleting' };
    expect(
      await registerPushToken(
        rpcClient(raised('account_inactive', 403, reason)).client,
        { token: TOKEN, platform: 'android', appVersion: '1.0.0' },
        signal,
      ),
    ).toEqual({
      data: null,
      error: { code: 'account_inactive', params: reason, hint: 'errors.account_inactive' },
    });
  });
});

describe('unregisterPushToken', () => {
  it("reads removed: false as an answer, not a fault: another member's token or one already gone", async () => {
    const { client } = rpcClient(ok({ removed: false }));
    expect(await unregisterPushToken(client, TOKEN, new AbortController().signal)).toEqual({
      data: { removed: false },
      error: null,
    });
  });
});
