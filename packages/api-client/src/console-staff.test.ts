// The console's two staff calls (B19; 06 §4.2 steps 4 and 5; 09 §2.6): admin_whoami() routes a signed-in
// member, admin_session_start() starts a staff session. Each is one call under the caller's abort signal and
// settles as the other reads do: the server's parsed error (`forbidden`, `mfa_required`), a fault on the way,
// or the `unknown` error on a malformed answer, which keeps nothing the server sent.
import { describe, expect, it } from 'vitest';
import {
  adminSessionStart,
  adminWhoami,
  createClient,
  type Database,
  type SessionStartClient,
  type WhoamiClient,
} from '../index.ts';

const whoami = {
  user_id: '00000000-0000-4000-8000-00000000a0d1',
  display_name: 'Lina F.',
  roles: ['admin'],
  account_status: 'active',
  aal: 'aal1',
  mfa: { required: true, enrolled: false },
  environment: 'local',
  wallet_provider: 'mock',
  flags: {},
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
  const client: WhoamiClient & SessionStartClient = { rpc: call };
  return { client, calls };
}

const ok =
  (data: unknown): Answer =>
  () =>
    Promise.resolve({ data, error: null, status: 200 });

describe('adminWhoami', () => {
  it('calls admin_whoami() once with the caller signal and parses the answer', async () => {
    const { client, calls } = rpcClient(ok(whoami));
    const controller = new AbortController();
    const result = await adminWhoami(client, controller.signal);
    expect(result.error).toBeNull();
    expect(result.data).toMatchObject({ roles: ['admin'], aal: 'aal1', mfa: { enrolled: false } });
    expect(calls).toEqual([{ name: 'admin_whoami', args: undefined, signal: controller.signal }]);
  });

  it("returns the server's forbidden (no caller)", async () => {
    const { client } = rpcClient(() =>
      Promise.resolve({
        data: null,
        error: { code: 'PT403', message: 'forbidden', details: null, hint: 'errors.forbidden' },
        status: 403,
      }),
    );
    const result = await adminWhoami(client, new AbortController().signal);
    expect(result.data).toBeNull();
    expect(result.error?.code).toBe('forbidden');
  });

  it('returns the unknown error on a malformed answer, and keeps nothing the server sent', async () => {
    const { client } = rpcClient(ok({ ...whoami, roles: ['owner'] }));
    const result = await adminWhoami(client, new AbortController().signal);
    expect(result).toEqual({ data: null, error: { code: 'unknown', params: {}, hint: null } });
    expect(JSON.stringify(result)).not.toContain('Lina');
  });
});

describe('a fault on the way', () => {
  // supabase-js resolves an aborted or failed fetch with status 0; the caller's own signal tells them apart.
  const fault: Answer = () =>
    Promise.resolve({ data: null, error: { message: 'TypeError: fetch failed' }, status: 0 });

  it.each([
    ['adminWhoami', adminWhoami],
    ['adminSessionStart', adminSessionStart],
  ] as const)('%s is timeout when the caller aborted, network otherwise', async (_name, call) => {
    const aborted = new AbortController();
    aborted.abort();
    expect((await call(rpcClient(fault).client, aborted.signal)).error?.code).toBe('timeout');
    expect((await call(rpcClient(fault).client, new AbortController().signal)).error?.code).toBe(
      'network',
    );
  });
});

describe('adminSessionStart', () => {
  it('calls admin_session_start() and parses the start time', async () => {
    const { client, calls } = rpcClient(ok({ started_at: '2026-12-15T18:00:00+00:00' }));
    const controller = new AbortController();
    expect(await adminSessionStart(client, controller.signal)).toEqual({
      data: { startedAt: '2026-12-15T18:00:00+00:00' },
      error: null,
    });
    expect(calls).toEqual([
      { name: 'admin_session_start', args: undefined, signal: controller.signal },
    ]);
  });

  it("returns the server's mfa_required", async () => {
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
    const result = await adminSessionStart(client, new AbortController().signal);
    expect(result.error?.code).toBe('mfa_required');
  });
});

describe('the typed client', () => {
  it('fits both calls as it is (checked by tsc)', () => {
    const client = createClient<Database>('http://127.0.0.1:54321', 'publishable-key-placeholder', {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const reader: WhoamiClient = client;
    const starter: SessionStartClient = client;
    expect(reader).toBe(client);
    expect(starter).toBe(client);
  });
});
