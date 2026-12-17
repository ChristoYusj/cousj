import { describe, expect, it } from 'vitest';
import {
  adminGetReport,
  adminListReports,
  createClient,
  reportFilterArgs,
  type Database,
  type GetReportClient,
  type ListReportsClient,
} from '../index.ts';

const ID = '7a1d0c3e-5b2f-4c1a-9e8d-1f2a3b4c5d6e';
const AT = '2026-12-16T06:12:00+00:00';

type Answer = () => Promise<{ data: unknown; error: unknown; status: number }>;

function rpcClient(answer: Answer) {
  const calls: { name: string; args: unknown; signal: AbortSignal }[] = [];
  const client: ListReportsClient & GetReportClient = {
    rpc: (name: string, args?: unknown) => ({
      abortSignal: (signal: AbortSignal) => {
        calls.push({ name, args, signal });
        return answer();
      },
    }),
  };
  return { client, calls };
}

const ok =
  (data: unknown): Answer =>
  () =>
    Promise.resolve({ data, error: null, status: 200 });

const REPORT = {
  id: ID,
  target_kind: 'member',
  category: 'spam',
  source: 'chat',
  status: 'open',
  escalated: false,
  created_at: AT,
  target: { user_id: ID, display_name: 'Maya Khoury' },
  reporter: null,
  assigned_to: null,
  note: null,
  resolution_reason: null,
  updated_at: AT,
  closed_at: null,
  has_conversation: false,
  evidence: null,
  target_history: {
    account_status: 'active',
    reports_received_12m: 0,
    blocking_cancellations: 0,
    sanctions: [],
  },
  related: [],
};

describe('reportFilterArgs (06 §9.3: the queue defaults)', () => {
  it('sends the default status set, any escalation and any assignee, and no category or source', () => {
    expect(reportFilterArgs({})).toEqual({
      status: ['open', 'in_review', 'escalated'],
      escalated: 'any',
      assigned: 'any',
    });
  });

  it('sends what the staff member chose, and only a category or a source that was chosen', () => {
    expect(
      reportFilterArgs({
        status: ['dismissed'],
        escalated: 'no',
        category: 'spam',
        source: 'trip',
        assigned: 'me',
      }),
    ).toEqual({
      status: ['dismissed'],
      escalated: 'no',
      category: 'spam',
      source: 'trip',
      assigned: 'me',
    });
  });
});

describe('adminListReports', () => {
  const page = { rows: [], next_cursor: null };

  it('calls admin_list_reports with the filter, the cursor and the limit, and parses the page', async () => {
    const { client, calls } = rpcClient(ok(page));
    const controller = new AbortController();
    const result = await adminListReports(
      client,
      { filter: { category: 'spam' }, cursor: 'abc=', limit: 50 },
      controller.signal,
    );
    expect(result).toEqual({ data: { rows: [], nextCursor: null }, error: null });
    expect(calls).toEqual([
      {
        name: 'admin_list_reports',
        args: {
          p_filter: {
            status: ['open', 'in_review', 'escalated'],
            escalated: 'any',
            assigned: 'any',
            category: 'spam',
          },
          p_cursor: 'abc=',
          p_limit: 50,
        },
        signal: controller.signal,
      },
    ]);
  });

  it('sends no cursor for the first page', async () => {
    const { client, calls } = rpcClient(ok(page));
    await adminListReports(
      client,
      { filter: {}, cursor: null, limit: 25 },
      new AbortController().signal,
    );
    expect(calls[0]?.args).not.toHaveProperty('p_cursor');
  });

  it("returns the server's error, the unknown error on a malformed page and a timeout on abort", async () => {
    const refused = rpcClient(() =>
      Promise.resolve({
        data: null,
        error: { code: 'PT403', message: 'forbidden', details: null, hint: 'errors.forbidden' },
        status: 403,
      }),
    );
    const request = { filter: {}, cursor: null, limit: 25 } as const;
    expect(
      (await adminListReports(refused.client, request, new AbortController().signal)).error?.code,
    ).toBe('forbidden');
    const malformed = rpcClient(ok({ rows: [{ id: 'x' }], next_cursor: null }));
    expect(await adminListReports(malformed.client, request, new AbortController().signal)).toEqual(
      {
        data: null,
        error: { code: 'unknown', params: {}, hint: null },
      },
    );
    const fault = rpcClient(() =>
      Promise.resolve({ data: null, error: { message: 'TypeError: fetch failed' }, status: 0 }),
    );
    const aborted = new AbortController();
    aborted.abort();
    expect((await adminListReports(fault.client, request, aborted.signal)).error?.code).toBe(
      'timeout',
    );
  });
});

describe('adminGetReport', () => {
  it('returns the parsed report on success', async () => {
    const { client } = rpcClient(ok(REPORT));
    const result = await adminGetReport(client, ID, new AbortController().signal);
    expect(result.error).toBeNull();
    expect(result.data).toMatchObject({ id: ID, category: 'spam', evidence: null, reporter: null });
    expect(result.data?.target).toEqual({ id: ID, displayName: 'Maya Khoury' });
  });

  it('calls admin_get_report with the id and settles a malformed answer as unknown', async () => {
    const { client, calls } = rpcClient(ok({ id: ID, created_at: AT }));
    const controller = new AbortController();
    const result = await adminGetReport(client, ID, controller.signal);
    expect(result.error?.code).toBe('unknown');
    expect(calls).toEqual([
      { name: 'admin_get_report', args: { p_report_id: ID }, signal: controller.signal },
    ]);
  });

  it('returns not_found for a report the caller may not see', async () => {
    const { client } = rpcClient(() =>
      Promise.resolve({
        data: null,
        error: { code: 'PT404', message: 'not_found', details: null, hint: 'errors.not_found' },
        status: 404,
      }),
    );
    expect((await adminGetReport(client, ID, new AbortController().signal)).error?.code).toBe(
      'not_found',
    );
  });
});

describe('the typed client', () => {
  it('fits both calls as it is (checked by tsc)', () => {
    const client = createClient<Database>('http://127.0.0.1:54321', 'publishable-key-placeholder', {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const lister: ListReportsClient = client;
    const getter: GetReportClient = client;
    expect(lister).toBe(client);
    expect(getter).toBe(client);
  });
});
