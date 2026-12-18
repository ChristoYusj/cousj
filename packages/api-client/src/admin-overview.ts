// The console's Overview read (B46; 06 §9.2, §8.1, §10; 09 §2.6): admin_overview(), the counts behind the
// "Needs you" list, the "Campuses this week" table and the sidebar badges (not audited). The answer is parsed with
// @cousj/schemas and settles as the other reads do (first-run-reads.ts): the server's parsed error (`forbidden`,
// `mfa_required`), a fault on the way, or the `unknown` error on a malformed answer. The caller owns the time
// limit and passes its abort signal.
import { parseAdminOverview, type AdminOverview } from '@cousj/schemas';
import { settle, type Pending, type RpcResult } from './first-run-reads.ts';

/** The part of a client adminOverview uses; a SupabaseClient typed with the generated Database has it. */
export interface OverviewClient {
  rpc(
    name: 'admin_overview',
    args: { p_campus_id?: string },
  ): { abortSignal(signal: AbortSignal): Pending };
}

/** The counts for every campus (`campusId` null) or for one; a moderator or an admin with MFA. */
export async function adminOverview(
  client: OverviewClient,
  campusId: string | null,
  signal: AbortSignal,
): Promise<RpcResult<AdminOverview>> {
  const answer = await client
    .rpc('admin_overview', campusId === null ? {} : { p_campus_id: campusId })
    .abortSignal(signal);
  return settle(answer, signal, parseAdminOverview);
}
