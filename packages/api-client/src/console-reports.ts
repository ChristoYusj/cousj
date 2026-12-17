// The console's report detail read (B40; 06 §9.3, §10; 09 §2.6): admin_get_report(id) shows one report. The answer
// is parsed with @cousj/schemas and settles as the other reads do (first-run-reads.ts): the server's parsed error (`forbidden`, `mfa_required`, `not_found`), a
// fault on the way, or the `unknown` error on a malformed answer. The caller owns the time limit.
import { parseReportDetail, type ReportDetail } from '@cousj/schemas';
import { settle, type Pending, type RpcResult } from './first-run-reads.ts';

/** The part of a client adminGetReport uses; a SupabaseClient typed with the generated Database has it. */
export interface GetReportClient {
  rpc(
    name: 'admin_get_report',
    args: { p_report_id: string },
  ): { abortSignal(signal: AbortSignal): Pending };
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
