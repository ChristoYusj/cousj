// The console's two report reads (B40; 06 §9.3, §10; 09 §2.6): admin_list_reports(filter, cursor, limit) pages the
// queue and admin_get_report(id) shows one report. Each answer is parsed with @cousj/schemas and settles as the
// other reads do (first-run-reads.ts): the server's parsed error (`forbidden`, `mfa_required`, `not_found`), a
// fault on the way, or the `unknown` error on a malformed answer. The caller owns the time limit.
import {
  parseReportDetail,
  parseReportList,
  type ReportCategory,
  type ReportDetail,
  type ReportList,
  type ReportSource,
  type ReportStatus,
} from '@cousj/schemas';
import type { Json } from './database.types.ts';
import { settle, type Pending, type RpcResult } from './first-run-reads.ts';

/** What the queue's filters hold; whatever is left out takes the design's default (06 §9.3). */
export interface ReportFilter {
  status?: readonly ReportStatus[];
  escalated?: 'yes' | 'no' | 'any';
  category?: ReportCategory;
  source?: ReportSource;
  assigned?: 'me' | 'unassigned' | 'any';
}

export const DEFAULT_REPORT_STATUSES: readonly ReportStatus[] = ['open', 'in_review', 'escalated'];

/** The `p_filter` object: the default status set, escalated and assigned always; a category or a source only when chosen. */
export function reportFilterArgs(filter: ReportFilter): { [key: string]: Json } {
  return {
    status: [...(filter.status ?? DEFAULT_REPORT_STATUSES)],
    escalated: filter.escalated ?? 'any',
    ...(filter.category === undefined ? {} : { category: filter.category }),
    ...(filter.source === undefined ? {} : { source: filter.source }),
    assigned: filter.assigned ?? 'any',
  };
}

/** The part of a client adminListReports uses; a SupabaseClient typed with the generated Database has it. */
export interface ListReportsClient {
  rpc(
    name: 'admin_list_reports',
    args: { p_filter: { [key: string]: Json }; p_cursor?: string; p_limit: number },
  ): { abortSignal(signal: AbortSignal): Pending };
}

/** The part of a client adminGetReport uses; a SupabaseClient typed with the generated Database has it. */
export interface GetReportClient {
  rpc(
    name: 'admin_get_report',
    args: { p_report_id: string },
  ): { abortSignal(signal: AbortSignal): Pending };
}

export interface ReportListRequest {
  filter: ReportFilter;
  /** The previous page's `nextCursor`; null for the first page. */
  cursor: string | null;
  limit: number;
}

/** One page of the queue (moderator or admin, MFA): escalated first, then oldest first. */
export async function adminListReports(
  client: ListReportsClient,
  { filter, cursor, limit }: ReportListRequest,
  signal: AbortSignal,
): Promise<RpcResult<ReportList>> {
  const args = {
    p_filter: reportFilterArgs(filter),
    ...(cursor === null ? {} : { p_cursor: cursor }),
    p_limit: limit,
  };
  return settle(
    await client.rpc('admin_list_reports', args).abortSignal(signal),
    signal,
    parseReportList,
  );
}

/** One report (audited `report.view`); not_found when it does not exist or the caller is a party to it. */
export async function adminGetReport(
  client: GetReportClient,
  reportId: string,
  signal: AbortSignal,
): Promise<RpcResult<ReportDetail>> {
  return settle(
    await client.rpc('admin_get_report', { p_report_id: reportId }).abortSignal(signal),
    signal,
    parseReportDetail,
  );
}

export { REPORT_CATEGORIES, REPORT_SOURCES, REPORT_STATUSES } from '@cousj/schemas';
