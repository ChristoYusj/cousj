// get_public_config()'s answer (01 §6.1 C4; 02 DM-2: anon may call it, so it is read before sign-in): the
// provider the sign-in button opens (`auth.provider`), the minimum versions and the maintenance switch. The
// answer is parsed before use; a malformed one is null. Moved here from the app's boot (B08b), unchanged.
// B26 adds the support contact (`support.contact_email`, M67's Contact support): one plain address or null,
// never a reason to refuse the rest, which the boot needs.
import { z } from 'zod';

/** The public rows the boot reads (B03b's app_settings rows). */
export interface PublicConfig {
  provider: 'keycloak' | 'azure';
  minVersion: { android: string; ios: string };
  maintenance: boolean;
  /** The address M67's Contact support writes to; null when none is set or the value is not one address. */
  supportEmail: string | null;
}

const schema = z.object({
  'auth.provider': z.enum(['keycloak', 'azure']),
  'app.min_version': z.object({ android: z.string(), ios: z.string() }),
  'app.maintenance': z.boolean(),
});

// One plain address, as the mailto: link needs it: no space, no second recipient and nothing that could add a
// header or a query (`?`, `&`, `#`, `%`, `,`), a dotted domain, at most 254 characters.
const ADDRESS = /^[A-Za-z0-9._+-]{1,64}@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;

function supportEmail(rows: unknown): string | null {
  if (typeof rows !== 'object' || rows === null) return null;
  const value: unknown = (rows as Record<string, unknown>)['support.contact_email'];
  return typeof value === 'string' && value.length <= 254 && ADDRESS.test(value) ? value : null;
}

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
