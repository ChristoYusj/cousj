// The console's staff calls (B19; 06 §4.2 steps 4 and 5, §10; 09 §2.6): admin_whoami(), which any signed-in
// member may call before MFA so the console can route them, and admin_session_start(), which starts a staff
// session (moderator or admin, aal2). Both answers go through @cousj/schemas and settle as the first run's reads
// do (first-run-reads.ts): the server's parsed error (`forbidden`, `mfa_required`), a fault on the way, or the
// `unknown` error on a malformed answer. The caller owns the time limit and passes its abort signal.
import {
  parseSessionStart,
  parseStaffWhoami,
  type SessionStart,
  type StaffWhoami,
} from '@cousj/schemas';
import { settle, type Pending, type RpcResult } from './first-run-reads.ts';

/** The part of a client adminWhoami uses; a SupabaseClient typed with the generated Database has it. */
export interface WhoamiClient {
  rpc(name: 'admin_whoami'): { abortSignal(signal: AbortSignal): Pending };
}

/** The part of a client adminSessionStart uses; a SupabaseClient typed with the generated Database has it. */
export interface SessionStartClient {
  rpc(name: 'admin_session_start'): { abortSignal(signal: AbortSignal): Pending };
}

/** Who the caller is, for the console's routing (any signed-in member). */
export async function adminWhoami(
  client: WhoamiClient,
  signal: AbortSignal,
): Promise<RpcResult<StaffWhoami>> {
  return settle(await client.rpc('admin_whoami').abortSignal(signal), signal, parseStaffWhoami);
}

/** Starts a staff session (audited `console.session_start`); forbidden or mfa_required otherwise. */
export async function adminSessionStart(
  client: SessionStartClient,
  signal: AbortSignal,
): Promise<RpcResult<SessionStart>> {
  return settle(
    await client.rpc('admin_session_start').abortSignal(signal),
    signal,
    parseSessionStart,
  );
}
