// The console's member search (B41; 06 §9.5, §10): admin_search_users, audited as user.search. The answer is parsed
// with @cousj/schemas and settles as the other reads do (first-run-reads.ts): the server's parsed error
// (`rate_limited`, `invalid_input`), a fault on the way, or the `unknown` error on a malformed answer. The caller owns
// the time limit and passes its abort signal. The sanctions page searches through admin-sanctions.ts, which keeps
// fewer keys.
import { parseAdminUserSearch, type UserSearch } from '@cousj/schemas';
import { settle, type Pending, type RpcResult } from './first-run-reads.ts';

export type SearchUsersClient = {
  rpc(
    name: 'admin_search_users',
    args: { p_mode: string; p_query: string },
  ): { abortSignal(signal: AbortSignal): Pending };
};

/** At most 20 members: `email` is a whole address, `name` a fragment of three or more characters. */
export async function adminSearchUsers(
  client: SearchUsersClient,
  input: { mode: 'name' | 'email'; query: string },
  signal: AbortSignal,
): Promise<RpcResult<UserSearch>> {
  const answer = await client
    .rpc('admin_search_users', { p_mode: input.mode, p_query: input.query })
    .abortSignal(signal);
  return settle(answer, signal, parseAdminUserSearch);
}
