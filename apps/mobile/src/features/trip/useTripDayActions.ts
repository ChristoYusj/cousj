// The driver's trip-day taps as a hook (05 §2: a screen calls hooks, the hooks call the api-client; 05 M36): Start
// trip, « I'm here », « Absent » and Arrived, each one write at a time under 05 §4.4's 10 s (request-mutations'
// useWrite). Each tap sends a client event id made at the first send and kept while the same tap is asked again
// after a failure, so a retry that did reach the server returns its first answer (03 §1.4); a success starts a
// new id. A success reads the trip again. The server's `too_early` comes back with its `opens_at`, shown as a time;
// an Arrived the server finds earlier than the trip could arrive (`confirm_early_required`) is kept as `early`
// until the driver confirms it. Nothing here logs an id or a booking.
import {
  markAbsent,
  reportArrival,
  signalAtPickup,
  startTrip,
  type RpcResult,
} from '@cousj/api-client';
import { tk } from '@cousj/i18n';
import { useCallback, useState } from 'react';
import { errorText, type AppError } from '../../lib/errors';
import { getSupabase } from '../../lib/supabase';
import { formatTime } from '../../lib/time';
import { appError, useWrite } from './request-mutations';

const REF = 'M36';
const TOO_EARLY = tk('tripday.tooEarly');

/** What a refused tap shows: a sentence (key and values), or the early Arrived waiting for its confirmation. */
export type DayNotice =
  { kind: 'error'; key: string; params: Record<string, string | number> } | { kind: 'early' };

function noticeOf(error: AppError): DayNotice {
  if (error.code === 'confirm_early_required') return { kind: 'early' };
  if (error.code === 'too_early') {
    const opens = error.params?.['opens_at'];
    const at = typeof opens === 'string' ? new Date(opens) : undefined;
    if (at !== undefined && !Number.isNaN(at.getTime())) {
      return { kind: 'error', key: TOO_EARLY, params: { time: formatTime(at) } };
    }
  }
  const text = errorText(error, REF);
  return { kind: 'error', key: text.key, params: text.params };
}

export interface TripDayActions {
  busy: boolean;
  notice: DayNotice | null;
  start: () => void;
  here: (bookingId: string) => void;
  absent: (bookingId: string) => void;
  /** `confirmEarly` after the driver confirmed an early tap. */
  arrived: (confirmEarly?: boolean) => void;
}

export function useTripDayActions(tripId: string, onChanged: () => void): TripDayActions {
  const { submitting, run } = useWrite();
  const [notice, setNotice] = useState<DayNotice | null>(null);

  const send = useCallback(
    async (
      asked: string,
      call: (eventId: string, signal: AbortSignal) => Promise<RpcResult<unknown>>,
    ) => {
      setNotice(null);
      let answer: RpcResult<unknown> | null;
      try {
        answer = await run(asked, call, (result) => result.error === null);
      } catch {
        setNotice(noticeOf({ code: 'network', params: {} }));
        return;
      }
      if (answer === null) return;
      if (answer.error === null) onChanged();
      else setNotice(noticeOf(appError(answer.error)));
    },
    [run, onChanged],
  );

  return {
    busy: submitting,
    notice,
    start: () => void send('start', (_id, signal) => startTrip(getSupabase(), { tripId }, signal)),
    here: (bookingId) =>
      void send(`here:${bookingId}`, (clientEventId, signal) =>
        signalAtPickup(getSupabase(), { bookingId, clientEventId }, signal),
      ),
    absent: (bookingId) =>
      void send(`absent:${bookingId}`, (clientEventId, signal) =>
        markAbsent(getSupabase(), { bookingId, clientEventId }, signal),
      ),
    arrived: (confirmEarly = false) =>
      void send(`arrived:${String(confirmEarly)}`, (clientEventId, signal) =>
        reportArrival(
          getSupabase(),
          {
            tripId,
            bookingIds: null,
            clientEventId,
            clientTs: new Date().toISOString(),
            ...(confirmEarly ? { confirmEarly: true } : {}),
          },
          signal,
        ),
      ),
  };
}
