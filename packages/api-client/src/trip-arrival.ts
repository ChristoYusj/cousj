// B38's arrival calls (03 §4.7, §3.9; 05 M36, M40; 09 §2.6): reportArrival (the driver's « Arrived » and
// « Dropped off ») and confirmArrival (the passenger's « I've arrived safely »). Each is one call under the caller's
// abort signal, parsed with @cousj/schemas and settled as the first run's reads are (first-run-reads.ts). An answer
// for another trip, booking or seat than the one sent is a fault, never taken for this one's. A key (`clientEventId`) is the
// caller's: one per tap, so a retry of the same tap returns its first answer. The app's arrival is a driver tap
// only: the geofence source and the evidence are B38c's, so neither is sent. No coordinate, code or key is logged.
import {
  parseArrivalConfirmed,
  parseArrivalReport,
  type ArrivalConfirmed,
  type ArrivalReport,
} from '@cousj/schemas';
import type { Database } from './database.types.ts';
import { settle, type Pending, type RpcResult } from './first-run-reads.ts';

type Functions = Database['public']['Functions'];

// The generated types make every argument without a SQL default required and non-null. report_arrival takes null (a
// trip-level arrival), so its two arguments are widened here and nothing else.
type ReportArrivalArgs = Omit<
  Functions['report_arrival']['Args'],
  'p_booking_ids' | 'p_client_ts'
> & {
  p_booking_ids: string[] | null;
  p_client_ts: string | null;
};

/** The part of a client the two calls use; a SupabaseClient typed with the generated Database has it. */
export interface TripArrivalClient {
  rpc(
    name: 'report_arrival',
    args: ReportArrivalArgs,
  ): { abortSignal(signal: AbortSignal): Pending };
  rpc(
    name: 'confirm_arrival',
    args: Functions['confirm_arrival']['Args'],
  ): { abortSignal(signal: AbortSignal): Pending };
}

/** What M36's « Arrived » and « Dropped off » send. */
export interface ReportArrivalInput {
  tripId: string;
  /** null is the trip-level « Arrived » (every seat on board); a list (1 to 8 seats) is « Dropped off ». */
  bookingIds: string[] | null;
  /** One key per tap. */
  clientEventId: string;
  /** The device's time of the tap, as an ISO 8601 instant; the server never trusts it past its own receipt. */
  clientTs: string;
  /** Set only after the driver confirmed an early tap (`confirm_early_required`). */
  confirmEarly?: boolean;
}

/** The driver's « Arrived » or « Dropped off ». The source is always `driver_tap` and the evidence stays empty. */
export async function reportArrival(
  client: TripArrivalClient,
  input: ReportArrivalInput,
  signal: AbortSignal,
): Promise<RpcResult<ArrivalReport>> {
  const args: ReportArrivalArgs = {
    p_trip_id: input.tripId,
    p_booking_ids: input.bookingIds,
    p_source: 'driver_tap',
    p_client_event_id: input.clientEventId,
    p_client_ts: input.clientTs,
    ...(input.confirmEarly === true ? { p_confirm_early: true } : {}),
  };
  const answer = await client.rpc('report_arrival', args).abortSignal(signal);
  const named = input.bookingIds?.map((id) => id.toLowerCase());
  return settle(answer, signal, (data) => {
    const report = parseArrivalReport(data);
    if (report === null || named === undefined) return report;
    // A seat the call never named cannot be in its answer.
    const ids = [...report.completedBookingIds, ...report.disputedBookingIds];
    return ids.every((id) => named.includes(id.toLowerCase())) ? report : null;
  });
}

/** What M40's « I've arrived safely » sends. */
export interface ConfirmArrivalInput {
  bookingId: string;
  /** One key per tap. */
  clientEventId: string;
  /** The device's time of the tap (ISO 8601); left out, the server uses its own. */
  clientTs?: string;
}

/** The passenger's « I've arrived safely »; completes the seat if the driver had not. */
export async function confirmArrival(
  client: TripArrivalClient,
  input: ConfirmArrivalInput,
  signal: AbortSignal,
): Promise<RpcResult<ArrivalConfirmed>> {
  const answer = await client
    .rpc('confirm_arrival', {
      p_booking_id: input.bookingId,
      p_client_event_id: input.clientEventId,
      ...(input.clientTs === undefined ? {} : { p_client_ts: input.clientTs }),
    })
    .abortSignal(signal);
  const bookingId = input.bookingId.toLowerCase();
  return settle(answer, signal, (data) => {
    const done = parseArrivalConfirmed(data);
    return done !== null && done.bookingId.toLowerCase() === bookingId ? done : null;
  });
}
