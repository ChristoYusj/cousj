// Home's read (05 M11 Reads, §7.2 ['home']; B30): get_home through @cousj/api-client, under the 10 s limit,
// read again each time Home is focused (a request answered, a seat booked or a trip edited elsewhere shows on
// return). A failed read keeps nothing: Home then draws the card at rest, which needs no read (S0-88).
// useHomeBell is the bell's unread count (get_unread_counts, B25), read again on the same returns.
import { getHome, type Home } from '@cousj/api-client';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { getSupabase } from '../../lib/supabase';
import { useBellCount } from '../notifications';

const READ_TIMEOUT_MS = 10_000;

export type HomeQuery =
  | { status: 'loading' }
  | { status: 'error' }
  // readAt: when the answer came, Home's clock for "Today" and "Tomorrow" (a tab left open overnight).
  | { status: 'ready'; home: Home; readAt: Date };

export function useHome(): HomeQuery {
  const [query, setQuery] = useState<HomeQuery>({ status: 'loading' });
  useFocusEffect(
    useCallback(() => {
      let live = true;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), READ_TIMEOUT_MS);
      void getHome(getSupabase(), controller.signal)
        .then(
          (result): HomeQuery =>
            result.error === null
              ? { status: 'ready', home: result.data, readAt: new Date() }
              : { status: 'error' },
          (): HomeQuery => ({ status: 'error' }),
        )
        .then((next) => {
          if (live) setQuery(next);
        })
        .finally(() => clearTimeout(timer));
      return () => {
        live = false;
        clearTimeout(timer);
        controller.abort();
      };
    }, []),
  );
  return query;
}

/** Home's bell: the unread inbox rows, 0 until the first read answers; read again each time Home regains focus. */
export function useHomeBell(): number {
  const client = useMemo(() => getSupabase(), []);
  const { count, refetch } = useBellCount(client);
  // The bell's own mount makes the first read: the first focus, which comes with it, asks for no second one.
  const mounted = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (mounted.current) refetch();
      else mounted.current = true;
    }, [refetch]),
  );
  return count ?? 0;
}
