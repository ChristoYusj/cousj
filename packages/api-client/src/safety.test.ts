// B39's typed report and block calls (03 §4.9; 05 M62, M63; 09 §2.6): createReport, listMyReports, blockUser and
// unblockUser. Each is one call under the caller's abort signal; its answer is parsed with @cousj/schemas, and an
// answer for another member than the one sent is a malformed answer. The note, keys and ids are never logged.
import { describe, expect, it } from 'vitest';
import {
  blockUser,
  createReport,
  getBlockEffects,
  listBlockedUsers,
  listMyReports,
  unblockUser,
  type SafetyClient,
} from '../index.ts';

type Answer = () => Promise<{ data: unknown; error: unknown; status: number }>;

const REPORT = '7a1d0c3e-5b2f-4c1a-9e8d-1f2a3b4c5d6e';
const MEMBER = '9f8e7d6c-5b4a-4f3e-8d2c-1b0a9f8e7d6c';
const RETRY_ID = '4d5e6f7a-8b9c-4d0e-9f1a-3b4c5d6e7f8a';
const MALFORMED = { code: 'unknown', params: {}, hint: null };

function rpcClient(answer: Answer) {
  const sent: { name: string; args: unknown; signal: AbortSignal }[] = [];
  const client: SafetyClient = {
    rpc: (name: string, args?: unknown) => ({
      abortSignal: (signal: AbortSignal) => {
        sent.push({ name, args, signal });
        return answer();
      },
    }),
  };
  return { client, sent };
}

const ok =
  (data: unknown): Answer =>
  () =>
    Promise.resolve({ data, error: null, status: 200 });
const refused =
  (code: string, status: number, params: Record<string, unknown>): Answer =>
  () =>
    Promise.resolve({
      data: null,
      error: {
        code: `PT${String(status)}`,
        message: code,
        details: JSON.stringify(params),
        hint: null,
      },
      status,
    });

describe('createReport', () => {
  const answer = { report_id: REPORT };

  it('sends the target, category, source, note, the yes to the thread and the key', async () => {
    const { client, sent } = rpcClient(ok(answer));
    const signal = new AbortController().signal;
    const result = await createReport(
      client,
      {
        targetKind: 'member',
        targetId: MEMBER,
        category: 'harassment',
        source: 'profile',
        note: '  He kept messaging me.  ',
        includeConversation: true,
        clientRequestId: RETRY_ID,
      },
      signal,
    );
    expect(sent).toEqual([
      {
        name: 'create_report',
        args: {
          p_target_kind: 'member',
          p_target_id: MEMBER,
          p_category: 'harassment',
          p_source: 'profile',
          p_note: 'He kept messaging me.',
          p_include_conversation: true,
          p_client_request_id: RETRY_ID,
        },
        signal,
      },
    ]);
    expect(result).toEqual({ data: { reportId: REPORT }, error: null });
  });

  it('sends no note when it is empty or only spaces, and no yes to the thread by default', async () => {
    for (const note of [undefined, '', '   ']) {
      const { client, sent } = rpcClient(ok(answer));
      await createReport(
        client,
        {
          targetKind: 'message',
          targetId: '1234',
          category: 'spam',
          source: 'chat',
          note,
          clientRequestId: RETRY_ID,
        },
        new AbortController().signal,
      );
      expect(sent[0]?.args).toEqual({
        p_target_kind: 'message',
        p_target_id: '1234',
        p_category: 'spam',
        p_source: 'chat',
        p_note: null,
        p_include_conversation: false,
        p_client_request_id: RETRY_ID,
      });
    }
  });

  it('keeps the parsed error, the daily limit among them', async () => {
    const result = await createReport(
      rpcClient(refused('rate_limited', 429, { retry_after_s: 600 })).client,
      {
        targetKind: 'trip',
        targetId: MEMBER,
        category: 'unsafe_driving',
        source: 'trip',
        clientRequestId: RETRY_ID,
      },
      new AbortController().signal,
    );
    expect(result.error).toMatchObject({ code: 'rate_limited', params: { retry_after_s: 600 } });
  });

  it('is a malformed answer when the server answers something else', async () => {
    const result = await createReport(
      rpcClient(ok({ report_id: 'x' })).client,
      {
        targetKind: 'trip',
        targetId: MEMBER,
        category: 'other',
        source: 'trip',
        clientRequestId: RETRY_ID,
      },
      new AbortController().signal,
    );
    expect(result).toEqual({ data: null, error: MALFORMED });
  });
});

describe('listMyReports', () => {
  const row = {
    id: REPORT,
    target_kind: 'trip',
    category: 'unsafe_driving',
    source: 'trip',
    status: 'in_review',
    created_at: '2026-12-17T10:00:00+00:00',
    closed_at: null,
  };

  it('calls with no arguments and parses the rows', async () => {
    const { client, sent } = rpcClient(ok([row]));
    const signal = new AbortController().signal;
    const result = await listMyReports(client, signal);
    expect(sent).toEqual([{ name: 'list_my_reports', args: undefined, signal }]);
    expect(result).toEqual({
      data: [
        {
          id: REPORT,
          targetKind: 'trip',
          category: 'unsafe_driving',
          source: 'trip',
          status: 'in_review',
          createdAt: '2026-12-17T10:00:00+00:00',
          closedAt: null,
        },
      ],
      error: null,
    });
  });

  it('reads an empty list', async () => {
    const result = await listMyReports(rpcClient(ok([])).client, new AbortController().signal);
    expect(result).toEqual({ data: [], error: null });
  });

  it('is a malformed answer when a row is bad, and keeps the account_inactive error', async () => {
    expect(
      await listMyReports(
        rpcClient(ok([{ ...row, status: 'x' }])).client,
        new AbortController().signal,
      ),
    ).toEqual({ data: null, error: MALFORMED });
    const refusedResult = await listMyReports(
      rpcClient(refused('account_inactive', 403, {})).client,
      new AbortController().signal,
    );
    expect(refusedResult.error).toMatchObject({ code: 'account_inactive' });
  });
});

describe('blockUser', () => {
  const answer = { blocked: true, cancelled_bookings: 1, cancelled_requests: 2 };

  it('sends the member and the key, and reads what the block ended', async () => {
    const { client, sent } = rpcClient(ok(answer));
    const signal = new AbortController().signal;
    const result = await blockUser(client, { userId: MEMBER, clientRequestId: RETRY_ID }, signal);
    expect(sent).toEqual([
      { name: 'block_user', args: { p_user_id: MEMBER, p_client_request_id: RETRY_ID }, signal },
    ]);
    expect(result).toEqual({
      data: { blocked: true, cancelledBookings: 1, cancelledRequests: 2 },
      error: null,
    });
  });

  it('keeps the parsed error and refuses a malformed answer', async () => {
    const input = { userId: MEMBER, clientRequestId: RETRY_ID };
    const signal = new AbortController().signal;
    const limited = await blockUser(
      rpcClient(refused('rate_limited', 429, { retry_after_s: 60 })).client,
      input,
      signal,
    );
    expect(limited.error).toMatchObject({ code: 'rate_limited' });
    const bad = await blockUser(rpcClient(ok({ blocked: false })).client, input, signal);
    expect(bad).toEqual({ data: null, error: MALFORMED });
  });
});

describe('unblockUser', () => {
  it('sends the member and reads the answer', async () => {
    const { client, sent } = rpcClient(ok({ unblocked: true }));
    const signal = new AbortController().signal;
    const result = await unblockUser(client, MEMBER, signal);
    expect(sent).toEqual([{ name: 'unblock_user', args: { p_user_id: MEMBER }, signal }]);
    expect(result).toEqual({ data: { unblocked: true }, error: null });
  });

  it('keeps the parsed error and refuses a malformed answer', async () => {
    const signal = new AbortController().signal;
    const failed = await unblockUser(
      rpcClient(refused('account_inactive', 403, {})).client,
      MEMBER,
      signal,
    );
    expect(failed.error).toMatchObject({ code: 'account_inactive' });
    expect(await unblockUser(rpcClient(ok({})).client, MEMBER, signal)).toEqual({
      data: null,
      error: MALFORMED,
    });
  });
});

describe('getBlockEffects', () => {
  const booking = {
    trip_id: REPORT,
    departure_at: '2026-12-18T06:30:00+00:00',
    direction: 'to_campus',
    campus_short_name: 'CST',
  };

  it('sends the member and reads the shared trips a block would cancel', async () => {
    const { client, sent } = rpcClient(ok({ bookings: [booking] }));
    const signal = new AbortController().signal;
    const result = await getBlockEffects(client, MEMBER, signal);
    expect(sent).toEqual([{ name: 'get_block_effects', args: { p_user_id: MEMBER }, signal }]);
    expect(result).toEqual({
      data: [
        {
          tripId: REPORT,
          departureAt: '2026-12-18T06:30:00+00:00',
          direction: 'to_campus',
          campusShortName: 'CST',
        },
      ],
      error: null,
    });
  });

  it('keeps the parsed error and refuses a malformed answer', async () => {
    const signal = new AbortController().signal;
    const failed = await getBlockEffects(
      rpcClient(refused('not_found', 404, { field: 'user_id' })).client,
      MEMBER,
      signal,
    );
    expect(failed.error).toMatchObject({ code: 'not_found', params: { field: 'user_id' } });
    expect(await getBlockEffects(rpcClient(ok({ bookings: 1 })).client, MEMBER, signal)).toEqual({
      data: null,
      error: MALFORMED,
    });
  });
});

describe('listBlockedUsers', () => {
  it('calls with no arguments and reads the blocked members', async () => {
    const { client, sent } = rpcClient(
      ok([
        { user_id: MEMBER, display_name: 'Maya Khoury', blocked_at: '2026-12-17T10:00:00+00:00' },
      ]),
    );
    const signal = new AbortController().signal;
    const result = await listBlockedUsers(client, signal);
    expect(sent).toEqual([{ name: 'list_blocked_users', args: undefined, signal }]);
    expect(result).toEqual({
      data: [
        { userId: MEMBER, displayName: 'Maya Khoury', blockedAt: '2026-12-17T10:00:00+00:00' },
      ],
      error: null,
    });
  });

  it('refuses a malformed answer', async () => {
    expect(await listBlockedUsers(rpcClient(ok({})).client, new AbortController().signal)).toEqual({
      data: null,
      error: MALFORMED,
    });
  });
});
