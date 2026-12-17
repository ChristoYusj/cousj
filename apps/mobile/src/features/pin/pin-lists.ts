// M17's two lists (05 M17: Common spots and Recent), read when the picker opens, each once, each under 05 §4.4's
// 10 s limit: list_places for the campus in the link (once it is an active one) and get_my_recent_pins. They are
// optional tools: a failed, malformed or empty read is silent and shows no section, and the map and the tap still
// work. The recent points are personal data: state only, never logged.
import type { Place, RecentPin, RpcResult } from '@cousj/api-client';
import { useCallback, useEffect, useState } from 'react';

export const LIST_READ_LIMIT_MS = 10_000;

export type PlacesReader = (
  campusId: string,
  signal: AbortSignal,
) => Promise<RpcResult<readonly Place[]>>;
export type RecentReader = (signal: AbortSignal) => Promise<RpcResult<readonly RecentPin[]>>;

const NONE: readonly never[] = [];

/** Reads once while `key` holds (a change of key reads again); [] until it answers, and for a failed read. */
function useList<T>(
  read: (signal: AbortSignal) => Promise<RpcResult<readonly T[]>>,
  key: string | null,
): readonly T[] {
  const [items, setItems] = useState<{ key: string; list: readonly T[] } | null>(null);
  useEffect(() => {
    if (key === null) return undefined;
    let live = true;
    const controller = new AbortController();
    const limit = setTimeout(() => controller.abort(), LIST_READ_LIMIT_MS);
    void read(controller.signal)
      .then((result) => {
        if (live && result.error === null) setItems({ key, list: result.data });
      })
      .catch(() => undefined)
      .finally(() => clearTimeout(limit));
    return () => {
      live = false;
      clearTimeout(limit);
      controller.abort();
    };
  }, [read, key]);
  return items !== null && items.key === key ? items.list : NONE;
}

/**
 * Common spots of `campusId` (none is read while it is null) and the member's recent pins (none is read while
 * `recentEnabled` is false). The readers must be stable (module-level), or the lists are read again.
 */
export function usePinLists(
  readPlaces: PlacesReader,
  readRecent: RecentReader,
  campusId: string | null,
  recentEnabled: boolean,
): { places: readonly Place[]; recent: readonly RecentPin[] } {
  const readCampus = useCallback(
    (signal: AbortSignal) => readPlaces(campusId ?? '', signal),
    [readPlaces, campusId],
  );
  const places = useList(readCampus, campusId);
  const recent = useList(readRecent, recentEnabled ? 'recent' : null);
  return { places, recent };
}
