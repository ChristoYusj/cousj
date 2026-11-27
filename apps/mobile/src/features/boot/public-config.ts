// get_public_config() read at boot (05 §6.1, M01; 01 §6.1 C4): anon may call it (02 DM-2), so it works
// before sign-in and tells the sign-in button which provider to open (`auth.provider`). The call and its
// parse are @cousj/api-client's (getPublicConfig, with @cousj/schemas; B08b); the 10 s limit is the boot's. A
// failure, a malformed answer or 10 s of silence is null, which decideBoot turns into M01's states.
import { getPublicConfig, type PublicConfig, type PublicConfigClient } from '@cousj/api-client';

export const BOOT_TIMEOUT_MS = 10_000;

export type { PublicConfig };

/** The part of the Supabase client this reader uses. */
export type RpcClient = PublicConfigClient;

export async function readPublicConfig(client: RpcClient): Promise<PublicConfig | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), BOOT_TIMEOUT_MS);
  try {
    return await getPublicConfig(client, controller.signal);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
