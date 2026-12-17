// The console's two contest reads (B42; 06 §9.4, §10; 09 §2.6): admin_list_disputes(), one keyset page of the
// contests queue under a filter, and admin_get_dispute(), one contest with its timeline (audited as
// dispute.view). Each answer is parsed with @cousj/schemas and settles as the other reads do
// (first-run-reads.ts): the server's parsed error (`forbidden`, `mfa_required`, `not_found`), a fault on the
// way, or the `unknown` error on a malformed answer. The caller owns the time limit and passes its abort signal.
import {
  decodeDisputeCursor,
  parseDisputeDetail,
  parseDisputeList,
  type DisputeCursor,
  type DisputeDetail,
  type DisputePage,
  type RpcError,
} from '@cousj/schemas';
import { settle, type Pending, type RpcResult } from './first-run-reads.ts';

/** The queue's filters (06 §9.4). `status: null` is every status; an absent status is the open queue. */
// A type alias, not an interface: it must fit the generated `Json` argument (an interface has no index signature).
export type DisputeFilter = {
  status: 'open' | 'decided' | 'withdrawn' | null;
  subject?: string;
  decision?: string;
};

export interface DisputeListInput {
  filter: DisputeFilter;
  /** The previous page's `nextCursor` (the table's text), or null for the first page. */
  cursor: string | null;
  /** 1 to 50 (the server moves a value outside to the bound). */
  limit: number;
}

/** The part of a client adminListDisputes uses; a SupabaseClient typed with the generated Database has it. */
export interface DisputeListClient {
  rpc(
    name: 'admin_list_disputes',
    args: { p_filter: DisputeFilter; p_cursor?: DisputeCursor; p_limit: number },
  ): { abortSignal(signal: AbortSignal): Pending };
}

/** The part of a client adminGetDispute uses; a SupabaseClient typed with the generated Database has it. */
export interface DisputeGetClient {
  rpc(
    name: 'admin_get_dispute',
    args: { p_dispute_id: string },
  ): { abortSignal(signal: AbortSignal): Pending };
}

const BAD_CURSOR: RpcError = { code: 'invalid_input', params: {}, hint: 'errors.invalid_input' };

/** One page of the contests queue, oldest first (a moderator or an admin with MFA). */
export async function adminListDisputes(
  client: DisputeListClient,
  input: DisputeListInput,
  signal: AbortSignal,
): Promise<RpcResult<DisputePage>> {
  const cursor = input.cursor === null ? null : decodeDisputeCursor(input.cursor);
  if (input.cursor !== null && cursor === null) return { data: null, error: BAD_CURSOR };
  const answer = await client
    .rpc('admin_list_disputes', {
      p_filter: input.filter,
      ...(cursor === null ? {} : { p_cursor: cursor }),
      p_limit: input.limit,
    })
    .abortSignal(signal);
  return settle(answer, signal, parseDisputeList);
}

/** One contest with its booking's timeline (audited as dispute.view). */
export async function adminGetDispute(
  client: DisputeGetClient,
  disputeId: string,
  signal: AbortSignal,
): Promise<RpcResult<DisputeDetail>> {
  const answer = await client
    .rpc('admin_get_dispute', { p_dispute_id: disputeId })
    .abortSignal(signal);
  return settle(answer, signal, parseDisputeDetail);
}
