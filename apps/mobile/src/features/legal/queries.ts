// M66's reads (05 §5 M66; B26): whether a session exists, and get_legal_document(kind) through
// @cousj/api-client, parsed by @cousj/schemas, under a 10 s abort (05 §4.4: a call that hears nothing for
// 10 s is `timeout`). anon may not call get_legal_document (42501, 02 DM-2), so the caller asks only with
// a session. A read is started again by retry(); one still running when the kind changes or the screen
// leaves is aborted, and its answer is dropped. Mount it once per kind (a `key`): its state is that kind's.
import {
  getLegalDocument,
  type LegalDocument,
  type LegalDocumentKind,
  type ReadError,
} from '@cousj/api-client';
import { useCallback, useEffect, useState } from 'react';
import { getSupabase } from '../../lib/supabase';

export const LEGAL_TIMEOUT_MS = 10_000;

export type LegalDocumentQuery =
  | { status: 'loading' }
  | { status: 'error'; error: ReadError }
  | { status: 'ready'; document: LegalDocument };

const UNKNOWN: ReadError = { code: 'unknown', params: {}, hint: null };

/** The current published text of `kind`, and a way to read it again. */
export function useLegalDocument(kind: LegalDocumentKind): {
  query: LegalDocumentQuery;
  retry: () => void;
} {
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState<LegalDocumentQuery>({ status: 'loading' });

  useEffect(() => {
    let live = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), LEGAL_TIMEOUT_MS);
    getLegalDocument(getSupabase(), kind, controller.signal)
      .then((result) => {
        if (!live) return;
        setQuery(
          result.error === null
            ? { status: 'ready', document: result.data }
            : { status: 'error', error: result.error },
        );
      })
      // A call that still rejects (05 §4.4's `unknown`): nothing of it is kept.
      .catch(() => {
        if (live) setQuery({ status: 'error', error: UNKNOWN });
      })
      .finally(() => clearTimeout(timer));
    return () => {
      live = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [kind, attempt]);

  // Back to loading first, then a new read; the caller keys its viewer by kind, so a new kind starts afresh.
  const retry = useCallback(() => {
    setQuery({ status: 'loading' });
    setAttempt((count) => count + 1);
  }, []);
  return { query, retry };
}

/** Whether the app holds a session: null while it is read; false when reading it fails. */
export function useHasSession(enabled: boolean): boolean | null {
  const [session, setSession] = useState<boolean | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let live = true;
    getSupabase()
      .auth.getSession()
      .then(({ data }) => {
        if (live) setSession(data.session !== null);
      })
      .catch(() => {
        if (live) setSession(false);
      });
    return () => {
      live = false;
    };
  }, [enabled]);

  return session;
}
