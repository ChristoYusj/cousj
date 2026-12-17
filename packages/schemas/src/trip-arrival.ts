// B38's arrival answers (03 §4.7, §3.9; 05 M36, M40), as 20261216008000_b38_arrival.sql builds them: report_arrival
// and confirm_arrival. A malformed answer is null and keeps nothing the server sent. The interrupt and contest answers
// come in the next part.
import { z } from 'zod';
import { BOOKING_STATUSES, type BookingStatus } from './my-trips.ts';
import { TRIP_STATUSES, type TripStatus } from './trip.ts';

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
