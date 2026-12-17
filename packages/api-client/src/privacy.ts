// The privacy centre's reads (B43; 09 §2.6): list_my_consents(), the Consents page's list (05 M59). The answer
// is parsed with @cousj/schemas before the caller sees it; a server error comes back parsed (03 §1.3), a
// malformed answer is the `unknown` error. The caller owns the time limit and passes its abort signal.
import { parseConsents, type Consent } from '@cousj/schemas';
import { settle, type Pending, type RpcResult } from './first-run-reads.ts';

/** The part of a client listMyConsents uses; a SupabaseClient typed with the generated Database has it. */
export interface ConsentsClient {
  rpc(name: 'list_my_consents'): { abortSignal(signal: AbortSignal): Pending };
}

/** The caller's own consents, one per purpose (open to a suspended or banned member; not one being deleted). */
export async function listMyConsents(
  client: ConsentsClient,
  signal: AbortSignal,
): Promise<RpcResult<Consent[]>> {
  return settle(await client.rpc('list_my_consents').abortSignal(signal), signal, parseConsents);
}
