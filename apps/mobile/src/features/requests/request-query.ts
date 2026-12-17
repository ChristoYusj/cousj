// M29's read (05 M29 Reads; B33 Z3): get_ride_request under 05 §4.4's 10 s, as useTrip reads its page. not_found
// (a stranger, across a block) and an id that is not a UUID (no call) are their own state; a read left behind is
// aborted and its answer dropped; retry() reads again and an error stays, retrying, until the new answer.
import { getRideRequest, type RpcResult } from '@cousj/api-client';
import type { RideRequestDetail } from '@cousj/schemas';
import { useCallback, useEffect, useState } from 'react';
import type { AppError } from '../../lib/errors';
import { getSupabase } from '../../lib/supabase';

export const RIDE_REQUEST_TIMEOUT_MS = 10_000;

export type RideRequestQuery =
  | { status: 'loading' }
  | { status: 'notFound' }
  | { status: 'error'; error: AppError; retrying: boolean }
  | { status: 'ready'; request: RideRequestDetail };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FAILED: RideRequestQuery = {
  status: 'error',
  error: { code: 'unknown', params: {} },
  retrying: false,
};

function toQuery(result: RpcResult<RideRequestDetail>): RideRequestQuery {
  if (result.error === null) return { status: 'ready', request: result.data };
  if (result.error.code === 'not_found') return { status: 'notFound' };
  const { code, params } = result.error;
  return { status: 'error', error: { code, params: { ...params } }, retrying: false };
}

export function useRideRequest(requestId: string): { query: RideRequestQuery; retry: () => void } {
  // The state names the request it belongs to, so another request's page is never shown under this one.
  const [state, setState] = useState<{ requestId: string; query: RideRequestQuery } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const valid = UUID.test(requestId);
  useEffect(() => {
    if (!valid) return undefined;
    let live = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), RIDE_REQUEST_TIMEOUT_MS);
    void getRideRequest(getSupabase(), requestId, controller.signal)
      .then(toQuery, (): RideRequestQuery => FAILED)
      .then((query) => {
        if (live) setState({ requestId, query });
      })
      .finally(() => clearTimeout(timer));
    return () => {
      live = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [valid, requestId, attempt]);
  const retry = useCallback(() => {
    setState((last) =>
      last !== null && last.query.status === 'error'
        ? { ...last, query: { ...last.query, retrying: true } }
        : last,
    );
    setAttempt((count) => count + 1);
  }, []);
  if (!valid) return { query: { status: 'notFound' }, retry };
  return {
    query: state !== null && state.requestId === requestId ? state.query : { status: 'loading' },
    retry,
  };
}
