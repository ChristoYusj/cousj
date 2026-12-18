// The trip day's live refresh (B38 part 1d; 05 §8, D7): while the screen is in view it joins trip:<id> and reads the
// trip again (`onChanged`) on each trip.updated, so a booking, a cancel, an edit or an arrival shows without a pull.
// The topic carries no data, so nothing is lost by a missed event as long as the trip is read again after a gap:
// that is when a lost topic joins again, and when the screen comes back into view after being away (the channel
// is removed on blur). The first view and the first join read nothing: useTrip has just read.
import { subscribeTrip } from '@cousj/api-client';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { getSupabase } from '../../lib/supabase';

export function useTripTopic(tripId: string, onChanged: () => void): void {
  // The newest callback is called, so a new `onChanged` does not leave and join the topic again.
  const latest = useRef(onChanged);
  useEffect(() => {
    latest.current = onChanged;
  }, [onChanged]);
  const seen = useRef(false);

  useFocusEffect(
    useCallback(() => {
      if (seen.current) latest.current();
      seen.current = true;
      let lost = false;
      const topic = subscribeTrip(getSupabase(), tripId, {
        onUpdated: () => latest.current(),
        onStatus: (status) => {
          if (status === 'lost') {
            lost = true;
          } else if (lost) {
            lost = false;
            latest.current();
          }
        },
      });
      return () => topic?.unsubscribe();
    }, [tripId]),
  );
}
