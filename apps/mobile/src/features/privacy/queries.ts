// The privacy pages' reads (05 §2: screens call hooks from here, never Supabase). B43's small privacy page reads
// one thing: the data-protection contact, get_public_config's `support.contact_email` (05 M58), through
// @cousj/api-client and parsed by @cousj/schemas, under the 10 s limit of 05 §4.4. Null while it is read,
// when none is set, and when the read fails: the page then simply has no contact row.
import { getPublicConfig } from '@cousj/api-client';
import { useEffect, useState } from 'react';
import { getSupabase } from '../../lib/supabase';

export const PRIVACY_TIMEOUT_MS = 10_000;

/** The configured contact address, or null. */
export function useSupportEmail(): string | null {
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), PRIVACY_TIMEOUT_MS);
    getPublicConfig(getSupabase(), controller.signal)
      .then((config) => {
        if (live) setEmail(config?.supportEmail ?? null);
      })
      // A failed read shows no contact row; nothing of it is kept.
      .catch(() => undefined)
      .finally(() => clearTimeout(timer));
    return () => {
      live = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, []);
  return email;
}
