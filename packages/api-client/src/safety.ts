// B39's typed report and block calls (03 §4.9; 05 M62, M63; 09 §2.6): createReport, listMyReports, blockUser and
// unblockUser. Each is one call under the caller's abort signal, parsed with @cousj/schemas and settled as the
// first run's reads are (first-run-reads.ts). A key (`clientRequestId`) is the caller's: one per tap, so a retry of
// the same tap returns its first answer. No note, key, id or message is logged. getBlockEffects and
// listBlockedUsers are M63's two reads: what a block would end, and the members the caller has blocked.
import {
  parseBlockEffects,
  parseBlockedUsers,
  parseMyReports,
  parseReportCreated,
  parseUserBlocked,
  parseUserUnblocked,
  type BlockEffect,
  type BlockedUser,
  type MyReport,
  type ReportCategory,
  type ReportCreated,
  type ReportSource,
  type ReportTargetKind,
  type UserBlocked,
  type UserUnblocked,
} from '@cousj/schemas';
import type { Database } from './database.types.ts';
import { settle, type Pending, type RpcResult } from './first-run-reads.ts';

type Functions = Database['public']['Functions'];

// The generated types make `p_note` an optional string, which cannot say "no note". The server takes a null note,
// so that argument is widened here and nothing else.
type CreateReportArgs = Omit<Functions['create_report']['Args'], 'p_note'> & {
  p_note: string | null;
};

/** The part of a client the four calls use; a SupabaseClient typed with the generated Database has it. */
export interface SafetyClient {
  rpc(name: 'create_report', args: CreateReportArgs): { abortSignal(signal: AbortSignal): Pending };
  rpc(name: 'list_my_reports' | 'list_blocked_users'): {
    abortSignal(signal: AbortSignal): Pending;
  };
  rpc(
    name: 'block_user',
    args: Functions['block_user']['Args'],
  ): { abortSignal(signal: AbortSignal): Pending };
  rpc(
    name: 'unblock_user',
    args: Functions['unblock_user']['Args'],
  ): { abortSignal(signal: AbortSignal): Pending };
  rpc(
    name: 'get_block_effects',
    args: Functions['get_block_effects']['Args'],
  ): { abortSignal(signal: AbortSignal): Pending };
}

/** What M62's Report sheet sends. */
export interface CreateReportInput {
  targetKind: ReportTargetKind;
  /** A member's or a trip's id (a uuid), or a message's id (digits). */
  targetId: string;
  category: ReportCategory;
  /** Where the member filed it from: the profile, the chat or the trip. */
  source: ReportSource;
  /** An optional note (1000 characters at most); empty or only spaces sends none, since the server cleans it. */
  note?: string | undefined;
  /** The member's yes to attaching the conversation; false when absent. */
  includeConversation?: boolean | undefined;
  /** One key per submit: a repeated tap or a retry returns the same report. */
  clientRequestId: string;
}

/** Files a report; an identical open one (same target and category) answers with its own id (03 §3.17). */
export async function createReport(
  client: SafetyClient,
  input: CreateReportInput,
  signal: AbortSignal,
): Promise<RpcResult<ReportCreated>> {
  const note = input.note?.trim() ?? '';
  const answer = await client
    .rpc('create_report', {
      p_target_kind: input.targetKind,
      p_target_id: input.targetId,
      p_category: input.category,
      p_source: input.source,
      p_note: note === '' ? null : note,
      p_include_conversation: input.includeConversation ?? false,
      p_client_request_id: input.clientRequestId,
    })
    .abortSignal(signal);
  return settle(answer, signal, parseReportCreated);
}

/** The caller's own reports, newest first: status columns only (05 M62). */
export async function listMyReports(
  client: SafetyClient,
  signal: AbortSignal,
): Promise<RpcResult<MyReport[]>> {
  return settle(await client.rpc('list_my_reports').abortSignal(signal), signal, parseMyReports);
}

/** What M63's Block sheet sends. */
export interface BlockUserInput {
  /** The member to block. */
  userId: string;
  /** One key per confirmation: a repeated tap or a retry returns the same answer. */
  clientRequestId: string;
}

/** Blocks a member the caller met; shared future bookings and pending requests end with no penalty (DL-9). */
export async function blockUser(
  client: SafetyClient,
  input: BlockUserInput,
  signal: AbortSignal,
): Promise<RpcResult<UserBlocked>> {
  const answer = await client
    .rpc('block_user', { p_user_id: input.userId, p_client_request_id: input.clientRequestId })
    .abortSignal(signal);
  return settle(answer, signal, parseUserBlocked);
}

/** Removes the caller's block: visibility only, nothing cancelled comes back. */
export async function unblockUser(
  client: SafetyClient,
  userId: string,
  signal: AbortSignal,
): Promise<RpcResult<UserUnblocked>> {
  const answer = await client.rpc('unblock_user', { p_user_id: userId }).abortSignal(signal);
  return settle(answer, signal, parseUserUnblocked);
}

/** The shared future trips blocking `userId` would end; read only. `not_found` when the caller may not block them. */
export async function getBlockEffects(
  client: SafetyClient,
  userId: string,
  signal: AbortSignal,
): Promise<RpcResult<BlockEffect[]>> {
  const answer = await client.rpc('get_block_effects', { p_user_id: userId }).abortSignal(signal);
  return settle(answer, signal, parseBlockEffects);
}

/** The members the caller has blocked, newest first: the full name and nothing else (05 M63b). */
export async function listBlockedUsers(
  client: SafetyClient,
  signal: AbortSignal,
): Promise<RpcResult<BlockedUser[]>> {
  return settle(
    await client.rpc('list_blocked_users').abortSignal(signal),
    signal,
    parseBlockedUsers,
  );
}
