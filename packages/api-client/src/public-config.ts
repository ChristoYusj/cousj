// get_public_config() (01 §6.1 C4; 02 DM-2: anon may call it, so it works before sign-in), the first typed
// RPC wrapper (B08b; 09 §2.6): the answer is parsed with @cousj/schemas before the caller sees it. The caller
// owns the time limit and passes its abort signal (the app's boot: 10 s).
import { parsePublicConfig, type PublicConfig } from '@cousj/schemas';

/** The part of a client this wrapper uses; a SupabaseClient typed with the generated Database has it. */
export interface PublicConfigClient {
  rpc(name: 'get_public_config'): {
    abortSignal(signal: AbortSignal): PromiseLike<{ data: unknown; error: unknown }>;
  };
}

/** The public config, or null on a server error or a malformed answer. A call that rejects is not caught. */
export async function getPublicConfig(
  client: PublicConfigClient,
  signal: AbortSignal,
): Promise<PublicConfig | null> {
  const { data, error } = await client.rpc('get_public_config').abortSignal(signal);
  return error === null ? parsePublicConfig(data) : null;
}
