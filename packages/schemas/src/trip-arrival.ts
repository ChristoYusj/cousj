// B38's arrival and contest answers (03 §4.7, §3.9, §3.12; 05 M36, M40, M41), as
// 20261216007000_b38_no_shows.sql and 20261216008000_b38_arrival.sql build them: report_arrival, confirm_arrival,
// interrupt_trip, open_contest and withdraw_contest. A malformed answer is null and keeps nothing the server sent.
import { z } from 'zod';
import { BOOKING_STATUSES, type BookingStatus } from './my-trips.ts';
import { TRIP_STATUSES, type TripStatus } from './trip.ts';

/** Why a driver ends a running trip (03 §4.7 interrupt_trip; 05 M50): the server takes these four. */
export const INTERRUPT_REASONS = ['breakdown', 'accident', 'emergency', 'other'] as const;
export type InterruptReason = (typeof INTERRUPT_REASONS)[number];

/**
 * The contest subjects the server takes today (03 §3.12): a passenger contests a `passenger_no_show`, a driver a
 * `driver_no_show`. `late_arrival` (B38c) and `payment` (X6) are refused as `not_available` until their steps land,
 * so the app does not offer them yet.
 */
export const CONTEST_SUBJECTS = ['passenger_no_show', 'driver_no_show'] as const;
export type ContestSubject = (typeof CONTEST_SUBJECTS)[number];

/** M41's reasons for the two no-show subjects (03 §3.12; the server refuses any other code). */
export const CONTEST_REASON_CODES = [
  'i_was_there',
  'other_side_absent',
  'app_or_gps_error',
  'other',
] as const;
export type ContestReasonCode = (typeof CONTEST_REASON_CODES)[number];

/** The trip's late status (02 §6.5, 03 §3.10); report_arrival answers null until B38c measures it. */
export const LATE_STATUSES = ['on_time', 'half', 'full', 'not_measured'] as const;
export type LateStatus = (typeof LATE_STATUSES)[number];

const instant = z.iso.datetime({ offset: true });
// A trip carries 8 seats at most (report_arrival refuses a longer list).
const seatIds = z.array(z.uuid()).max(8);
const bookingStatus = z.enum(BOOKING_STATUSES);

const arrivalReport = z
  .object({
    completed_booking_ids: seatIds,
    disputed_booking_ids: seatIds,
    trip_status: z.enum(TRIP_STATUSES),
    late_status: z.enum(LATE_STATUSES).nullable(),
  })
  // A seat is completed or disputed by one tap, never both.
  .refine((r) => !r.completed_booking_ids.some((id) => r.disputed_booking_ids.includes(id)));

/** report_arrival's answer: the seats it completed, the seats it sent to a dispute, and where the trip stands. */
export interface ArrivalReport {
  completedBookingIds: string[];
  disputedBookingIds: string[];
  tripStatus: TripStatus;
  lateStatus: LateStatus | null;
}

export function parseArrivalReport(answer: unknown): ArrivalReport | null {
  const parsed = arrivalReport.safeParse(answer);
  if (!parsed.success) return null;
  const r = parsed.data;
  return {
    completedBookingIds: r.completed_booking_ids,
    disputedBookingIds: r.disputed_booking_ids,
    tripStatus: r.trip_status,
    lateStatus: r.late_status,
  };
}

const arrivalConfirmed = z.object({
  booking_id: z.uuid(),
  status: bookingStatus,
  trip_status: z.enum(TRIP_STATUSES),
  release_at: instant.nullable(),
});

/** confirm_arrival's answer: the booking and the trip as they stand; `releaseAt` is null until X6's tiers. */
export interface ArrivalConfirmed {
  bookingId: string;
  status: BookingStatus;
  tripStatus: TripStatus;
  releaseAt: string | null;
}

export function parseArrivalConfirmed(answer: unknown): ArrivalConfirmed | null {
  const parsed = arrivalConfirmed.safeParse(answer);
  if (!parsed.success) return null;
  const c = parsed.data;
  return {
    bookingId: c.booking_id,
    status: c.status,
    tripStatus: c.trip_status,
    releaseAt: c.release_at,
  };
}

const tripInterrupted = z.object({
  trip_id: z.uuid(),
  status: z.enum(TRIP_STATUSES),
  cancelled_booking_ids: seatIds,
  disputed_booking_ids: seatIds,
});

/** interrupt_trip's answer: the trip, its status, the seats cancelled (reason `other`) and sent to staff. */
export interface TripInterrupted {
  tripId: string;
  status: TripStatus;
  cancelledBookingIds: string[];
  disputedBookingIds: string[];
}

export function parseTripInterrupted(answer: unknown): TripInterrupted | null {
  const parsed = tripInterrupted.safeParse(answer);
  if (!parsed.success) return null;
  const t = parsed.data;
  return {
    tripId: t.trip_id,
    status: t.status,
    cancelledBookingIds: t.cancelled_booking_ids,
    disputedBookingIds: t.disputed_booking_ids,
  };
}

const contestOpened = z.object({
  dispute_id: z.uuid(),
  booking_id: z.uuid(),
  status: z.literal('disputed'),
});

/** open_contest's answer: the dispute it opened and the booking it froze. */
export interface ContestOpened {
  disputeId: string;
  bookingId: string;
  status: 'disputed';
}

export function parseContestOpened(answer: unknown): ContestOpened | null {
  const parsed = contestOpened.safeParse(answer);
  if (!parsed.success) return null;
  return {
    disputeId: parsed.data.dispute_id,
    bookingId: parsed.data.booking_id,
    status: parsed.data.status,
  };
}

const contestWithdrawn = z.object({
  dispute_id: z.uuid(),
  status: z.literal('withdrawn'),
  booking_status: bookingStatus.nullable(),
});

/** withdraw_contest's answer: the booking's state after it went back (null when it was no longer disputed). */
export interface ContestWithdrawn {
  disputeId: string;
  status: 'withdrawn';
  bookingStatus: BookingStatus | null;
}

export function parseContestWithdrawn(answer: unknown): ContestWithdrawn | null {
  const parsed = contestWithdrawn.safeParse(answer);
  if (!parsed.success) return null;
  return {
    disputeId: parsed.data.dispute_id,
    status: parsed.data.status,
    bookingStatus: parsed.data.booking_status,
  };
}
