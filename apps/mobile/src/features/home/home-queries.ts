// Home's read (05 M11 Reads, §7.2 ['home']; B30): get_home through @cousj/api-client, under the 10 s limit,
// read again each time Home is focused (a request answered, a seat booked or a trip edited elsewhere shows on
// return). A failed read keeps nothing: Home then draws the card at rest, which needs no read (S0-88).
import { getHome, type Home } from '@cousj/api-client';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { getSupabase } from '../../lib/supabase';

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
