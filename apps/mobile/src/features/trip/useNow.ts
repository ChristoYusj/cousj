// The time the trip day checks its buttons against (05 M36: « I'm here », « Absent » and Arrived open at instants
// the server gives): read again every 30 s, so a screen left open sees a button open without a tap.
import { useEffect, useState } from 'react';

export const NOW_TICK_MS = 30_000;

export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), NOW_TICK_MS);
    return () => clearInterval(timer);
  }, []);
  return now;
}
