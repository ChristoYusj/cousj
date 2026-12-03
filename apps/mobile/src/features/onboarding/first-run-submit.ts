// What M06's Continue and M08's Confirm send (B24; 05 M06 S0-78, M08 S0-81; 03 §4.1), through
// @cousj/api-client's typed writes. Continue accepts each text get_my_account_state() says is awaited, at the
// version M06 showed (get_legal_document's; the charter, then the privacy notice), then confirms 18+; Confirm
// sends M08's statements to attest_driver (never withdraw_driver_attestation). Each stops at the first error
// and hands it on as lib/errors.ts's AppError, which errorText words: the server's parsed error
// (invalid_input, account_inactive) and a fault on the way (timeout, network, edge_blocked) already carry its
// code and params. The caller owns the time limit and passes its signal; nothing is sent once it has aborted,
// between two writes too. Every write is a no-op on repeat, so a tap after a timeout sends everything
// again. A call that rejects (a client set to throw) is not caught, as in the api-client.
import {
  acceptLegalDocument,
  attestDriver,
  confirmAge18,
  type AccountState,
  type AgeConfirmation,
  type AgeConfirmationClient,
  type DriverAttestation,
  type DriverAttestationClient,
  type DriverStatements,
  type LegalAcceptanceClient,
  type LegalDocument,
} from '@cousj/api-client';
import type { AppError } from '../../lib/errors';

/** The part of the Supabase client Continue uses. */
export type FirstRunClient = AgeConfirmationClient & LegalAcceptanceClient;

export type FirstRunResult =
  { ok: true; ageConfirmation: AgeConfirmation } | { ok: false; error: AppError };

export type DriverStatementsResult =
  { ok: true; attestation: DriverAttestation } | { ok: false; error: AppError };

/** The order the texts are accepted in, whatever order the server listed them in. */
const ORDER = { charter: 0, privacy_notice: 1 } as const;

// The caller's time limit has run out: the app's own `timeout`, as transport-error.ts names an aborted call.
const TIMED_OUT: AppError = { code: 'timeout', params: {} };

// An awaited text with no published version cannot be accepted (the server refuses every version then), and
// one M06 did not show at the version awaited was not read as it stands (05 M06 writes the version read): M06
// had nothing current to show, so "Refresh and try again" is the sentence, and nothing is sent.
const NOT_AS_SHOWN: AppError = { code: 'invalid_state', params: {} };

/** M06's Continue: accepts every awaited text at the version shown, then confirms 18+. */
export async function acceptFirstRun(
  client: FirstRunClient,
  documentsAwaiting: AccountState['documentsAwaiting'],
  shown: readonly Pick<LegalDocument, 'kind' | 'version'>[],
  signal: AbortSignal,
): Promise<FirstRunResult> {
  const documents: { kind: keyof typeof ORDER; version: string }[] = [];
  for (const { kind, version } of documentsAwaiting) {
    const text = shown.find((document) => document.kind === kind);
    if (version === null || text?.version !== version) return { ok: false, error: NOT_AS_SHOWN };
    documents.push({ kind, version: text.version });
  }
  documents.sort((a, b) => ORDER[a.kind] - ORDER[b.kind]);
  for (const { kind, version } of documents) {
    if (signal.aborted) return { ok: false, error: TIMED_OUT };
    const { error } = await acceptLegalDocument(client, kind, version, signal);
    if (error !== null) return { ok: false, error };
  }
  if (signal.aborted) return { ok: false, error: TIMED_OUT };
  const { data, error } = await confirmAge18(client, signal);
  return error === null ? { ok: true, ageConfirmation: data } : { ok: false, error };
}

/** M08's Confirm: sends the two statements and the wording version they were shown in. */
export async function submitDriverStatements(
  client: DriverAttestationClient,
  statements: DriverStatements,
  signal: AbortSignal,
): Promise<DriverStatementsResult> {
  if (signal.aborted) return { ok: false, error: TIMED_OUT };
  const { data, error } = await attestDriver(client, statements, signal);
  return error === null ? { ok: true, attestation: data } : { ok: false, error };
}
