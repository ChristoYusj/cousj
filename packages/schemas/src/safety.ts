// B39's report and block answers (03 §4.9, §3.17; 05 M62, M63), as 20261216200000_b39_reports.sql,
// 20261217022000_b39_charter.sql and 20261216220000_b39_block.sql build them: create_report, list_my_reports,
// block_user and unblock_user. A malformed answer is null and keeps nothing the server sent: list_my_reports'
// rows carry no target and no outcome, and the parsed rows keep only the keys the screens use.
import { z } from 'zod';
import { TRIP_DIRECTIONS, type TripDirection } from './search.ts';

/** 02 §4 `report_category`, by the code the server stores (`charter` joined it in 20261217022000). */
export const REPORT_CATEGORIES = [
  'harassment',
  'inappropriate_message',
  'unsafe_driving',
  'asked_for_cash_or_fare',
  'fake_identity',
  'discrimination',
  'spam',
  'low_rating_followup',
  'payment',
  'charter',
  'other',
] as const;
export type ReportCategory = (typeof REPORT_CATEGORIES)[number];

/** 02 §4 `report_source`: where the member filed it from. `rating` and `urgence` are behind their flags. */
export const REPORT_SOURCES = ['profile', 'chat', 'trip', 'rating', 'urgence'] as const;
export type ReportSource = (typeof REPORT_SOURCES)[number];

/** 02 §4 `report_status`. */
export const REPORT_STATUSES = ['open', 'in_review', 'escalated', 'actioned', 'dismissed'] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

/**
 * What create_report takes as a target: a member, a trip or a message. A rating target is refused as
 * `not_available` (X5), so a call never offers it; a stored row can still name one (see `MyReport`).
 */
export const REPORT_TARGET_KINDS = ['member', 'trip', 'message'] as const;
export type ReportTargetKind = (typeof REPORT_TARGET_KINDS)[number];

const timestamp = z.iso.datetime({ offset: true });

const reportCreated = z.object({ report_id: z.uuid() });

/** create_report's answer: the new report, or the identical open one it returns (03 §3.17). */
export interface ReportCreated {
  reportId: string;
}

export function parseReportCreated(answer: unknown): ReportCreated | null {
  const parsed = reportCreated.safeParse(answer);
  return parsed.success ? { reportId: parsed.data.report_id } : null;
}

const myReports = z.array(
  z.object({
    id: z.uuid(),
    target_kind: z.enum([...REPORT_TARGET_KINDS, 'rating']),
    category: z.enum(REPORT_CATEGORIES),
    source: z.enum(REPORT_SOURCES),
    status: z.enum(REPORT_STATUSES),
    created_at: timestamp,
    closed_at: timestamp.nullable(),
  }),
);

/** One of the caller's own reports (05 M62): status columns only, never the target, the note or the outcome. */
export interface MyReport {
  id: string;
  targetKind: ReportTargetKind | 'rating';
  category: ReportCategory;
  source: ReportSource;
  status: ReportStatus;
  /** When it was sent, an ISO instant. */
  createdAt: string;
  /** When it was closed, an ISO instant, or null while it is open. */
  closedAt: string | null;
}

/** list_my_reports' answer: the caller's reports, newest first as the server sends them. */
export function parseMyReports(answer: unknown): MyReport[] | null {
  const parsed = myReports.safeParse(answer);
  if (!parsed.success) return null;
  return parsed.data.map((r) => ({
    id: r.id,
    targetKind: r.target_kind,
    category: r.category,
    source: r.source,
    status: r.status,
    createdAt: r.created_at,
    closedAt: r.closed_at,
  }));
}

const count = z.number().int().nonnegative();

const userBlocked = z.object({
  blocked: z.literal(true),
  cancelled_bookings: count,
  cancelled_requests: count,
});

/** block_user's answer (DL-9): what the block ended, with no penalty; a repeat block answers zero and zero. */
export interface UserBlocked {
  blocked: true;
  cancelledBookings: number;
  cancelledRequests: number;
}

export function parseUserBlocked(answer: unknown): UserBlocked | null {
  const parsed = userBlocked.safeParse(answer);
  if (!parsed.success) return null;
  return {
    blocked: true,
    cancelledBookings: parsed.data.cancelled_bookings,
    cancelledRequests: parsed.data.cancelled_requests,
  };
}

const userUnblocked = z.object({ unblocked: z.literal(true) });

/** unblock_user's answer: visibility only, nothing cancelled comes back. */
export interface UserUnblocked {
  unblocked: true;
}

export function parseUserUnblocked(answer: unknown): UserUnblocked | null {
  return userUnblocked.safeParse(answer).success ? { unblocked: true } : null;
}

const blockEffects = z.object({
  bookings: z.array(
    z.object({
      trip_id: z.uuid(),
      departure_at: timestamp,
      direction: z.enum(TRIP_DIRECTIONS),
      campus_short_name: z.string(),
    }),
  ),
});

/** A shared upcoming trip that blocking ends with no penalty (05 M63; DL-9). */
export interface BlockEffect {
  tripId: string;
  /** The departure, an ISO instant; the sheet writes it in Beirut time. */
  departureAt: string;
  direction: TripDirection;
  /** The campus's short name from the `campuses` table (never hard-coded). */
  campusShortName: string;
}

/** get_block_effects' answer: the shared trips block_user would end now, by departure as the server sends them. */
export function parseBlockEffects(answer: unknown): BlockEffect[] | null {
  const parsed = blockEffects.safeParse(answer);
  if (!parsed.success) return null;
  return parsed.data.bookings.map((b) => ({
    tripId: b.trip_id,
    departureAt: b.departure_at,
    direction: b.direction,
    campusShortName: b.campus_short_name,
  }));
}

const blockedUsers = z.array(
  z.object({ user_id: z.uuid(), display_name: z.string(), blocked_at: timestamp }),
);

/** A blocked member as M63b lists them: the full name and when it was blocked, nothing else. */
export interface BlockedUser {
  userId: string;
  displayName: string;
  blockedAt: string;
}

/** list_blocked_users' answer: the caller's blocks, newest first as the server sends them. */
export function parseBlockedUsers(answer: unknown): BlockedUser[] | null {
  const parsed = blockedUsers.safeParse(answer);
  if (!parsed.success) return null;
  return parsed.data.map((u) => ({
    userId: u.user_id,
    displayName: u.display_name,
    blockedAt: u.blocked_at,
  }));
}
