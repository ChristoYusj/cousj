// B93 (X7-4; 05 M65, §4.5): the M65 calls and the member feature flags. Each is one call under the caller's abort
// signal, settled as the other reads are (first-run-reads.ts): the parsed answer, the server's parsed error or a
// fault on the way, never both; a malformed answer is the `unknown` error.
import { describe, expect, it } from 'vitest';
import {
  createClient,
  getMemberFlags,
  getNotificationPreferences,
  setNotificationPreferences,
  type Database,
  type MemberFlagsClient,
  type NotificationPreferencesClient,
  type SetNotificationPreferencesClient,
} from '../index.ts';

type Answer = () => Promise<{ data: unknown; error: unknown; status: number }>;

const switches = {
  requests: true,
  trip_changes: true,
  reminders: false,
  messages: true,
  saved_rides: true,
  wallet: true,
};
const parsed = {
  requests: true,
  tripChanges: true,
  reminders: false,
  messages: true,
  savedRides: true,
  wallet: true,
};
const ok =
  (data: unknown): Answer =>
  () =>
    Promise.resolve({ data, error: null, status: 200 });
const failed =
  (error: unknown, status: number): Answer =>
  () =>
    Promise.resolve({ data: null, error, status });

function rpcClient(answer: Answer) {
  const calls: { name: string; args: unknown }[] = [];
  const client: NotificationPreferencesClient & SetNotificationPreferencesClient = {
    rpc: (name: string, args?: unknown) => ({
      abortSignal: () => {
        calls.push({ name, args });
        return answer();
      },
    }),
  };
  return { client, calls };
}

describe('getNotificationPreferences', () => {
  it('calls get_notification_preferences() and parses the six switches', async () => {
    const { client, calls } = rpcClient(ok(switches));
    expect(await getNotificationPreferences(client, new AbortController().signal)).toEqual({
      data: parsed,
      error: null,
    });
    expect(calls).toEqual([{ name: 'get_notification_preferences', args: undefined }]);
  });

  it('is the unknown error on a malformed answer', async () => {
    const { client } = rpcClient(ok({ ...switches, wallet: 'yes' }));
    const result = await getNotificationPreferences(client, new AbortController().signal);
    expect(result.data).toBeNull();
    expect(result.error?.code).toBe('unknown');
  });
});

describe('setNotificationPreferences', () => {
  it('sends only the switches given, under their parameter names, and parses the answer', async () => {
    const { client, calls } = rpcClient(ok(switches));
    const signal = new AbortController().signal;
    expect(await setNotificationPreferences(client, { reminders: false }, signal)).toEqual({
      data: parsed,
      error: null,
    });
    await setNotificationPreferences(
      client,
      { requests: true, tripChanges: false, messages: true, savedRides: false, wallet: true },
      signal,
    );
    expect(calls.map(({ args }) => args)).toEqual([
      { p_reminders: false },
      {
        p_requests: true,
        p_trip_changes: false,
        p_messages: true,
        p_saved_rides: false,
        p_wallet: true,
      },
    ]);
    expect(calls.every(({ name }) => name === 'set_notification_preferences')).toBe(true);
  });

  it("returns the server's not_available while the flag is off", async () => {
    const notAvailable = {
      code: 'PT400',
      message: 'invalid_input',
      details: '{"field":"notification_preferences","rule":"not_available"}',
      hint: 'errors.invalid_input',
    };
    const { client } = rpcClient(failed(notAvailable, 400));
    expect(
      await setNotificationPreferences(client, { messages: false }, new AbortController().signal),
    ).toEqual({
      data: null,
      error: {
        code: 'invalid_input',
        params: { field: 'notification_preferences', rule: 'not_available' },
        hint: 'errors.invalid_input',
      },
    });
  });
});

describe('getMemberFlags', () => {
  function tableClient(answer: Answer) {
    const calls: unknown[][] = [];
    const client: MemberFlagsClient = {
      from: (table) => ({
        select: (columns) => ({
          like: (column, pattern) => ({
            abortSignal: () => {
              calls.push([table, columns, column, pattern]);
              return answer();
            },
          }),
        }),
      }),
    };
    return { client, calls };
  }

  it("reads the features.* rows of app_settings (the member's rows, 02 §6.11.8) and parses them", async () => {
    const { client, calls } = tableClient(
      ok([
        { key: 'features.notification_preferences', value: true },
        { key: 'features.group_chat', value: false },
      ]),
    );
    expect(await getMemberFlags(client, new AbortController().signal)).toEqual({
      data: { notification_preferences: true, group_chat: false },
      error: null,
    });
    expect(calls).toEqual([['app_settings', 'key, value', 'key', 'features.%']]);
  });

  it('is the unknown error on a malformed answer', async () => {
    const { client } = tableClient(ok({ key: 'features.x', value: true }));
    expect((await getMemberFlags(client, new AbortController().signal)).error?.code).toBe(
      'unknown',
    );
  });
});

describe('the typed client', () => {
  it('fits every call as it is (checked by tsc)', () => {
    const client = createClient<Database>('http://127.0.0.1:54321', 'publishable-key-placeholder', {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const parts: [
      NotificationPreferencesClient,
      SetNotificationPreferencesClient,
      MemberFlagsClient,
    ] = [client, client, client];
    expect(parts).toHaveLength(3);
  });

  it('GETs only the key and value of the features.* rows (never updated_by or reason)', async () => {
    const urls: string[] = [];
    const fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      urls.push(`${init?.method ?? 'GET'} ${input instanceof Request ? input.url : String(input)}`);
      return Promise.resolve(
        new Response(JSON.stringify([{ key: 'features.wallet', value: false }]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    };
    const client = createClient<Database>('http://127.0.0.1:54321', 'publishable-key-placeholder', {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch },
    });
    expect(await getMemberFlags(client, new AbortController().signal)).toEqual({
      data: { wallet: false },
      error: null,
    });
    expect(urls).toEqual([
      'GET http://127.0.0.1:54321/rest/v1/app_settings?select=key%2Cvalue&key=like.features.%25',
    ]);
  });
});
