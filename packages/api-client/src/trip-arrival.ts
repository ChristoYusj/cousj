// B38's arrival and contest calls (03 §4.7, §3.9, §3.12; 05 M36, M40, M41; 09 §2.6): reportArrival (the driver's
// « Arrived » and « Dropped off »), confirmArrival (the passenger's « I've arrived safely »), interruptTrip,
// openContest and withdrawContest. Each is one call under the caller's abort signal, parsed with @cousj/schemas and
// settled as the first run's reads are (first-run-reads.ts). An answer for another trip, booking, seat or dispute
// than the one sent is a fault, never taken for this one's. A key (`clientEventId`, `clientRequestId`) is the
// caller's: one per tap, so a retry of the same tap returns its first answer. The app's arrival is a driver tap
// only: the geofence source and the evidence are B38c's, so neither is sent. No coordinate, code or key is logged.
import {
  parseArrivalConfirmed,
  parseArrivalReport,
  parseContestOpened,
  parseContestWithdrawn,
  parseTripInterrupted,
  type ArrivalConfirmed,
  type ArrivalReport,
  type ContestOpened,
  type ContestReasonCode,
  type ContestSubject,
  type ContestWithdrawn,
  type InterruptReason,
  type TripInterrupted,
} from '@cousj/schemas';
import type { Database } from './database.types.ts';
import { settle, type Pending, type RpcResult } from './first-run-reads.ts';

type Functions = Database['public']['Functions'];

// The generated types make every argument without a SQL default required and non-null. These three take null (a
// trip-level arrival, no note), so their arguments are widened here and nothing else.
type ReportArrivalArgs = Omit<
  Functions['report_arrival']['Args'],
  'p_booking_ids' | 'p_client_ts'
> & {
  p_booking_ids: string[] | null;
  p_client_ts: string | null;
};
type InterruptTripArgs = Omit<Functions['interrupt_trip']['Args'], 'p_note'> & {
  p_note: string | null;
};
type OpenContestArgs = Omit<Functions['open_contest']['Args'], 'p_note'> & {
  p_note: string | null;
};

/** The part of a client the five calls use; a SupabaseClient typed with the generated Database has it. */
export interface TripArrivalClient {
  rpc(
    name: 'report_arrival',
    args: ReportArrivalArgs,
  ): { abortSignal(signal: AbortSignal): Pending };
  rpc(
    name: 'confirm_arrival',
    args: Functions['confirm_arrival']['Args'],
  ): { abortSignal(signal: AbortSignal): Pending };
  rpc(
    name: 'interrupt_trip',
    args: InterruptTripArgs,
  ): { abortSignal(signal: AbortSignal): Pending };
  rpc(name: 'open_contest', args: OpenContestArgs): { abortSignal(signal: AbortSignal): Pending };
  rpc(
    name: 'withdraw_contest',
    args: Functions['withdraw_contest']['Args'],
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

/** What M50's Urgence sheet sends. */
export interface InterruptTripInput {
  tripId: string;
  reason: InterruptReason;
  /** The driver's note (500 characters at most); empty or only spaces sends none, since the server refuses ''. */
  note?: string | undefined;
  /** One key per confirmation. */
  clientEventId: string;
}

/** The driver ends a running trip; the server cancels it or sends the seats on board to staff by the reason. */
export async function interruptTrip(
  client: TripArrivalClient,
  input: InterruptTripInput,
  signal: AbortSignal,
): Promise<RpcResult<TripInterrupted>> {
  const note = input.note?.trim() ?? '';
  const answer = await client
    .rpc('interrupt_trip', {
      p_trip_id: input.tripId,
      p_reason: input.reason,
      p_note: note === '' ? null : note,
      p_client_event_id: input.clientEventId,
    })
    .abortSignal(signal);
  const tripId = input.tripId.toLowerCase();
  return settle(answer, signal, (data) => {
    const done = parseTripInterrupted(data);
    return done !== null && done.tripId.toLowerCase() === tripId ? done : null;
  });
}

/** What M41's contest sheet sends. */
export interface OpenContestInput {
  bookingId: string;
  subject: ContestSubject;
  reasonCode: ContestReasonCode;
  /** An optional note (500 characters at most); empty or only spaces sends none. */
  note?: string | undefined;
  /** One key per submit: a repeated tap or a retry returns the same dispute. */
  clientRequestId: string;
}

/** Contests a no-show mark inside its window (`too_late` with `detail.closed_at` once it has closed). */
export async function openContest(
  client: TripArrivalClient,
  input: OpenContestInput,
  signal: AbortSignal,
): Promise<RpcResult<ContestOpened>> {
  const note = input.note?.trim() ?? '';
  const answer = await client
    .rpc('open_contest', {
      p_booking_id: input.bookingId,
      p_subject: input.subject,
      p_reason_code: input.reasonCode,
      p_note: note === '' ? null : note,
      p_client_request_id: input.clientRequestId,
    })
    .abortSignal(signal);
  const bookingId = input.bookingId.toLowerCase();
  return settle(answer, signal, (data) => {
    const done = parseContestOpened(data);
    return done !== null && done.bookingId.toLowerCase() === bookingId ? done : null;
  });
}

/** The opener withdraws an open contest; the booking goes back to the state it had. */
export async function withdrawContest(
  client: TripArrivalClient,
  disputeId: string,
  signal: AbortSignal,
): Promise<RpcResult<ContestWithdrawn>> {
  const answer = await client
    .rpc('withdraw_contest', { p_dispute_id: disputeId })
    .abortSignal(signal);
  const id = disputeId.toLowerCase();
  return settle(answer, signal, (data) => {
    const done = parseContestWithdrawn(data);
    return done !== null && done.disputeId.toLowerCase() === id ? done : null;
  });
}
