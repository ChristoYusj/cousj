// The active campuses for M16's and M22's campus pickers (05 M16 and M22 Reads; B28, B30), read once per mount through
// @cousj/api-client's listCampuses (05 §2: a screen calls hooks, the hooks call the api-client), as
// useFaculties reads its list (B26): 05 §4.4's 10 s limit, a read left behind when the screen goes is aborted
// and its answer dropped, and retry() reads again while the error stays, retrying, until the new answer comes
// (07 ErrorState). The rows come in the server's `sort` order; the campuses table is the only list (CLAUDE.md:
// never hard-code a campus).
import { listCampuses, type Campus, type RpcResult } from '@cousj/api-client';
import { useCallback, useEffect, useState } from 'react';
import type { AppError } from '../../lib/errors';
import { getSupabase } from '../../lib/supabase';

export const CAMPUSES_READ_TIMEOUT_MS = 10_000;

export type CampusesQuery =
  | { status: 'loading' }
  | { status: 'error'; error: AppError; retrying: boolean }
  | { status: 'ready'; campuses: readonly Campus[] };

// A read that rejected (a client set to throw): nothing it said is kept.
const FAILED: CampusesQuery = {
  status: 'error',
  error: { code: 'unknown', params: {} },
  retrying: false,
};

function campusesQuery(result: RpcResult<readonly Campus[]>): CampusesQuery {
  return result.error === null
    ? { status: 'ready', campuses: result.data }
    : { status: 'error', error: result.error, retrying: false };
}

/** The active campuses, in the server's order, and a way to read them again. */
export function useActiveCampuses(): { query: CampusesQuery; retry: () => void } {
  const [query, setQuery] = useState<CampusesQuery>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CAMPUSES_READ_TIMEOUT_MS);
    void listCampuses(getSupabase(), controller.signal)
      .then(campusesQuery, (): CampusesQuery => FAILED)
      .then((next) => {
        if (live) setQuery(next);
      })
      .finally(() => clearTimeout(timer));
    return () => {
      live = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [attempt]);
  const retry = useCallback(() => {
    setQuery((last) => (last.status === 'error' ? { ...last, retrying: true } : last));
    setAttempt((count) => count + 1);
  }, []);
  return { query, retry };
}
