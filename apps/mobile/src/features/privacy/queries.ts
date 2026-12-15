// The privacy pages' calls (05 §2: screens call hooks from here, never Supabase), through @cousj/api-client and
// parsed by @cousj/schemas, each under the 10 s limit of 05 §4.4. M58 reads the data-protection contact,
// get_public_config's `support.contact_email`: null while it is read, when none is set, and when the read
// fails (the page then simply has no contact row). M59 reads list_my_consents and withdraws with record_consent.
import {
  getPublicConfig,
  listMyConsents,
  recordConsent,
  type Consent,
  type ConsentRequest,
  type ReadError,
  type RpcResult,
  type ConsentChange,
} from '@cousj/api-client';
import { useCallback, useEffect, useState } from 'react';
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

export type ConsentsQuery =
  | { status: 'loading' }
  | { status: 'error'; error: ReadError }
  | { status: 'ready'; consents: Consent[] };

const UNKNOWN: ReadError = { code: 'unknown', params: {}, hint: null };

/** The caller's consents (M59), and a way to read them again. */
export function useMyConsents(): { query: ConsentsQuery; reload: () => void } {
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState<ConsentsQuery>({ status: 'loading' });

  useEffect(() => {
    let live = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), PRIVACY_TIMEOUT_MS);
    listMyConsents(getSupabase(), controller.signal)
      .then((result) => {
        if (!live) return;
        setQuery(
          result.error === null
            ? { status: 'ready', consents: result.data }
            : { status: 'error', error: result.error },
        );
      })
      .catch(() => {
        if (live) setQuery({ status: 'error', error: UNKNOWN });
      })
      .finally(() => clearTimeout(timer));
    return () => {
      live = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [attempt]);

  // A reload keeps the list on screen until the new answer replaces it (a withdrawal's refresh).
  const reload = useCallback(() => setAttempt((count) => count + 1), []);
  return { query, reload };
}

/** Grants or withdraws one optional consent; never rejects. */
export async function changeConsent(request: ConsentRequest): Promise<RpcResult<ConsentChange>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PRIVACY_TIMEOUT_MS);
  try {
    return await recordConsent(getSupabase(), request, controller.signal);
  } catch {
    return { data: null, error: UNKNOWN };
  } finally {
    clearTimeout(timer);
  }
}
