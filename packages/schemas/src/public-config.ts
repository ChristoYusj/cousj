// get_public_config()'s answer (01 §6.1 C4; 02 DM-2: anon may call it, so it is read before sign-in): the
// provider the sign-in button opens (`auth.provider`), the minimum versions and the maintenance switch. The
// answer is parsed before use; a malformed one is null. Moved here from the app's boot (B08b), unchanged.
// B43 adds the support contact (`support.contact_email`, 05 M58's data-protection contact; empty until set,
// 06 OQ-C5): one plain address or null, never a failed config, so the boot never stops on it.
import { z } from 'zod';

/** The public rows the boot reads (B03b's app_settings rows). */
export interface PublicConfig {
  provider: 'keycloak' | 'azure';
  minVersion: { android: string; ios: string };
  maintenance: boolean;
  /** The data-protection and support contact, one plain address; null when none is set. */
  supportEmail: string | null;
}

/** One plain address: no list, no query, no space (it becomes a `mailto:` link). */
const address = z.email();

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
    supportEmail: supportEmail(rows),
  };
}

function supportEmail(rows: unknown): string | null {
  const value = (rows as Record<string, unknown>)['support.contact_email'];
  return address.safeParse(value).success ? (value as string) : null;
}
