// M17's point check (05 M17 Reads and States; 03 §4.3; 04 §3.3.1; B27 part 2a, trip-quote's mode `pin`). Once the
// request is known (the campus, the direction, the purpose and the point under the pin), the hook asks for the
// check after 400 ms of quiet, under 05 §4.4's 10 s limit (the ask is then aborted, which the client answers as
// `timeout`). A check belongs to its request: when the pin moves, the ask that waits or runs is dropped (the one
// running is aborted) and its answer ignored, and the state is `checking` until the new point's answer comes; the
// screen gone does the same. An answer or a refusal is held only for the point it was asked for, so a refused
// point stops holding Confirm once the pin leaves it. A quoter that throws is `unknown`. The quoter is a port:
// the route passes @cousj/api-client's `quotePin`, the tests a fake. The point is personal data: it lives in this
// state only, never in a log or an error.
import type { PinQuote, RpcResult } from '@cousj/api-client';
import { useEffect, useRef, useState } from 'react';
import type { AppError } from '../../lib/errors';
import type { PinPurpose } from '../../lib/pin-result';

/** The camera must rest this long before the point is asked for (05 M17: the pin moves under a fixed centre). */
export const PIN_CHECK_DEBOUNCE_MS = 400;
/** 05 §4.4's limit for a read. */
export const PIN_CHECK_LIMIT_MS = 10_000;

export interface PinCheckRequest {
  campusId: string;
  direction: 'to_campus' | 'from_campus';
  purpose: PinPurpose;
  /** The map's centre. */
  point: { lat: number; lng: number };
}

export type PinQuoter = (
  request: PinCheckRequest,
  signal: AbortSignal,
) => Promise<RpcResult<PinQuote>>;

export type PinCheckState =
  | { status: 'idle' }
  | { status: 'checking' }
  /** `point` is the pin's own point, to 5 decimals: what stands in for the road point when there is none. */
  | { status: 'ready'; quote: PinQuote; point: { lat: number; lng: number } }
  | { status: 'error'; error: AppError };

const IDLE: PinCheckState = { status: 'idle' };
const CHECKING: PinCheckState = { status: 'checking' };
const UNKNOWN: AppError = { code: 'unknown', params: {} };

/** The server's own precision (about 1 m): the key and the answer's point are read at it. */
const round5 = (n: number): number => Math.round(n * 1e5) / 1e5;

function keyOf(request: PinCheckRequest | null): string | null {
  if (request === null) return null;
  const { campusId, direction, purpose, point } = request;
  return [campusId, direction, purpose, round5(point.lat), round5(point.lng)].join('|');
}

export function usePinCheck(quoter: PinQuoter, request: PinCheckRequest | null): PinCheckState {
  // The state names the request it belongs to; another request's is never shown.
  const [held, setHeld] = useState<{ key: string | null; state: PinCheckState }>({
    key: null,
    state: IDLE,
  });
  const key = keyOf(request);
  const latest = useRef({ request, quoter });
  useEffect(() => {
    latest.current = { request, quoter };
  });

  useEffect(() => {
    if (key === null) return undefined;
    let live = true;
    const controller = new AbortController();
    let limit: ReturnType<typeof setTimeout> | null = null;
    const wait = setTimeout(() => {
      const { request: current, quoter: quote } = latest.current;
      if (current === null) return;
      const point = { lat: round5(current.point.lat), lng: round5(current.point.lng) };
      limit = setTimeout(() => controller.abort(), PIN_CHECK_LIMIT_MS);
      void (async (): Promise<PinCheckState> => {
        try {
          const result = await quote({ ...current, point }, controller.signal);
          return result.error === null
            ? { status: 'ready', quote: result.data, point }
            : { status: 'error', error: result.error };
        } catch {
          return { status: 'error', error: UNKNOWN };
        }
      })().then((state) => {
        if (limit !== null) clearTimeout(limit);
        if (live) setHeld({ key, state });
      });
    }, PIN_CHECK_DEBOUNCE_MS);
    return () => {
      live = false;
      clearTimeout(wait);
      if (limit !== null) clearTimeout(limit);
      controller.abort();
    };
  }, [key]);

  if (key === null) return IDLE;
  return held.key === key ? held.state : CHECKING;
}
