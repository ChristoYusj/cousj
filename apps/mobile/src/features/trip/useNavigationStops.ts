// M37's read (05 M37 Reads; B38): get_navigation_stops through @cousj/api-client under 05 §4.4's 10 s, as useTrip
// reads a trip. `not_found` (anyone but the driver) and a trip with no stop left are one state, `empty`: there
// is nothing to navigate to. An id that is not a UUID is empty with no call. A read left behind (another id, the
// page gone) is aborted and its answer dropped. refetch() reads again; an error stays, retrying, until then.
// The stops' coordinates are held in state only to be handed to the maps app: nothing is logged or stored.
import { getNavigationStops, type NavigationStop, type RpcResult } from '@cousj/api-client';
import { useCallback, useEffect, useState } from 'react';
import type { AppError } from '../../lib/errors';
import { getSupabase } from '../../lib/supabase';

export const STOPS_READ_TIMEOUT_MS = 10_000;

export type StopsQuery =
  | { status: 'loading' }
  | { status: 'empty' }
  | { status: 'error'; error: AppError; retrying: boolean }
  | { status: 'ready'; stops: NavigationStop[] };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FAILED: StopsQuery = {
  status: 'error',
  error: { code: 'unknown', params: {} },
  retrying: false,
};

function stopsQuery(result: RpcResult<{ stops: NavigationStop[] }>): StopsQuery {
  if (result.error === null) {
    return result.data.stops.length === 0
      ? { status: 'empty' }
      : { status: 'ready', stops: result.data.stops };
  }
  if (result.error.code === 'not_found') return { status: 'empty' };
  return { status: 'error', error: result.error, retrying: false };
}

export function useNavigationStops(tripId: string): { query: StopsQuery; refetch: () => void } {
  // The state names the trip it belongs to, so another trip's stops are never handed over.
  const [state, setState] = useState<{ tripId: string; query: StopsQuery } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!UUID.test(tripId)) return undefined;
    let live = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), STOPS_READ_TIMEOUT_MS);
    void getNavigationStops(getSupabase(), tripId, controller.signal)
      .then(stopsQuery, (): StopsQuery => FAILED)
      .then((query) => {
        if (live) setState({ tripId, query });
      })
      .finally(() => clearTimeout(timer));
    return () => {
      live = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [tripId, attempt]);
  const refetch = useCallback(() => {
    setState((last) =>
      last !== null && last.query.status === 'error'
        ? { ...last, query: { ...last.query, retrying: true } }
        : last,
    );
    setAttempt((count) => count + 1);
  }, []);
  if (!UUID.test(tripId)) return { query: { status: 'empty' }, refetch };
  return { query: state?.tripId === tripId ? state.query : { status: 'loading' }, refetch };
}
