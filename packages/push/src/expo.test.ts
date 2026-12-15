// ExpoPushProvider against the fake Expo Push server (design 01 AR-8, §10.1; B13b): the configured URL only,
// the access token as a bearer token, Expo's request and answer shapes, and which failures are retryable.
// The server is called in memory through an injected fetch. Fictitious tokens only.
import { describe, expect, it } from 'vitest';
import {
  createFakeExpoServer,
  ExpoPushProvider,
  FakePushProvider,
  PushSendError,
  type FakeExpoOptions,
  type PushMessage,
} from './index.ts';

const BASE = 'http://push.test/--/api/v2';
const ACCESS = 'b13b-fictitious-expo-access-token';
const message = (name: string): PushMessage => ({
  to: `ExponentPushToken[b13b-${name}]`,
  body: 'You have a new ride request',
  data: { type: 'request.created', id: name },
  priority: 'high',
});

function provider(options: FakeExpoOptions = {}, accessToken = ACCESS) {
  const server = createFakeExpoServer({ accessToken: ACCESS, ...options });
  const urls: string[] = [];
  const expo = new ExpoPushProvider({
    url: `${BASE}/`,
    accessToken,
    fetch: (input, init) => {
      const request = new Request(input, init);
      urls.push(request.url);
      return server.handle(request);
    },
  });
  return { server, urls, expo };
}

async function failure(promise: Promise<unknown>): Promise<[string, boolean]> {
  const error: unknown = await promise.then(
    () => undefined,
    (thrown: unknown) => thrown,
  );
  expect(error).toBeInstanceOf(PushSendError);
  const { code, retryable } = error as PushSendError;
  return [code, retryable];
}

describe('ExpoPushProvider (01 §10.1)', () => {
  it('sends to <url>/push/send with the bearer token and returns a ticket per message', async () => {
    const { server, urls, expo } = provider();
    const tickets = await expo.send([message('a'), message('b')]);
    expect(urls).toEqual([`${BASE}/push/send`]);
    expect(tickets.map((ticket) => ticket.status)).toEqual(['ok', 'ok']);
    expect(server.deliveries.map((delivery) => delivery.message)).toEqual([
      message('a'),
      message('b'),
    ]);
  });

  it("passes the Android channel on as Expo's channelId (05 §10.2; B34)", async () => {
    const { server, expo } = provider();
    const filed: PushMessage = { ...message('c'), channelId: 'requests' };
    await expo.send([filed]);
    expect(server.deliveries.map((delivery) => delivery.message)).toEqual([filed]);
  });

  it('is refused without the access token when the server asks for one (enhanced push security)', async () => {
    const { expo } = provider({}, '');
    expect(await failure(expo.send([message('a')]))).toEqual(['http_401', false]);
  });

  it('retries 429, 5xx, a lost or malformed answer and a network error; not another 4xx', async () => {
    for (const [verdict, expected] of [
      [{ kind: 'http', status: 429 }, ['http_429', true]],
      [{ kind: 'http', status: 503 }, ['http_503', true]],
      [{ kind: 'http', status: 500 }, ['http_500', true]],
      [{ kind: 'http', status: 400 }, ['http_400', false]],
      [{ kind: 'lost' }, ['network', true]],
    ] as const) {
      const { expo } = provider({ decide: () => verdict });
      expect(await failure(expo.send([message('a')]))).toEqual(expected);
    }
    const offline = new ExpoPushProvider({
      url: BASE,
      fetch: () => Promise.reject(new TypeError('fetch failed')),
    });
    expect(await failure(offline.send([message('a')]))).toEqual(['network', true]);
    const odd = new ExpoPushProvider({
      url: BASE,
      fetch: () => Promise.resolve(new Response(JSON.stringify({ data: [] }))),
    });
    expect(await failure(odd.send([message('a')]))).toEqual(['malformed_response', true]);
  });

  it('gives error tickets for a partial failure and for a dead token, in order', async () => {
    const { server, expo } = provider({
      deadTokens: [message('dead').to],
      decide: () => ({ kind: 'tickets', errors: new Map([[1, 'MessageRateExceeded']]) }),
    });
    const tickets = await expo.send([message('a'), message('busy'), message('dead')]);
    expect(
      tickets.map((ticket) => (ticket.status === 'ok' ? 'ok' : ticket.details?.error)),
    ).toEqual(['ok', 'MessageRateExceeded', 'DeviceNotRegistered']);
    expect(server.deliveries).toHaveLength(1);
  });

  it('refuses more than 100 messages or 1,000 receipt ids without a request', async () => {
    const { urls, expo } = provider();
    const many = Array.from({ length: 101 }, (_, index) => message(String(index)));
    expect(await failure(expo.send(many))).toEqual(['batch_too_large', false]);
    const ids = Array.from({ length: 1001 }, (_, index) => String(index));
    expect(await failure(expo.receipts(ids))).toEqual(['batch_too_large', false]);
    expect(await expo.send([])).toEqual([]);
    expect(await expo.receipts([])).toEqual({});
    expect(urls).toEqual([]);
  });

  it('reads receipts from <url>/push/getReceipts: DeviceNotRegistered for a token Expo dropped', async () => {
    const { server, urls, expo } = provider();
    const tickets = await expo.send([message('a'), message('b')]);
    const ids = tickets.flatMap((ticket) => (ticket.status === 'ok' ? [ticket.id] : []));
    server.deadTokens.add(message('b').to);
    const receipts = await expo.receipts([...ids, 'unknown-ticket']);
    expect(urls.at(-1)).toBe(`${BASE}/push/getReceipts`);
    expect(receipts).toEqual({
      [ids[0] ?? '']: { status: 'ok' },
      [ids[1] ?? '']: { status: 'error', details: { error: 'DeviceNotRegistered' } },
    });
  });

  it('takes an http(s) URL only and names no host of its own', () => {
    expect(() => new ExpoPushProvider({ url: 'not a url' })).toThrow(/not a URL/);
    expect(() => new ExpoPushProvider({ url: 'ftp://push.test' })).toThrow(/http\(s\)/);
  });

  // Round 1, /code-review high (B13b): 01 §4 row 6 (HTTPS 443) and 08 A04 (TLS everywhere).
  it('takes plain http only for a loopback, the local fake or a .test host: the token never goes in cleartext', () => {
    for (const url of [
      'http://exp.host/--/api/v2',
      'http://push.example.com/--/api/v2',
      'http://10.0.0.5/--/api/v2',
      'http://test/--/api/v2',
      'http://push.test.example.com/--/api/v2',
    ]) {
      expect(() => new ExpoPushProvider({ url }), url).toThrow(/https/);
    }
    for (const url of [
      'https://exp.host/--/api/v2',
      'http://127.0.0.1:8080/--/api/v2',
      'http://localhost:8080/--/api/v2',
      'http://[::1]:8080/--/api/v2',
      'http://host.docker.internal:8080/--/api/v2',
      'http://push.test/--/api/v2',
    ]) {
      expect(() => new ExpoPushProvider({ url }), url).not.toThrow();
    }
  });
});

describe('the fake Expo Push server (B13b)', () => {
  it('validates the request like Expo: POST, at most 100 Expo tokens with a body', async () => {
    const server = createFakeExpoServer();
    const send = (body: unknown, method = 'POST') =>
      server.handle(
        new Request(`${BASE}/push/send`, {
          method,
          ...(method === 'POST' ? { body: JSON.stringify(body) } : {}),
        }),
      );
    expect((await send([message('a')], 'GET')).status).toBe(405);
    expect((await send([])).status).toBe(400);
    expect((await send([{ ...message('a'), to: 'not-a-token' }])).status).toBe(400);
    expect((await send(Array.from({ length: 101 }, () => message('a')))).status).toBe(400);
    expect((await send([message('a')])).status).toBe(200);
    expect(server.sendRequests()).toBe(1);
  });

  // Round 1, /code-review high (B13b): the same token form as register_push_token (B13a), up to 200 characters.
  it('takes every token register_push_token accepts: up to 200 characters inside the brackets', async () => {
    const server = createFakeExpoServer();
    const send = (to: string) =>
      server.handle(
        new Request(`${BASE}/push/send`, {
          method: 'POST',
          body: JSON.stringify([{ ...message('a'), to }]),
        }),
      );
    expect((await send(`ExponentPushToken[${'a'.repeat(200)}]`)).status).toBe(200);
    expect((await send(`ExpoPushToken[${'b'.repeat(150)}]`)).status).toBe(200);
    expect((await send(`ExponentPushToken[${'a'.repeat(201)}]`)).status).toBe(400);
  });
});

describe('FakePushProvider (01 §10.1: what CI uses)', () => {
  it('accepts, fails a whole send on demand and gives dead-token tickets and receipts', async () => {
    const fake = new FakePushProvider();
    fake.deadTokens.add(message('dead').to);
    fake.failNext.push(new PushSendError('http_503', true));
    expect(await failure(fake.send([message('a')]))).toEqual(['http_503', true]);
    const tickets = await fake.send([message('a'), message('dead')]);
    expect(tickets[1]).toEqual({ status: 'error', details: { error: 'DeviceNotRegistered' } });
    const id = tickets[0]?.status === 'ok' ? tickets[0].id : '';
    fake.receiptErrors.set(id, 'MessageRateExceeded');
    expect(await fake.receipts([id])).toEqual({
      [id]: { status: 'error', details: { error: 'MessageRateExceeded' } },
    });
    expect(fake.accepted).toHaveLength(1);
  });
});
