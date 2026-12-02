// The first run's three writes (B24; 03 §4.1; 05 M06, M08): confirm_age_18() for "I am 18 or older",
// accept_legal_document(kind, version) for the charter and the privacy notice, and attest_driver for M08's
// licence-and-insurance statement. Each answer is parsed with @cousj/schemas and settled as the reads settle
// theirs (first-run-reads.ts): the parsed answer, the server's parsed error (invalid_input, account_inactive,
// 03 §1.3) or a fault on the way (timeout, network, edge_blocked), never both; a malformed answer is `unknown`
// and keeps nothing the server sent. The caller owns the time limit and passes its abort signal. Each RPC is a
// no-op on repeat (03 §4.1), so a write that timed out can be sent again.
import {
  parseAgeConfirmation,
  parseDriverAttestation,
  parseLegalAcceptance,
  type AgeConfirmation,
  type AwaitedDocumentKind,
  type DriverAttestation,
  type LegalAcceptance,
} from '@cousj/schemas';
import { settle, type Pending, type RpcResult } from './first-run-reads.ts';

/** The part of a client confirmAge18 uses; a SupabaseClient typed with the generated Database has it. */
export interface AgeConfirmationClient {
  rpc(
    name: 'confirm_age_18',
    args: { p_is_adult: boolean },
  ): {
    abortSignal(signal: AbortSignal): Pending;
  };
}

/** The part of a client acceptLegalDocument uses; a SupabaseClient typed with the generated Database has it. */
export interface LegalAcceptanceClient {
  rpc(
    name: 'accept_legal_document',
    args: { p_kind: string; p_version: string },
  ): {
    abortSignal(signal: AbortSignal): Pending;
  };
}

/** The part of a client attestDriver uses; a SupabaseClient typed with the generated Database has it. */
export interface DriverAttestationClient {
  rpc(
    name: 'attest_driver',
    args: { p_has_licence: boolean; p_has_insurance: boolean; p_version: string },
  ): {
    abortSignal(signal: AbortSignal): Pending;
  };
}

/** M08's two tick boxes and the wording version they were shown in (08 §20.8). */
export interface DriverStatements {
  hasLicence: boolean;
  hasInsurance: boolean;
  version: string;
}

/** Records "I am 18 or older" (the only answer the page offers) and completes the first run when it can. */
export async function confirmAge18(
  client: AgeConfirmationClient,
  signal: AbortSignal,
): Promise<RpcResult<AgeConfirmation>> {
  return settle(
    await client.rpc('confirm_age_18', { p_is_adult: true }).abortSignal(signal),
    signal,
    parseAgeConfirmation,
  );
}

/** Accepts the charter or the privacy notice at the version shown (invalid_input if not the current one). */
export async function acceptLegalDocument(
  client: LegalAcceptanceClient,
  kind: AwaitedDocumentKind,
  version: string,
  signal: AbortSignal,
): Promise<RpcResult<LegalAcceptance>> {
  const answer = await client
    .rpc('accept_legal_document', { p_kind: kind, p_version: version })
    .abortSignal(signal);
  // An answer for another text than the one accepted is a fault, never taken for it.
  return settle(answer, signal, (data) => {
    const acceptance = parseLegalAcceptance(data);
    return acceptance?.kind === kind && acceptance.version === version ? acceptance : null;
  });
}

/** Records M08's statements, each sent as given: the server refuses one that is not true (invalid_input). */
export async function attestDriver(
  client: DriverAttestationClient,
  { hasLicence, hasInsurance, version }: DriverStatements,
  signal: AbortSignal,
): Promise<RpcResult<DriverAttestation>> {
  const args = { p_has_licence: hasLicence, p_has_insurance: hasInsurance, p_version: version };
  return settle(
    await client.rpc('attest_driver', args).abortSignal(signal),
    signal,
    parseDriverAttestation,
  );
}
