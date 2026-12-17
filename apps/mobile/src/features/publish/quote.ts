// M16's publish quote (05 M18 Reads, on M16 since S0-100; 03 §4.3; B15's `trip-quote`, mode publish). Once the
// campus, the direction and the point are known, and again when the departure changes (the drive is
// time-of-day adjusted), the hook asks for a quote after 500 ms of quiet, under 05 §4.4's 10 s limit. A quote
// belongs to the request it was asked for: when the request changes, the held one is dropped, the ask that
// still runs is aborted and its answer ignored (review round 1). `fresh()` hands Publish the held quote while it
// has not expired, else asks at once (the 500 ms wait is then cancelled, and an ask already running for the
// same request is shared), or always asks, with `force`, after publish_trip's quote_expired; it answers with
// the quote or its error. A quoter that throws is `unknown`. The quoter is a port: the
// provider's default is publish-server's `publishQuoter` (B15's `quotePublish`), the tests a fake.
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

/** What `fresh()` answers: the quote, or why there is none. */
export type QuoteOutcome = { quote: PublishQuote; error: null } | { quote: null; error: AppError };

const IDLE: PublishQuoteState = { status: 'idle' };
const LOADING: PublishQuoteState = { status: 'loading' };
const UNKNOWN: AppError = { code: 'unknown', params: {} };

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
  fresh: (options?: { force?: boolean }) => Promise<QuoteOutcome>;
} {
  // The state names the request it belongs to; another request's is never shown.
  const [held, setHeld] = useState<{ key: string | null; state: PublishQuoteState }>({
    key: null,
    state: IDLE,
  });
  const key = keyOf(request);
  const state = key === null ? IDLE : held.key === key ? held.state : LOADING;
  const latest = useRef({ request, quoter, key, state });
  useEffect(() => {
    latest.current = { request, quoter, key, state };
  });
  const serial = useRef(0);
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  const running = useRef<{
    key: string;
    controller: AbortController;
    outcome: Promise<QuoteOutcome>;
  } | null>(null);

  /** Stops the 500 ms wait and the ask that runs; an answer still coming is ignored. */
  const drop = useCallback(() => {
    if (pending.current !== null) clearTimeout(pending.current);
    pending.current = null;
    serial.current += 1;
    running.current?.controller.abort();
    running.current = null;
  }, []);

  const ask = useCallback(
    (force: boolean): Promise<QuoteOutcome> => {
      const { request: current, quoter: quote, key: currentKey } = latest.current;
      if (current === null || currentKey === null)
        return Promise.resolve({ quote: null, error: UNKNOWN });
      if (pending.current !== null) clearTimeout(pending.current);
      pending.current = null;
      if (!force && running.current?.key === currentKey) return running.current.outcome;
      drop();
      const mine = serial.current;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), QUOTE_LIMIT_MS);
      setHeld({ key: currentKey, state: LOADING });
      // The entry is set before the ask starts, so a quoter that throws at once still clears it (round 2).
      const entry = {
        key: currentKey,
        controller,
        outcome: Promise.resolve<QuoteOutcome>({ quote: null, error: UNKNOWN }),
      };
      running.current = entry;
      entry.outcome = (async (): Promise<QuoteOutcome> => {
        let answer: QuoteOutcome;
        try {
          const result = await quote(current, controller.signal);
          answer =
            result.error === null
              ? { quote: result.data, error: null }
              : { quote: null, error: result.error };
        } catch {
          answer = { quote: null, error: UNKNOWN };
        } finally {
          clearTimeout(timer);
        }
        if (mine !== serial.current) return { quote: null, error: UNKNOWN };
        if (running.current === entry) running.current = null;
        setHeld({
          key: currentKey,
          state:
            answer.error === null
              ? { status: 'ready', quote: answer.quote }
              : { status: 'error', error: answer.error },
        });
        return answer;
      })();
      return entry.outcome;
    },
    [drop],
  );

  useEffect(() => {
    drop();
    if (key === null) return undefined;
    pending.current = setTimeout(() => {
      pending.current = null;
      void ask(false);
    }, QUOTE_DEBOUNCE_MS);
    return () => {
      if (pending.current !== null) clearTimeout(pending.current);
      pending.current = null;
    };
  }, [key, ask, drop]);

  // The screen gone: whatever still runs is aborted, and its answer dropped.
  useEffect(() => drop, [drop]);

  const fresh = useCallback(
    (options: { force?: boolean } = {}): Promise<QuoteOutcome> => {
      const shown = latest.current.state;
      if (
        options.force !== true &&
        shown.status === 'ready' &&
        Date.parse(shown.quote.expiresAt) > Date.now()
      ) {
        return Promise.resolve({ quote: shown.quote, error: null });
      }
      return ask(options.force === true);
    },
    [ask],
  );

  return { state, fresh };
}
