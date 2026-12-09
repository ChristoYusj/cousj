// The search's reads as hooks (B30; 05 §2: a screen calls hooks, the hooks call the api-client; 05 M22, M23).
// useSearchTrips reads search_trips once per search under 05 §4.4's 10 s (a call that hears nothing for 10 s is
// `timeout`): the rows are a snapshot, read again only by retry() (05 §10: manual refresh only). The state names
// the search it belongs to, so another search's rows or error are never shown under this one; a read left behind
// (another search, the screen gone) is aborted and its answer dropped. The rows stay in the server's order, never
// re-sorted (05 M23). useRecentCampuses reads get_my_recent_campuses once per mount, for M22's first rows.
import {
  getMyRecentCampuses,
  searchTrips,
  type RecentCampus,
  type RpcResult,
  type SearchTrip,
  type SearchTripsQuery,
} from '@cousj/api-client';
import { useCallback, useEffect, useState } from 'react';
import type { AppError } from '../../lib/errors';
import { getSupabase } from '../../lib/supabase';

export const SEARCH_READ_TIMEOUT_MS = 10_000;

export type SearchTripsState =
  | { status: 'loading' }
  | { status: 'error'; error: AppError; retrying: boolean }
  | { status: 'ready'; trips: readonly SearchTrip[] };

export type RecentCampusesQuery =
  | { status: 'loading' }
  | { status: 'error'; error: AppError; retrying: boolean }
  | { status: 'ready'; campuses: readonly RecentCampus[] };

// A call that rejected (a client set to throw): nothing it said is kept.
const FAILED = {
  status: 'error',
  error: { code: 'unknown', params: {} },
  retrying: false,
} as const;

/**
 * Starts one read under the time limit and gives the effect's clean-up: it aborts the read, and its query
 * reaches `settle` only while the read is current.
 */
function startRead<Q>(read: (signal: AbortSignal) => Promise<Q>, settle: (query: Q) => void) {
  let live = true;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SEARCH_READ_TIMEOUT_MS);
  void read(controller.signal)
    .then((query) => {
      if (live) settle(query);
    })
    .finally(() => clearTimeout(timer));
  return () => {
    live = false;
    clearTimeout(timer);
    controller.abort();
  };
}

/** A shown error, now retrying; any other state as it is. */
function retrying<Q extends { status: string }>(query: Q): Q {
  return query.status === 'error' ? { ...query, retrying: true } : query;
}

function tripsState(result: RpcResult<readonly SearchTrip[]>): SearchTripsState {
  return result.error === null
    ? { status: 'ready', trips: result.data }
    : { status: 'error', error: result.error, retrying: false };
}

function campusesQuery(result: RpcResult<readonly RecentCampus[]>): RecentCampusesQuery {
  return result.error === null
    ? { status: 'ready', campuses: result.data }
    : { status: 'error', error: result.error, retrying: false };
}

/** One search's identity: the same values give the same key, whatever object holds them. */
function searchKey(search: SearchTripsQuery): string {
  return JSON.stringify([
    search.direction,
    search.campusId,
    search.pin.lat,
    search.pin.lng,
    search.localDate,
    search.localTime,
  ]);
}

/** The search a key names: the effect reads it from the key alone, so a new object never reads again. */
function fromKey(key: string): SearchTripsQuery {
  const [direction, campusId, lat, lng, localDate, localTime] = JSON.parse(key) as [
    SearchTripsQuery['direction'],
    string,
    number,
    number,
    string,
    string,
  ];
  return { direction, campusId, pin: { lat, lng }, localDate, localTime };
}

/** The ranked trips of one search (05 M23), and a way to read them again. */
export function useSearchTrips(search: SearchTripsQuery): {
  query: SearchTripsState;
  retry: () => void;
} {
  const key = searchKey(search);
  const [state, setState] = useState<{ key: string; query: SearchTripsState } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const asked = fromKey(key);
    return startRead(
      (signal) =>
        searchTrips(getSupabase(), asked, signal).then(tripsState, (): SearchTripsState => FAILED),
      (query) => setState({ key, query }),
    );
  }, [key, attempt]);
  const retry = useCallback(() => {
    setState((last) => (last === null ? null : { ...last, query: retrying(last.query) }));
    setAttempt((count) => count + 1);
  }, []);
  return { query: state?.key === key ? state.query : { status: 'loading' }, retry };
}

/** Up to three campuses the member chose, newest first (05 M22), and a way to read them again. */
export function useRecentCampuses(): { query: RecentCampusesQuery; retry: () => void } {
  const [query, setQuery] = useState<RecentCampusesQuery>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(
    () =>
      startRead(
        (signal) =>
          getMyRecentCampuses(getSupabase(), signal).then(
            campusesQuery,
            (): RecentCampusesQuery => FAILED,
          ),
        setQuery,
      ),
    [attempt],
  );
  const retry = useCallback(() => {
    setQuery(retrying);
    setAttempt((count) => count + 1);
  }, []);
  return { query, retry };
}
