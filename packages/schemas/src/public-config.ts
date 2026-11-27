// get_public_config()'s answer (01 §6.1 C4; 02 DM-2: anon may call it, so it is read before sign-in): the
// provider the sign-in button opens (`auth.provider`), the minimum versions and the maintenance switch. The
// answer is parsed before use; a malformed one is null. Moved here from the app's boot (B08b), unchanged.
import { z } from 'zod';

/** The public rows the boot reads (B03b's app_settings rows). */
export interface PublicConfig {
  provider: 'keycloak' | 'azure';
  minVersion: { android: string; ios: string };
  maintenance: boolean;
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
