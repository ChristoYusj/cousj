// getMapConfig (B14b part C; 09 §2.6: every answer is parsed with @cousj/schemas before the app sees it): the
// map rows of get_public_config(), anon's one RPC (02 DM-2), under the caller's abort signal. A server error
// or a malformed answer is null, so the map draws nothing rather than guess a host.
import { describe, expect, it } from 'vitest';
import { getMapConfig, type MapConfig, type PublicConfigClient } from '../index.ts';

const rows = {
  'auth.provider': 'keycloak',
  'map.tiles_source': 'self',
  'map.tiles_url': 'pmtiles://https://tiles.example.test/lebanon-20261214.pmtiles',
  'map.glyphs_url': 'https://tiles.example.test/fonts',
  'map.sprite_url': 'https://tiles.example.test/sprites/ofm_f384/ofm',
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

describe('getMapConfig', () => {
  it('calls get_public_config() once, under the caller signal, and parses the map rows', async () => {
    const { client, calls } = rpcClient(() => Promise.resolve({ data: rows, error: null }));
    const signal = new AbortController().signal;
    const config: MapConfig | null = await getMapConfig(client, signal);
    expect(config).toEqual({
      source: 'self',
      tilesUrl: 'pmtiles://https://tiles.example.test/lebanon-20261214.pmtiles',
      glyphsUrl: 'https://tiles.example.test/fonts',
      spriteUrl: 'https://tiles.example.test/sprites/ofm_f384/ofm',
    });
    expect(calls).toEqual([{ name: 'get_public_config', signal }]);
  });

  it('returns the fallback source when the setting names it', async () => {
    const data = { ...rows, 'map.tiles_source': 'openfreemap' };
    const { client } = rpcClient(() => Promise.resolve({ data, error: null }));
    expect(await getMapConfig(client, new AbortController().signal)).toEqual({
      source: 'openfreemap',
    });
  });

  it('returns null on a malformed answer or a server error', async () => {
    const signal = new AbortController().signal;
    for (const data of [null, [], { ...rows, 'map.tiles_source': 'mapbox' }]) {
      const { client } = rpcClient(() => Promise.resolve({ data, error: null }));
      expect(await getMapConfig(client, signal)).toBeNull();
    }
    // An error wins, even beside rows that would parse
    const { client } = rpcClient(() => Promise.resolve({ data: rows, error: { code: '500' } }));
    expect(await getMapConfig(client, signal)).toBeNull();
  });
});
