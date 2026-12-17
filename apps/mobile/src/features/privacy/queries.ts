// The Consents page's calls (05 §2: screens call hooks from here, never Supabase), through @cousj/api-client and
// parsed by @cousj/schemas, each under the 10 s limit of 05 §4.4. M59 reads list_my_consents and withdraws with
// record_consent (the client's withdrawConsent), at the version the grant named.
import {
  listMyConsents,
  withdrawConsent,
  type Consent,
  type ConsentPurpose,
  type ConsentRecord,
  type ReadError,
  type RpcResult,
} from '@cousj/api-client';
import { useCallback, useEffect, useState } from 'react';
import { getSupabase } from '../../lib/supabase';

export const PRIVACY_TIMEOUT_MS = 10_000;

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

/** Withdraws one optional consent at the version its grant named; never rejects. */
export async function withdraw(
  purpose: ConsentPurpose,
  version: string,
): Promise<RpcResult<ConsentRecord>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PRIVACY_TIMEOUT_MS);
  try {
    return await withdrawConsent(getSupabase(), purpose, version, controller.signal);
  } catch {
    return { data: null, error: UNKNOWN };
  } finally {
    clearTimeout(timer);
  }
}
