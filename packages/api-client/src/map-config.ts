// getMapConfig (B14b part C; 07 §6.5; 09 §2.6): the map rows of get_public_config(), anon's one RPC (02 DM-2),
// parsed with @cousj/schemas' parseMapConfig before the caller sees them. The caller owns the time limit and
// passes its abort signal (the app's map: 10 s). A server error or a malformed answer is null; a call that
// rejects is not caught.
import { parseMapConfig, type MapConfig } from '@cousj/schemas';
import type { PublicConfigClient } from './public-config.ts';

export async function getMapConfig(
  client: PublicConfigClient,
  signal: AbortSignal,
): Promise<MapConfig | null> {
  const { data, error } = await client.rpc('get_public_config').abortSignal(signal);
  return error === null ? parseMapConfig(data) : null;
}
