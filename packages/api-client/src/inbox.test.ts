// The inbox's three calls (B25; 03 §4.8; 05 M43, §7.2, §8; 09 §2.6: every answer is parsed with @cousj/schemas
// before the app sees it): list_notifications for a page, mark_notifications_read for some rows or all of them,
// and get_unread_counts for the bell. Each is one call under the caller's abort signal and is settled as the
// first run's reads are (first-run-reads.ts): the parsed answer, the server's parsed error (invalid_input,
// not_found, account_inactive; 03 §1.3) or a fault on the way, never both; a malformed answer is the `unknown`
// error and keeps nothing the server sent.
import { describe, expect, it } from 'vitest';
import {
  createClient,
  getUnreadCounts,
  listNotifications,
  markNotificationsRead,
  type Database,
  type MarkNotificationsReadClient,
  type NotificationListClient,
  type UnreadCountsClient,
} from '../index.ts';

const rowId = '6f1c2a4e-8b3d-4f5a-9c7e-1d2b3a4c5e6f';
const olderId = 'a3b5c7d9-1e2f-4a6b-8c0d-2e4f6a8b0c1d';

const page = {
  notifications: [
    {
      id: rowId,
      type: 'request.created',
      ctx: { request_id: '2c4e6a8b-1d3f-4b5c-9d7e-8f0a1b2c3d4e' },
      deep_link: null,
      created_at: '2026-12-02T07:15:00+00:00',
      read_at: null,
    },
  ],
  has_more: false,
};

const parsedPage = {
  notifications: [
    {
      id: rowId,
      type: 'request.created',
      ctx: { request_id: '2c4e6a8b-1d3f-4b5c-9d7e-8f0a1b2c3d4e' },
      createdAt: '2026-12-02T07:15:00+00:00',
      readAt: null,
    },
  ],
  hasMore: false,
};

type Answer = () => Promise<{ data: unknown; error: unknown; status: number }>;

function rpcClient(answer: Answer) {
  const calls: { name: string; args: unknown; signal: AbortSignal }[] = [];
  const call = (name: string, args?: unknown) => ({
    abortSignal: (signal: AbortSignal) => {
      calls.push({ name, args, signal });
      return answer();
    },
  });
  const client: NotificationListClient & MarkNotificationsReadClient & UnreadCountsClient = {
    rpc: call,
  };
  return { client, calls };
}

const ok =
  (data: unknown): Answer =>
  () =>
    Promise.resolve({ data, error: null, status: 200 });
const failed =
  (error: unknown, status: number): Answer =>
  () =>
    Promise.resolve({ data: null, error, status });
const unknownError = { code: 'unknown', params: {}, hint: null };
const invalidLimit = {
  code: 'PT400',
  message: 'invalid_input',
  details: '{"field":"limit","rule":"range"}',
  hint: 'errors.invalid_input',
};
const inactive = {
  code: 'PT403',
  message: 'account_inactive',
  details: '{"reason":"deleting"}',
  hint: 'errors.account_inactive',
};
const accountInactive = {
  code: 'account_inactive',
  params: { reason: 'deleting' },
  hint: 'errors.account_inactive',
};

describe('listNotifications', () => {
  it('calls list_notifications() with no argument for the first page, and parses it', async () => {
    const { client, calls } = rpcClient(ok(page));
    const result = await listNotifications(client, {}, new AbortController().signal);
    expect(result).toEqual({ data: parsedPage, error: null });
    expect(calls.map(({ name, args }) => ({ name, args }))).toEqual([
      { name: 'list_notifications', args: {} },
    ]);
  });

  it('sends p_before for an older page and p_after for the newer rows, each with p_limit when given', async () => {
    const signal = new AbortController().signal;
    const { client, calls } = rpcClient(ok(page));
    await listNotifications(client, { before: olderId, limit: 20 }, signal);
    await listNotifications(client, { after: rowId }, signal);
    await listNotifications(client, { limit: 50 }, signal);
    expect(calls.map(({ args }) => args)).toEqual([
      { p_before: olderId, p_limit: 20 },
      { p_after: rowId },
      { p_limit: 50 },
    ]);
  });

  it("returns the server's error: invalid_input for a limit out of range, not_found for a cursor", async () => {
    const signal = new AbortController().signal;
    expect(
      await listNotifications(rpcClient(failed(invalidLimit, 400)).client, { limit: 51 }, signal),
    ).toEqual({
      data: null,
      error: {
        code: 'invalid_input',
        params: { field: 'limit', rule: 'range' },
        hint: 'errors.invalid_input',
      },
    });
    const notFound = {
      code: 'PT404',
      message: 'not_found',
      details: null,
      hint: 'errors.not_found',
    };
    expect(
      await listNotifications(rpcClient(failed(notFound, 404)).client, { before: olderId }, signal),
    ).toEqual({ data: null, error: { code: 'not_found', params: {}, hint: 'errors.not_found' } });
  });

  it('returns the unknown error on a malformed page, and an error wins beside a good page', async () => {
    const signal = new AbortController().signal;
    for (const data of [null, [], 'page', { notifications: [], has_more: 'no' }]) {
      expect(await listNotifications(rpcClient(ok(data)).client, {}, signal)).toEqual({
        data: null,
        error: unknownError,
      });
    }
    const result = await listNotifications(
      rpcClient(() =>
        Promise.resolve({
          data: page,
          error: { code: 'PGRST301', message: 'JWT expired' },
          status: 401,
        }),
      ).client,
      {},
      signal,
    );
    expect(result).toEqual({ data: null, error: unknownError });
  });

  it("passes the caller's abort signal to the call", async () => {
    const controller = new AbortController();
    const { client, calls } = rpcClient(ok(page));
    await listNotifications(client, {}, controller.signal);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.signal).toBe(controller.signal);
  });
});

describe('markNotificationsRead', () => {
  it('sends p_ids for the rows given, and parses the count', async () => {
    const { client, calls } = rpcClient(ok({ marked: 1 }));
    const result = await markNotificationsRead(client, [rowId], new AbortController().signal);
    expect(result).toEqual({ data: { marked: 1 }, error: null });
    expect(calls.map(({ name, args }) => ({ name, args }))).toEqual([
      { name: 'mark_notifications_read', args: { p_ids: [rowId] } },
    ]);
  });

  it('sends no p_ids for null, which marks every unread row (the inbox opening)', async () => {
    const { client, calls } = rpcClient(ok({ marked: 0 }));
    const result = await markNotificationsRead(client, null, new AbortController().signal);
    expect(result).toEqual({ data: { marked: 0 }, error: null });
    expect(calls.map(({ name, args }) => ({ name, args }))).toEqual([
      { name: 'mark_notifications_read', args: {} },
    ]);
  });

  it("returns the server's error, and the unknown error on a malformed answer", async () => {
    const signal = new AbortController().signal;
    const tooMany = {
      code: 'PT400',
      message: 'invalid_input',
      details: '{"field":"ids","rule":"length"}',
      hint: 'errors.invalid_input',
    };
    expect(
      await markNotificationsRead(rpcClient(failed(tooMany, 400)).client, [rowId], signal),
    ).toEqual({
      data: null,
      error: {
        code: 'invalid_input',
        params: { field: 'ids', rule: 'length' },
        hint: 'errors.invalid_input',
      },
    });
    for (const data of [null, {}, { marked: -1 }, { marked: '1' }]) {
      expect(await markNotificationsRead(rpcClient(ok(data)).client, null, signal)).toEqual({
        data: null,
        error: unknownError,
      });
    }
  });

  it("passes the caller's abort signal to the call", async () => {
    const controller = new AbortController();
    const { client, calls } = rpcClient(ok({ marked: 0 }));
    await markNotificationsRead(client, [rowId], controller.signal);
    expect(calls[0]?.signal).toBe(controller.signal);
  });
});

describe('getUnreadCounts', () => {
  it('calls get_unread_counts() once, with no argument, and keeps the keys it knows', async () => {
    const { client, calls } = rpcClient(ok({ notifications: 3, chats: 2 }));
    const result = await getUnreadCounts(client, new AbortController().signal);
    expect(result).toEqual({ data: { notifications: 3 }, error: null });
    expect(calls.map(({ name, args }) => ({ name, args }))).toEqual([
      { name: 'get_unread_counts', args: undefined },
    ]);
  });

  it("returns the server's error, such as account_inactive for a member being deleted", async () => {
    expect(
      await getUnreadCounts(rpcClient(failed(inactive, 403)).client, new AbortController().signal),
    ).toEqual({ data: null, error: accountInactive });
  });

  it('returns the unknown error on a malformed answer', async () => {
    const signal = new AbortController().signal;
    for (const data of [null, {}, { notifications: -1 }, { notifications: 1.5 }, 3]) {
      expect(await getUnreadCounts(rpcClient(ok(data)).client, signal)).toEqual({
        data: null,
        error: unknownError,
      });
    }
  });

  it("passes the caller's abort signal to the call", async () => {
    const controller = new AbortController();
    const { client, calls } = rpcClient(ok({ notifications: 0 }));
    await getUnreadCounts(client, controller.signal);
    expect(calls[0]?.signal).toBe(controller.signal);
  });
});

describe('the typed client', () => {
  it('fits the three callers as it is (checked by tsc)', () => {
    const client = createClient<Database>('http://127.0.0.1:54321', 'publishable-key-placeholder', {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const lister: NotificationListClient = client;
    const marker: MarkNotificationsReadClient = client;
    const counter: UnreadCountsClient = client;
    expect(lister).toBe(client);
    expect(marker).toBe(client);
    expect(counter).toBe(client);
  });
});

// The real client, with a fetch that answers: what supabase-js really sends and hands back.
type Fetch = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

function realClient(fetch: Fetch) {
  return createClient<Database>('http://127.0.0.1:54321', 'publishable-key-placeholder', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch },
  });
}

describe('through the real client', () => {
  it('posts each call to its RPC with the arguments as the body, and parses the JSON answer', async () => {
    const sent: { url: string; body: unknown }[] = [];
    const answers: Record<string, unknown> = {
      list_notifications: page,
      mark_notifications_read: { marked: 1 },
      get_unread_counts: { notifications: 1 },
    };
    const fetch: Fetch = (input, init) => {
      const url = input instanceof Request ? input.url : String(input);
      const name = url.split('/rpc/')[1] ?? '';
      sent.push({
        url: name,
        body: JSON.parse(typeof init?.body === 'string' ? init.body : 'null'),
      });
      return Promise.resolve(
        new Response(JSON.stringify(answers[name]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    };
    const client = realClient(fetch);
    const signal = new AbortController().signal;
    expect(await listNotifications(client, { before: olderId, limit: 10 }, signal)).toEqual({
      data: parsedPage,
      error: null,
    });
    expect(await markNotificationsRead(client, null, signal)).toEqual({
      data: { marked: 1 },
      error: null,
    });
    expect(await getUnreadCounts(client, signal)).toEqual({
      data: { notifications: 1 },
      error: null,
    });
    expect(sent).toEqual([
      { url: 'list_notifications', body: { p_before: olderId, p_limit: 10 } },
      { url: 'mark_notifications_read', body: {} },
      { url: 'get_unread_counts', body: {} },
    ]);
  });

  it('is network when the fetch fails before any answer', async () => {
    const offline: Fetch = () => Promise.reject(new TypeError('Network request failed'));
    expect(await getUnreadCounts(realClient(offline), new AbortController().signal)).toEqual({
      data: null,
      error: { code: 'network', params: {}, hint: null, status: 0 },
    });
  });
});
