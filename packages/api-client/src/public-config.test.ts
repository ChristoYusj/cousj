// getPublicConfig (B08b; 09 §2.6: every answer is parsed with @cousj/schemas before the app sees it): one call
// to get_public_config(), anon's one RPC (02 DM-2), under the caller's abort signal. The caller owns the
// timeout (the app's boot: 10 s); a server error or a malformed answer is null.
import { describe, expect, it } from 'vitest';
import { getPublicConfig, type PublicConfig, type PublicConfigClient } from '../index.ts';

const rows = {
  'auth.provider': 'keycloak',
  'app.min_version': { android: '0.0.0', ios: '0.0.0' },
  'app.maintenance': false,
  'app.environment_label': '',
  'map.tiles_url': '',
};

function rpcClient(answer: () => Promise<{ data: unknown; error: unknown }>) {
  const calls: { name: string; signal: AbortSignal }[] = [];
  const client: PublicConfigClient = {
    rpc: (name) => ({
      abortSignal: (signal) => {
        calls.push({ name, signal });
        return answer();
      },
    }),
  };
  return { client, calls };
}

describe('getPublicConfig', () => {
  it('calls get_public_config() once and parses the answer', async () => {
    const { client, calls } = rpcClient(() => Promise.resolve({ data: rows, error: null }));
    const config: PublicConfig | null = await getPublicConfig(client, new AbortController().signal);
    expect(config).toEqual({
      provider: 'keycloak',
      minVersion: { android: '0.0.0', ios: '0.0.0' },
      maintenance: false,
      supportEmail: null,
    });
    expect(calls.map((call) => call.name)).toEqual(['get_public_config']);
  });

  it('returns null on a malformed answer or a server error', async () => {
    const signal = new AbortController().signal;
    for (const data of [{ a: 1 }, null, [], 'keycloak', { ...rows, 'auth.provider': 'google' }]) {
      expect(
        await getPublicConfig(
          rpcClient(() => Promise.resolve({ data, error: null })).client,
          signal,
        ),
      ).toBeNull();
    }
    // An error wins, even beside rows that would parse.
    expect(
      await getPublicConfig(
        rpcClient(() => Promise.resolve({ data: rows, error: { message: 'x' } })).client,
        signal,
      ),
    ).toBeNull();
  });

  it("passes the caller's abort signal to the call, and lets its rejection through", async () => {
    const controller = new AbortController();
    const { client, calls } = rpcClient(
      () =>
        new Promise((_resolve, reject) => {
          calls[0]?.signal.addEventListener('abort', () => {
            reject(new Error('aborted'));
          });
        }),
    );
    const pending = getPublicConfig(client, controller.signal);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.signal).toBe(controller.signal);
    controller.abort();
    await expect(pending).rejects.toThrow('aborted');
  });
});
