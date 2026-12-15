// The privacy centre's calls (B43; 09 §2.6): list_my_consents(), the Consents page's list (05 M59), and
// record_consent (B24), its withdrawals. The answer
// is parsed with @cousj/schemas before the caller sees it; a server error comes back parsed (03 §1.3), a
// malformed answer is the `unknown` error. The caller owns the time limit and passes its abort signal.
import {
  parseConsentChange,
  parseConsents,
  type Consent,
  type ConsentChange,
  type OptionalConsentPurpose,
} from '@cousj/schemas';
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

/** The part of a client recordConsent uses; a SupabaseClient typed with the generated Database has it. */
export interface ConsentChangeClient {
  rpc(
    name: 'record_consent',
    args: { p_purpose: string; p_text_version: string; p_action: string },
  ): { abortSignal(signal: AbortSignal): Pending };
}

/** What recordConsent sends: a grant names the current version, a withdrawal the version its grant named. */
export interface ConsentRequest {
  purpose: OptionalConsentPurpose;
  version: string;
  action: 'grant' | 'withdraw';
}

/** Grants or withdraws an optional consent (record_consent, 03 §4.1). */
export async function recordConsent(
  client: ConsentChangeClient,
  { purpose, version, action }: ConsentRequest,
  signal: AbortSignal,
): Promise<RpcResult<ConsentChange>> {
  const answer = await client
    .rpc('record_consent', { p_purpose: purpose, p_text_version: version, p_action: action })
    .abortSignal(signal);
  // An answer for another purpose or action is a fault, never taken for this one.
  return settle(answer, signal, (data) => {
    const done = parseConsentChange(data);
    return done?.purpose === purpose && done.action === action ? done : null;
  });
}
