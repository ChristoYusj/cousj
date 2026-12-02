// The member's own profile (B26; 05 M15, M44; 09 §2.6): get_my_profile(), which the Profile tab and Edit profile
// read, and update_my_profile(p_faculty_code, p_home_campus_id), which sets or clears the optional faculty and
// home campus and answers with the profile as get_my_profile reads it. Both answers go through @cousj/schemas'
// parseMyProfile and settle as the first run's reads do (first-run-reads.ts): the server's parsed error (03 §1.3),
// a fault on the way (`timeout`, `network`, `edge_blocked`), or the `unknown` error on a malformed answer, which
// keeps nothing the server sent. The caller owns the time limit and passes its abort signal. The profile holds the
// member's own e-mail: never log the answer.
import { parseMyProfile, type MyProfile } from '@cousj/schemas';
import { settle, type RpcResult } from './first-run-reads.ts';

type Pending = PromiseLike<Parameters<typeof settle>[0]>;

/** The part of a client getMyProfile uses; a SupabaseClient typed with the generated Database has it. */
export interface MyProfileClient {
  rpc(name: 'get_my_profile'): { abortSignal(signal: AbortSignal): Pending };
}

/** The part of a client updateMyProfile uses; a SupabaseClient typed with the generated Database has it. */
export interface UpdateMyProfileClient {
  rpc(
    name: 'update_my_profile',
    args: { p_faculty_code: string | null; p_home_campus_id: string | null },
  ): { abortSignal(signal: AbortSignal): Pending };
}

/**
 * The two optional fields Edit profile sets (05 M44). Both are required: the RPC writes both columns, and a
 * null clears one. To change only the faculty, pass the current home campus (and the other way round).
 */
export interface MyProfileUpdate {
  /** A code from list_faculties(), or null for none. */
  facultyCode: string | null;
  /** A campus id from list_campuses(), or null for none. */
  homeCampusId: string | null;
}

/** The caller's own profile (any account state but one being deleted: that is account_inactive). */
export async function getMyProfile(
  client: MyProfileClient,
  signal: AbortSignal,
): Promise<RpcResult<MyProfile>> {
  return settle(await client.rpc('get_my_profile').abortSignal(signal), signal, parseMyProfile);
}

/**
 * Sets both fields and answers with the updated profile. An active member only (account_inactive otherwise); a
 * new faculty or campus that is unknown or closed is invalid_input with `{ field, rule: 'one_of' }`, while the
 * member's current one may be kept after it closes. The same values again change nothing.
 */
export async function updateMyProfile(
  client: UpdateMyProfileClient,
  { facultyCode, homeCampusId }: MyProfileUpdate,
  signal: AbortSignal,
): Promise<RpcResult<MyProfile>> {
  const answer = await client
    .rpc('update_my_profile', { p_faculty_code: facultyCode, p_home_campus_id: homeCampusId })
    .abortSignal(signal);
  return settle(answer, signal, parseMyProfile);
}
