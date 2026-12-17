// B39's report and block answers (03 §4.9, §3.17; 05 M62, M63), as 20261216200000_b39_reports.sql, 20261217022000_b39_charter.sql
// and 20261216220000_b39_block.sql build them; the report enums are admin-reports.ts's, which the console reads too. A malformed answer is null; parsed rows keep only the keys the screens use.
import { z } from 'zod';
import {
  REPORT_CATEGORIES,
  REPORT_SOURCES,
  REPORT_STATUSES,
  type ReportCategory,
  type ReportSource,
  type ReportStatus,
} from './admin-reports.ts';

/** What create_report takes as a target; a rating target is refused as `not_available` (X5), so never offered. */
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

/** One of the caller's own reports (05 M62): status columns only. */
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

/** block_user's answer (DL-9): what the block ended, with no penalty. */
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
