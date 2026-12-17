// B38's day actions (03 §4.7; 05 M36, M37; 09 §2.6): startTrip, signalAtPickup, markBoarded, getPickupCode,
// submitPickupCode, markAbsent and reportDriverNoShow. Each is one call under the caller's abort signal, parsed with
// @cousj/schemas and settled as the first run's reads are (first-run-reads.ts). Every write but start_trip takes a
// client event id from the caller: one per tap, so a retry returns the first answer (03 §1.4); for submitPickupCode a
// fresh one per tap, never reused after a wrong code. Nothing here logs or keeps a code or an id, and an answer for
// another trip or booking than the one sent is a fault, never taken for this one's.
import {
  parseAtPickup,
  parseBoarded,
  parseNoShowOutcome,
  parsePickupCode,
  parsePickupCodeAnswer,
  parseTripStarted,
  type AtPickup,
  type Boarded,
  type NoShowOutcome,
  type PickupCode,
  type PickupCodeAnswer,
  type TripStarted,
} from '@cousj/schemas';
import type { Database } from './database.types.ts';
import { settle, type Pending, type RpcResult } from './first-run-reads.ts';

type Functions = Database['public']['Functions'];

type DayCall =
  | 'start_trip'
  | 'signal_at_pickup'
  | 'mark_boarded'
  | 'get_pickup_code'
  | 'submit_pickup_code'
  | 'mark_absent'
  | 'report_driver_no_show';

/** The part of a client the day actions use; a SupabaseClient typed with the generated Database has it. */
export interface TripDayClient {
  rpc<N extends DayCall>(
    name: N,
    args: Functions[N]['Args'],
  ): { abortSignal(signal: AbortSignal): Pending };
}

/** What a booking call sends: the booking and the tap's own event id. */
export interface BookingEventInput {
  bookingId: string;
  clientEventId: string;
}

const same = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

/** The trip's driver starts it, from the boarding window on (`too_early` carries `opens_at`). */
export async function startTrip(
  client: TripDayClient,
  input: { tripId: string },
  signal: AbortSignal,
): Promise<RpcResult<TripStarted>> {
  const answer = await client.rpc('start_trip', { p_trip_id: input.tripId }).abortSignal(signal);
  return settle(answer, signal, (data) => {
    const done = parseTripStarted(data);
    return done !== null && same(done.tripId, input.tripId) ? done : null;
  });
}

/** The driver taps « I'm here » at a passenger's pickup. */
export async function signalAtPickup(
  client: TripDayClient,
  input: BookingEventInput,
  signal: AbortSignal,
): Promise<RpcResult<AtPickup>> {
  const answer = await client
    .rpc('signal_at_pickup', {
      p_booking_id: input.bookingId,
      p_client_event_id: input.clientEventId,
    })
    .abortSignal(signal);
  return settle(answer, signal, (data) => {
    const done = parseAtPickup(data);
    return done !== null && same(done.bookingId, input.bookingId) ? done : null;
  });
}

/** « I'm on board » (the passenger's) or the driver boarding a seat without the code. */
export async function markBoarded(
  client: TripDayClient,
  input: BookingEventInput,
  signal: AbortSignal,
): Promise<RpcResult<Boarded>> {
  const answer = await client
    .rpc('mark_boarded', { p_booking_id: input.bookingId, p_client_event_id: input.clientEventId })
    .abortSignal(signal);
  return settle(answer, signal, (data) => {
    const done = parseBoarded(data);
    return done !== null && same(done.bookingId, input.bookingId) ? done : null;
  });
}

/** The passenger's pickup code, shown only while it is open. */
export async function getPickupCode(
  client: TripDayClient,
  input: { bookingId: string },
  signal: AbortSignal,
): Promise<RpcResult<PickupCode>> {
  const answer = await client
    .rpc('get_pickup_code', { p_booking_id: input.bookingId })
    .abortSignal(signal);
  return settle(answer, signal, (data) => {
    const done = parsePickupCode(data);
    return done !== null && same(done.bookingId, input.bookingId) ? done : null;
  });
}

/** What the driver types at the pickup: the four digits and a fresh event id for this tap. */
export interface SubmitPickupCodeInput extends BookingEventInput {
  code: string;
}

/**
 * The driver types the passenger's code. A match boards the seat; a wrong code is an answer (`matched: false`,
 * `triesLeft`), not an error. Five wrong codes lock it (`invalid_state`, `detail.state: 'locked'`).
 */
export async function submitPickupCode(
  client: TripDayClient,
  input: SubmitPickupCodeInput,
  signal: AbortSignal,
): Promise<RpcResult<PickupCodeAnswer>> {
  const answer = await client
    .rpc('submit_pickup_code', {
      p_booking_id: input.bookingId,
      p_code: input.code,
      p_client_event_id: input.clientEventId,
    })
    .abortSignal(signal);
  return settle(answer, signal, (data) => {
    const done = parsePickupCodeAnswer(data);
    return done !== null && same(done.bookingId, input.bookingId) ? done : null;
  });
}

/** The driver marks a passenger « Absent »; the other side's earlier claim makes it a dispute. */
export async function markAbsent(
  client: TripDayClient,
  input: BookingEventInput,
  signal: AbortSignal,
): Promise<RpcResult<NoShowOutcome>> {
  const answer = await client
    .rpc('mark_absent', { p_booking_id: input.bookingId, p_client_event_id: input.clientEventId })
    .abortSignal(signal);
  return settle(answer, signal, (data) => {
    const done = parseNoShowOutcome(data);
    return done !== null && same(done.bookingId, input.bookingId) ? done : null;
  });
}

/** The passenger reports « The driver didn't come »; the other side's earlier claim makes it a dispute. */
export async function reportDriverNoShow(
  client: TripDayClient,
  input: BookingEventInput,
  signal: AbortSignal,
): Promise<RpcResult<NoShowOutcome>> {
  const answer = await client
    .rpc('report_driver_no_show', {
      p_booking_id: input.bookingId,
      p_client_event_id: input.clientEventId,
    })
    .abortSignal(signal);
  return settle(answer, signal, (data) => {
    const done = parseNoShowOutcome(data);
    return done !== null && same(done.bookingId, input.bookingId) ? done : null;
  });
}
