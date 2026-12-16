// The time the publish pages check the draft against (05 M18 Validation, on M16): read again every 30 s, so a
// page left open does not accept a departure that has fallen inside the minimum lead.
import { useEffect, useState } from 'react';

export const CLOCK_TICK_MS = 30_000;

export function useClock(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), CLOCK_TICK_MS);
    return () => clearInterval(timer);
  }, []);
  return now;
}
