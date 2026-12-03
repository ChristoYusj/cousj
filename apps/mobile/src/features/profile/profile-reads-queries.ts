// The person card's (M35) and the faculty picker's (M44) reads as hooks (B26; 05 §2: a screen calls hooks, the
// hooks call the api-client). Kept apart from the own profile's queries.ts, and named after the api-client's
// profile-reads.ts. Each read runs under 05 §4.4's 10 s (a call that hears nothing for 10 s is `timeout`); a
// read still running when the screen goes, or when the person card's userId changes, is aborted and its answer
// dropped. usePersonCard makes `not_found`, the server's one answer for a member outside the caller's ride
// context, a blocked one and an unknown id (08 §6.4), its own notFound state, so the route shows M68 and never
// says "blocked" (05 M68); an id that is not a UUID (a bad deep link) is notFound with no call. The card holds
// what @cousj/schemas kept: `verified` as a boolean only, no date, no role. useFaculties reads list_faculties
// once per mount. retry() reads again; the error stays, `retrying`, until the new answer comes (07 ErrorState).
import {
  getPersonCard,
  listFaculties,
  type Faculty,
  type PersonCard,
  type RpcResult,
} from '@cousj/api-client';
import { useCallback, useEffect, useState } from 'react';
import type { AppError } from '../../lib/errors';
import { getSupabase } from '../../lib/supabase';

export const PROFILE_READ_TIMEOUT_MS = 10_000;

export type PersonCardQuery =
  | { status: 'loading' }
  | { status: 'notFound' }
  | { status: 'error'; error: AppError; retrying: boolean }
  | { status: 'ready'; card: PersonCard };

export type FacultiesQuery =
  | { status: 'loading' }
  | { status: 'error'; error: AppError; retrying: boolean }
  | { status: 'ready'; faculties: readonly Faculty[] };

// A call that rejected (a client set to throw): nothing it said is kept.
const FAILED = {
  status: 'error',
  error: { code: 'unknown', params: {} },
  retrying: false,
} as const;

// The shape of a member id; anything else never reaches the server.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Starts one read under the time limit and gives the effect's clean-up: it aborts the read, and its query
 * reaches `settle` only while the read is current.
 */
function startRead<Q>(read: (signal: AbortSignal) => Promise<Q>, settle: (query: Q) => void) {
  let live = true;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROFILE_READ_TIMEOUT_MS);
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

function cardQuery(result: RpcResult<PersonCard>): PersonCardQuery {
  if (result.error === null) return { status: 'ready', card: result.data };
  if (result.error.code === 'not_found') return { status: 'notFound' };
  return { status: 'error', error: result.error, retrying: false };
}

function facultiesQuery(result: RpcResult<readonly Faculty[]>): FacultiesQuery {
  return result.error === null
    ? { status: 'ready', faculties: result.data }
    : { status: 'error', error: result.error, retrying: false };
}

/** Another member's card (05 M35), and a way to read it again. */
export function usePersonCard(userId: string): { query: PersonCardQuery; retry: () => void } {
  // The state names the id it belongs to, so another id's card or error is never shown under this one.
  const [state, setState] = useState<{ userId: string; query: PersonCardQuery } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!UUID.test(userId)) return undefined;
    return startRead(
      (signal) =>
        getPersonCard(getSupabase(), userId, signal).then(cardQuery, (): PersonCardQuery => FAILED),
      (query) => setState({ userId, query }),
    );
  }, [userId, attempt]);
  const retry = useCallback(() => {
    setState((last) => (last === null ? null : { ...last, query: retrying(last.query) }));
    setAttempt((count) => count + 1);
  }, []);
  if (!UUID.test(userId)) return { query: { status: 'notFound' }, retry };
  return { query: state?.userId === userId ? state.query : { status: 'loading' }, retry };
}

/** The active faculties for M44's picker, in the server's order, and a way to read them again. */
export function useFaculties(): { query: FacultiesQuery; retry: () => void } {
  const [query, setQuery] = useState<FacultiesQuery>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(
    () =>
      startRead(
        (signal) =>
          listFaculties(getSupabase(), signal).then(facultiesQuery, (): FacultiesQuery => FAILED),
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
