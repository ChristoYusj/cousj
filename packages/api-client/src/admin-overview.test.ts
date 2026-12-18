// The console's Overview read (B46 part 2; 06 §9.2, §10): admin_overview() under the caller's abort signal,
// all campuses by default or one campus, settled as the other reads do (the server's parsed error, a fault, or
// `unknown` on a malformed answer).
import { describe, expect, it } from 'vitest';
import { adminOverview, createClient, type Database, type OverviewClient } from '../index.ts';

const CAMPUS = '00000000-0000-4000-8000-0000000000c1';
const body = {
  campus_id: null,
  reports: {
    open_unassigned: 1,
    assigned_to_me: 0,
    escalated: 0,
    queue_total: 1,
    oldest_open_at: null,
    overdue: 0,
  },
  contests: { open: 0, overdue: 0 },
  campuses: [],
};

type Answer = () => Promise<{ data: unknown; error: unknown; status: number }>;

function rpcClient(answer: Answer) {
  const calls: { name: string; args: unknown; signal: AbortSignal }[] = [];
  const client: OverviewClient = {
    rpc: (name, args) => ({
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

describe('adminOverview', () => {
  const signal = new AbortController().signal;

  it('asks for every campus when none is given, under the caller signal', async () => {
    const { client, calls } = rpcClient(ok(body));
    const result = await adminOverview(client, null, signal);
    expect(result).toEqual({ data: body, error: null });
    expect(calls).toEqual([{ name: 'admin_overview', args: {}, signal }]);
  });

  it('passes one campus as p_campus_id', async () => {
    const { client, calls } = rpcClient(ok({ ...body, campus_id: CAMPUS }));
    await adminOverview(client, CAMPUS, signal);
    expect(calls[0]?.args).toEqual({ p_campus_id: CAMPUS });
  });

  it('settles the server refusal as its parsed error', async () => {
    const { client } = rpcClient(() =>
      Promise.resolve({
        data: null,
        error: {
          code: 'PT403',
          message: 'mfa_required',
          details: null,
          hint: 'errors.mfa_required',
        },
        status: 403,
      }),
    );
    const result = await adminOverview(client, null, signal);
    expect(result.data).toBeNull();
    expect(result.error?.code).toBe('mfa_required');
  });

  it('settles a malformed answer as unknown', async () => {
    const { client } = rpcClient(ok({ reports: 'x' }));
    expect((await adminOverview(client, null, signal)).error?.code).toBe('unknown');
  });

  it('fits the generated client', () => {
    const real = createClient<Database>('http://127.0.0.1:54321', 'publishable-key-placeholder', {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const typed: OverviewClient = real;
    expect(typed).toBe(real);
  });
});
