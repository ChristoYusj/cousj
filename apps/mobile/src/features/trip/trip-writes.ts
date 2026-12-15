// The driver's trip writes as hooks (B36 part 4c; 05 §2: a screen calls hooks, the hooks call the api-client;
// 05 M30). useUpdateTrip sends update_trip (M30's Save changes) with the edit_seq the driver saw (05 S-STALE:
// another edit since is version_conflict), the seats and the note only, so no quote and no late risk. Under
// 05 §4.4's 10 s, one idempotency key per thing asked (request-mutations' useWrite, 03 §4.5). The note is
// personal data: sent, never logged.
import { updateTrip } from '@cousj/api-client';
import { useCallback } from 'react';
import type { AppError } from '../../lib/errors';
import { getSupabase } from '../../lib/supabase';
import { appError, useWrite } from './request-mutations';

const UNKNOWN: AppError = { code: 'unknown', params: {} };

export type UpdateTripResult =
  { ok: true; editSeq: number; notified: number } | { ok: false; error: AppError };

/** What M30 changes today: the seats and the note (trimmed; null clears it). The times and the pin wait for
 * trip-quote's `edit` mode. */
export interface SeatsNotePatch {
  seatsTotal?: number;
  notes?: string | null;
}

/** M30's Save changes. */
export function useUpdateTrip(): {
  submitting: boolean;
  update: (input: {
    tripId: string;
    expectedEditSeq: number;
    patch: SeatsNotePatch;
  }) => Promise<UpdateTripResult | null>;
} {
  const { submitting, run } = useWrite();
  const update = useCallback(
    (input: { tripId: string; expectedEditSeq: number; patch: SeatsNotePatch }) =>
      run(
        JSON.stringify([input.tripId, input.expectedEditSeq, input.patch]),
        async (clientRequestId, signal): Promise<UpdateTripResult> => {
          try {
            const result = await updateTrip(
              getSupabase(),
              {
                tripId: input.tripId,
                expectedEditSeq: input.expectedEditSeq,
                patch: input.patch,
                routeQuoteId: null,
                ackLateRisk: false,
                clientRequestId,
              },
              signal,
            );
            return result.error === null
              ? { ok: true, editSeq: result.data.editSeq, notified: result.data.notified }
              : { ok: false, error: appError(result.error) };
          } catch {
            return { ok: false, error: UNKNOWN };
          }
        },
        (answer) => answer.ok,
      ),
    [run],
  );
  return { submitting, update };
}
