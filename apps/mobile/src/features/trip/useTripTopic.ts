// The trip day's live refresh (B38 part 1d; 05 §8, D7): while the screen is in view it joins trip:<id> and reads the
// trip again (`onChanged`) on each trip.updated, so a booking, a cancel, an edit or an arrival shows without a pull.
// The topic carries no data, so nothing is lost by a missed event as long as the trip is read again after a gap:
// that is when a lost topic joins again, and when the screen comes back into view after being away (the channel
// is removed on blur), and when the topic first joins, since a change made after useTrip's read and before the join
// was never sent to this client (Opus critique round 1, finding 1).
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
      const topic = subscribeTrip(getSupabase(), tripId, {
        onUpdated: () => latest.current(),
        onStatus: (status) => {
          if (status === 'joined') latest.current();
        },
      });
      return () => topic?.unsubscribe();
    }, [tripId]),
  );
}
