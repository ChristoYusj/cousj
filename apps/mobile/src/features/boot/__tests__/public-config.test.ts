// get_public_config() read at boot (05 §6.1, M01; 01 §6.1 C4; B03b's public rows): the provider the sign-in
// button opens (`auth.provider`), the minimum versions and the maintenance switch, parsed before use; a
// failure or a 10 s silence is one answer, null, which the boot machine turns into M01's states.
import {
  BOOT_TIMEOUT_MS,
  parsePublicConfig,
  readPublicConfig,
  type RpcClient,
} from '../public-config';

const rows = {
  'auth.provider': 'keycloak',
  'app.min_version': { android: '0.0.0', ios: '0.0.0' },
  'app.maintenance': false,
  'app.environment_label': '',
  'map.tiles_url': '',
};

function rpcClient(answer: () => Promise<{ data: unknown; error: unknown }>) {
  const calls: { name: string; signal: AbortSignal | undefined }[] = [];
  const client: RpcClient = {
    rpc: (name) => ({
      abortSignal: (signal) => {
        calls.push({ name, signal });
        return answer();
      },
    }),
  };
  return { client, calls };
}

describe('parsePublicConfig', () => {
  it('reads the provider, the minimum versions and the maintenance switch', () => {
    expect(parsePublicConfig(rows)).toEqual({
      provider: 'keycloak',
      minVersion: { android: '0.0.0', ios: '0.0.0' },
      maintenance: false,
    });
    expect(parsePublicConfig({ ...rows, 'auth.provider': 'azure' })?.provider).toBe('azure');
  });

  it('refuses a provider outside keycloak and azure, or a missing row', () => {
    expect(parsePublicConfig({ ...rows, 'auth.provider': 'google' })).toBeNull();
    expect(parsePublicConfig({ ...rows, 'app.maintenance': 'no' })).toBeNull();
    const partial: Record<string, unknown> = { ...rows };
    delete partial['app.min_version'];
    expect(parsePublicConfig(partial)).toBeNull();
    expect(parsePublicConfig(null)).toBeNull();
  });
});

describe('readPublicConfig', () => {
  it('calls get_public_config() with a 10 s abort signal and parses the answer', async () => {
    const { client, calls } = rpcClient(() => Promise.resolve({ data: rows, error: null }));
    expect(await readPublicConfig(client)).toEqual({
      provider: 'keycloak',
      minVersion: { android: '0.0.0', ios: '0.0.0' },
      maintenance: false,
    });
    expect(BOOT_TIMEOUT_MS).toBe(10_000);
    expect(calls.map((call) => call.name)).toEqual(['get_public_config']);
    expect(calls[0]?.signal).toBeInstanceOf(AbortSignal);
  });

  it('answers null on an error, a malformed answer, a thrown call or a timeout', async () => {
    expect(
      await readPublicConfig(
        rpcClient(() => Promise.resolve({ data: null, error: { message: 'x' } })).client,
      ),
    ).toBeNull();
    expect(
      await readPublicConfig(
        rpcClient(() => Promise.resolve({ data: { a: 1 }, error: null })).client,
      ),
    ).toBeNull();
    expect(
      await readPublicConfig(rpcClient(() => Promise.reject(new Error('network'))).client),
    ).toBeNull();

    jest.useFakeTimers();
    try {
      const { client, calls } = rpcClient(
        () =>
          new Promise((_resolve, reject) => {
            calls[0]?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
          }),
      );
      const pending = readPublicConfig(client);
      jest.advanceTimersByTime(BOOT_TIMEOUT_MS);
      expect(calls[0]?.signal?.aborted).toBe(true);
      expect(await pending).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });
});
