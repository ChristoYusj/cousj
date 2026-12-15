// getHome (05 M11 Reads): one call of get_home() with no argument, parsed by @cousj/schemas.
import { describe, expect, it } from 'vitest';
import { getHome, type HomeClient } from '../index.ts';

type Answer = () => Promise<{ data: unknown; error: unknown; status: number }>;

function rpcClient(answer: Answer) {
  const calls: { name: string; args: unknown; signal: AbortSignal }[] = [];
  const call = (name: string, args?: unknown) => ({
    abortSignal: (signal: AbortSignal) => {
      calls.push({ name, args, signal });
      return answer();
    },
  });
  const client: HomeClient = { rpc: call };
  return { client, calls };
}

const attention = { requests_to_answer: 1, invites: 0, trip_changes: 0 };

describe('getHome', () => {
  it('calls get_home() once, with no argument, and parses the answer', async () => {
    const { client, calls } = rpcClient(() =>
      Promise.resolve({
        data: { first_name: 'Karim', next_occurrence: null, attention },
        error: null,
        status: 200,
      }),
    );
    const signal = new AbortController().signal;
    expect(await getHome(client, signal)).toEqual({
      data: {
        firstName: 'Karim',
        next: null,
        attention: { requestsToAnswer: 1, invites: 0, tripChanges: 0 },
      },
      error: null,
    });
    expect(calls).toEqual([{ name: 'get_home', args: undefined, signal }]);
  });

  it('answers a malformed answer as an error, never as data', async () => {
    const { client } = rpcClient(() =>
      Promise.resolve({ data: { first_name: 'Karim' }, error: null, status: 200 }),
    );
    const result = await getHome(client, new AbortController().signal);
    expect(result.data).toBeNull();
    expect(result.error).not.toBeNull();
  });

  it("keeps the server's refusal", async () => {
    const { client } = rpcClient(() =>
      Promise.resolve({
        data: null,
        error: { code: 'P0001', message: 'account_inactive', details: null, hint: null },
        status: 400,
      }),
    );
    const result = await getHome(client, new AbortController().signal);
    expect(result.error?.code).toBe('account_inactive');
  });
});
