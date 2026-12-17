// M17's start point from the member's own history (05 M17: the picker opens near where they last placed a point):
// the newest of get_my_recent_pins, read once under 05 §4.4's 10 s limit. A failed or empty read is silent: the
// picker keeps its first start. The point is personal data: state only, never logged.
import type { RecentPin, RpcResult } from '@cousj/api-client';
import { useEffect, useState } from 'react';
import type { LatLng } from '../../map';

export const RECENT_READ_LIMIT_MS = 10_000;

export type RecentReader = (signal: AbortSignal) => Promise<RpcResult<readonly RecentPin[]>>;

/** The newest recent pin once it is read, else null; `enabled` false reads nothing. */
export function useNewestRecentPin(read: RecentReader, enabled: boolean): LatLng | null {
  const [point, setPoint] = useState<LatLng | null>(null);
  useEffect(() => {
    if (!enabled) return undefined;
    let live = true;
    const controller = new AbortController();
    const limit = setTimeout(() => controller.abort(), RECENT_READ_LIMIT_MS);
    void read(controller.signal)
      .then((result) => {
        const newest = result.error === null ? result.data[0] : undefined;
        if (live && newest !== undefined)
          setPoint({ lat: newest.point.lat, lng: newest.point.lng });
      })
      .catch(() => undefined)
      .finally(() => clearTimeout(limit));
    return () => {
      live = false;
      clearTimeout(limit);
      controller.abort();
    };
  }, [read, enabled]);
  return point;
}
