// M16's publish quote (05 M18 Reads, on M16 since S0-100; 03 §4.3; B15's `trip-quote`, mode publish). Once the
// campus, the direction and the point are known, and again when the departure changes (the drive is
// time-of-day adjusted), the hook asks for a quote after 500 ms of quiet, under 05 §4.4's 10 s limit. Each
// request is numbered: an older answer never replaces a newer request's, and a request left behind (a newer
// one, the screen gone) is aborted. `fresh()` hands Publish a quote that has not expired, asking again when the
// held one has (or always, with `force`, after publish_trip's quote_expired). The quoter is a port: the route
// passes B15's `quotePublish`, the tests a fake.
import type { RpcResult } from '@cousj/api-client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppError } from '../../lib/errors';
import type { TripDirection } from '../../ui';

/** What M16 to M20 need of a publish quote. */
export interface PublishQuote {
  quoteId: string;
  /** The usual drive, in seconds (M16's "Usually 22 min" and the promise check). */
  durationS: number;
  /** ISO 8601: after it, publish_trip refuses the quote. */
  expiresAt: string;
  /** The route as an encoded polyline (precision 5), for M20's map; null when none came. */
  route: string | null;
}

export interface PublishQuoteRequest {
  campusId: string;
  direction: TripDirection;
  /** The form's point, to 5 decimals. */
  point: { lat: number; lng: number };
  /** The departure once it is chosen. */
  departureAt: Date | null;
}

export type PublishQuoter = (
  request: PublishQuoteRequest,
  signal: AbortSignal,
) => Promise<RpcResult<PublishQuote>>;

export type PublishQuoteState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; quote: PublishQuote }
  | { status: 'error'; error: AppError };

const IDLE: PublishQuoteState = { status: 'idle' };

export const QUOTE_DEBOUNCE_MS = 500;
export const QUOTE_LIMIT_MS = 10_000;

/** A request's identity: the same campus, direction, point and departure ask the same quote. */
function keyOf(request: PublishQuoteRequest | null): string | null {
  if (request === null) return null;
  const { campusId, direction, point, departureAt } = request;
  return [campusId, direction, point.lat, point.lng, departureAt?.getTime() ?? ''].join('|');
}

export function usePublishQuote(
  quoter: PublishQuoter,
  request: PublishQuoteRequest | null,
): {
  state: PublishQuoteState;
  fresh: (options?: { force?: boolean }) => Promise<PublishQuote | null>;
} {
  const [held, setState] = useState<PublishQuoteState>(IDLE);
  const key = keyOf(request);
  // With no request there is nothing to quote, whatever an earlier request left.
  const state = key === null ? IDLE : held;
  const latest = useRef({ request, quoter, state });
  useEffect(() => {
    latest.current = { request, quoter, state };
  });
  const serial = useRef(0);
  const running = useRef<AbortController | null>(null);

  const ask = useCallback(async (): Promise<PublishQuote | null> => {
    const { request: current, quoter: ask } = latest.current;
    if (current === null) return null;
    serial.current += 1;
    const mine = serial.current;
    running.current?.abort();
    const controller = new AbortController();
    running.current = controller;
    const timer = setTimeout(() => controller.abort(), QUOTE_LIMIT_MS);
    setState({ status: 'loading' });
    try {
      const result = await ask(current, controller.signal);
      if (mine !== serial.current) return null;
      if (result.error !== null) {
        setState({ status: 'error', error: result.error });
        return null;
      }
      setState({ status: 'ready', quote: result.data });
      return result.data;
    } finally {
      clearTimeout(timer);
      if (running.current === controller) running.current = null;
    }
  }, []);

  useEffect(() => {
    if (key === null) {
      serial.current += 1;
      running.current?.abort();
      return undefined;
    }
    const timer = setTimeout(() => void ask(), QUOTE_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [key, ask]);

  // The screen gone: whatever still runs is aborted, and its answer dropped.
  useEffect(
    () => () => {
      serial.current += 1;
      running.current?.abort();
    },
    [],
  );

  const fresh = useCallback(
    async (options: { force?: boolean } = {}): Promise<PublishQuote | null> => {
      const shown = latest.current.state;
      if (
        options.force !== true &&
        shown.status === 'ready' &&
        Date.parse(shown.quote.expiresAt) > Date.now()
      ) {
        return shown.quote;
      }
      return ask();
    },
    [ask],
  );

  return { state, fresh };
}
