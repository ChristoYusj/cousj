// The first run's two reads (B24; 09 §2.6): get_my_account_state(), which the boot runner routes on (05 §6.1),
// and get_legal_document(kind), the texts of M06 and M66. Each answer is parsed with @cousj/schemas before the
// caller sees it. A server error comes back parsed (03 §1.3), so the caller can tell account_inactive or
// not_found from a fault; a malformed answer is the `unknown` error and keeps nothing the server sent. The
// caller owns the time limit and passes its abort signal. supabase-js resolves a fault on the way rather than
// rejecting, an abort included, so it comes back as `timeout`, `network` or `edge_blocked`
// (transport-error.ts; 05 §4.4, §7.4). A call that still rejects (a client set to throw) is not caught.
import {
  parseAccountState,
  parseLegalDocument,
  parseRpcError,
  type AccountState,
  type LegalDocument,
  type LegalDocumentKind,
  type RpcError,
} from '@cousj/schemas';
import { transportError, type TransportError } from './transport-error.ts';

/** A typed read's error: the server's parsed error, or a fault on the way to it. */
export type ReadError = RpcError | TransportError;

/** A typed read's outcome: the parsed answer, or the error. Never both. */
export type RpcResult<T> = { data: T; error: null } | { data: null; error: ReadError };

type Answer = { data: unknown; error: unknown; status: number };

export type Pending = PromiseLike<Answer>;

/** The part of a client getMyAccountState uses; a SupabaseClient typed with the generated Database has it. */
export interface AccountStateClient {
  rpc(name: 'get_my_account_state'): { abortSignal(signal: AbortSignal): Pending };
}

/** The part of a client getLegalDocument uses; a SupabaseClient typed with the generated Database has it. */
export interface LegalDocumentClient {
  rpc(
    name: 'get_legal_document',
    args: { p_kind: string },
  ): {
    abortSignal(signal: AbortSignal): Pending;
  };
}

const MALFORMED: RpcError = { code: 'unknown', params: {}, hint: null };

/** A call's outcome from its answer; the first run's writes (first-run-writes.ts) settle theirs with it too. */
export function settle<T>(
  { data, error, status }: Answer,
  signal: AbortSignal,
  parse: (answer: unknown) => T | null,
): RpcResult<T> {
  // An error wins, even beside an answer that would parse.
  if (error !== null && error !== undefined) {
    return { data: null, error: transportError(error, status, signal) ?? parseRpcError(error) };
  }
  const value = parse(data);
  return value === null ? { data: null, error: MALFORMED } : { data: value, error: null };
}

/** The caller's own account state (any account state but one being deleted: that is account_inactive). */
export async function getMyAccountState(
  client: AccountStateClient,
  signal: AbortSignal,
): Promise<RpcResult<AccountState>> {
  return settle(
    await client.rpc('get_my_account_state').abortSignal(signal),
    signal,
    parseAccountState,
  );
}

/** The current published text of `kind`; not_found when none is published. */
export async function getLegalDocument(
  client: LegalDocumentClient,
  kind: LegalDocumentKind,
  signal: AbortSignal,
): Promise<RpcResult<LegalDocument>> {
  const answer = await client.rpc('get_legal_document', { p_kind: kind }).abortSignal(signal);
  // A text of another kind than the one asked for is a fault, never shown in its place.
  return settle(answer, signal, (data) => {
    const document = parseLegalDocument(data);
    return document?.kind === kind ? document : null;
  });
}
