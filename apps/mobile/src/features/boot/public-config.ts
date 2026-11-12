// get_public_config() read at boot (05 §6.1, M01; 01 §6.1 C4): anon may call it (02 DM-2), so it works
// before sign-in and tells the sign-in button which provider to open (`auth.provider`). The answer is parsed
// before use; a failure, a malformed answer or 10 s of silence is null, which decideBoot turns into M01's
// states.
import { z } from 'zod';

export const BOOT_TIMEOUT_MS = 10_000;

/** The public rows the boot reads (B03b's app_settings rows). */
export interface PublicConfig {
  provider: 'keycloak' | 'azure';
  minVersion: { android: string; ios: string };
  maintenance: boolean;
}

/** The part of the Supabase client this reader uses. */
export interface RpcClient {
  rpc(name: 'get_public_config'): {
    abortSignal(signal: AbortSignal): PromiseLike<{ data: unknown; error: unknown }>;
  };
}

const schema = z.object({
  'auth.provider': z.enum(['keycloak', 'azure']),
  'app.min_version': z.object({ android: z.string(), ios: z.string() }),
  'app.maintenance': z.boolean(),
});

export function parsePublicConfig(rows: unknown): PublicConfig | null {
  const parsed = schema.safeParse(rows);
  if (!parsed.success) return null;
  return {
    provider: parsed.data['auth.provider'],
    minVersion: parsed.data['app.min_version'],
    maintenance: parsed.data['app.maintenance'],
  };
}

export async function readPublicConfig(client: RpcClient): Promise<PublicConfig | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), BOOT_TIMEOUT_MS);
  try {
    const { data, error } = await client.rpc('get_public_config').abortSignal(controller.signal);
    return error === null ? parsePublicConfig(data) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
