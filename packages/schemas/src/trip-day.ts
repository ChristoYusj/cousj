// B38's day actions (03 §4.7; 05 M36, M37): the answers of start_trip, signal_at_pickup, mark_boarded,
// get_pickup_code, submit_pickup_code, mark_absent and report_driver_no_show, as 20261216006000_b38_trip_day_start.sql,
// 20261216007000_b38_no_shows.sql and 20261216013000_b38_pickup_code.sql build them. A parser answers null for a
// malformed answer or one that breaks the server's own rules, and keeps nothing of what it refused. A wrong code is an
// answer (`matched: false`), not an error.
import { z } from 'zod';
import { BOOKING_STATUSES, type BookingStatus } from './my-trips.ts';

const instant = z.iso.datetime({ offset: true });
const status = z.enum(BOOKING_STATUSES);
/** The tries a booking's code has left: five at the start (03 DL-19). */
const triesLeft = z.int().min(0).max(5);

/** start_trip's answer: the trip, in progress, and when it started (a trip already started returns the same). */
export interface TripStarted {
  tripId: string;
  status: 'in_progress';
  startedAt: string;
}

const started = z.object({
  trip_id: z.uuid(),
  status: z.literal('in_progress'),
  started_at: instant,
});

export function parseTripStarted(answer: unknown): TripStarted | null {
  const parsed = started.safeParse(answer);
  if (!parsed.success) return null;
  return { tripId: parsed.data.trip_id, status: 'in_progress', startedAt: parsed.data.started_at };
}

/** signal_at_pickup's answer. A replay of another kind of event leaves the instant unset. */
export interface AtPickup {
  bookingId: string;
  status: BookingStatus;
  atPickupAt: string | null;
}

const atPickup = z.object({
  booking_id: z.uuid(),
  status,
  at_pickup_at: instant.nullable(),
});

export function parseAtPickup(answer: unknown): AtPickup | null {
  const parsed = atPickup.safeParse(answer);
  if (!parsed.success) return null;
  return {
    bookingId: parsed.data.booking_id,
    status: parsed.data.status,
    atPickupAt: parsed.data.at_pickup_at,
  };
}

/** mark_boarded's answer. */
export interface Boarded {
  bookingId: string;
  status: BookingStatus;
  boardedAt: string | null;
}

const boarded = z.object({
  booking_id: z.uuid(),
  status,
  boarded_at: instant.nullable(),
});

export function parseBoarded(answer: unknown): Boarded | null {
  const parsed = boarded.safeParse(answer);
  if (!parsed.success) return null;
  return {
    bookingId: parsed.data.booking_id,
    status: parsed.data.status,
    boardedAt: parsed.data.boarded_at,
  };
}

export const PICKUP_CODE_STATES = ['open', 'used', 'locked'] as const;
export type PickupCodeState = (typeof PICKUP_CODE_STATES)[number];

/** get_pickup_code's answer (the passenger's): the four digits are there only while the code is `open`. */
export interface PickupCode {
  bookingId: string;
  code: string | null;
  codeState: PickupCodeState;
  triesLeft: number;
}

const pickupCode = z.object({
  booking_id: z.uuid(),
  code: z
    .string()
    .regex(/^\d{4}$/)
    .nullable(),
  code_state: z.enum(PICKUP_CODE_STATES),
  tries_left: triesLeft,
});

export function parsePickupCode(answer: unknown): PickupCode | null {
  const parsed = pickupCode.safeParse(answer);
  if (!parsed.success) return null;
  const d = parsed.data;
  // The server shows the code only while it is open, and always then: anything else breaks its own rule.
  if ((d.code_state === 'open') !== (d.code !== null)) return null;
  return {
    bookingId: d.booking_id,
    code: d.code,
    codeState: d.code_state,
    triesLeft: d.tries_left,
  };
}

/** submit_pickup_code's answer (the driver's): a match boards the seat; a miss costs a try and is not an error. */
export interface PickupCodeAnswer {
  bookingId: string;
  status: BookingStatus;
  matched: boolean;
  triesLeft: number;
  pickupCodeAt: string | null;
  boardedAt: string | null;
}

const pickupCodeAnswer = z.object({
  booking_id: z.uuid(),
  status,
  matched: z.boolean(),
  tries_left: triesLeft,
  pickup_code_at: instant.nullable(),
  boarded_at: instant.nullable(),
});

export function parsePickupCodeAnswer(answer: unknown): PickupCodeAnswer | null {
  const parsed = pickupCodeAnswer.safeParse(answer);
  if (!parsed.success) return null;
  const d = parsed.data;
  // A match is stamped, a miss never is.
  if (d.matched !== (d.pickup_code_at !== null)) return null;
  return {
    bookingId: d.booking_id,
    status: d.status,
    matched: d.matched,
    triesLeft: d.tries_left,
    pickupCodeAt: d.pickup_code_at,
    boardedAt: d.boarded_at,
  };
}

/**
 * mark_absent's and report_driver_no_show's answer. `outcome` is `no_show` or `driver_no_show` for the caller's own
 * claim, `disputed` when the other side had claimed the opposite first (then `disputeId` names the system dispute, null on a replay);
 * a replay answers the booking's current status.
 */
export interface NoShowOutcome {
  bookingId: string;
  status: BookingStatus;
  outcome: BookingStatus;
  disputeId: string | null;
}

const noShowOutcome = z.object({
  booking_id: z.uuid(),
  status,
  outcome: status,
  dispute_id: z.uuid().optional(),
});

export function parseNoShowOutcome(answer: unknown): NoShowOutcome | null {
  const parsed = noShowOutcome.safeParse(answer);
  if (!parsed.success) return null;
  const d = parsed.data;
  // Only a clash of two claims names a dispute (a replay of it answers `disputed` without the id).
  if (d.dispute_id !== undefined && d.outcome !== 'disputed') return null;
  return {
    bookingId: d.booking_id,
    status: d.status,
    outcome: d.outcome,
    disputeId: d.dispute_id ?? null,
  };
}
