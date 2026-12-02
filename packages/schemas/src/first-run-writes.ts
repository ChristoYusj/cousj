// The first run's three write answers (B24; 03 §4.1; 05 M06, M08): what confirm_age_18, accept_legal_document
// and attest_driver return. Built by 20261128090000_b24a_first_run.sql. Each answer is the server's own
// confirmation of the write, so one that does not confirm it (a false flag) is as malformed as a missing
// field: null.
import { z } from 'zod';
import type { AwaitedDocumentKind } from './account-state.ts';

/** confirm_age_18's answer: the 18+ attestation is recorded; onboarded once both texts are accepted too. */
export interface AgeConfirmation {
  ageConfirmed: true;
  onboarded: boolean;
}

/** accept_legal_document's answer: the text and the version accepted, and whether the first run is done. */
export interface LegalAcceptance {
  kind: AwaitedDocumentKind;
  version: string;
  onboarded: boolean;
}

/** attest_driver's answer: the statement holds until validUntil (12 months, 02 §6.1.5), an ISO 8601 string. */
export interface DriverAttestation {
  driverAttested: true;
  validUntil: string;
}

const age = z.object({ age_confirmed: z.literal(true), onboarded: z.boolean() });

const acceptance = z.object({
  kind: z.enum(['charter', 'privacy_notice']),
  version: z.string().min(1),
  onboarded: z.boolean(),
});

const driver = z.object({
  driver_attested: z.literal(true),
  valid_until: z.iso.datetime({ offset: true }),
});

export function parseAgeConfirmation(answer: unknown): AgeConfirmation | null {
  const parsed = age.safeParse(answer);
  return parsed.success ? { ageConfirmed: true, onboarded: parsed.data.onboarded } : null;
}

export function parseLegalAcceptance(answer: unknown): LegalAcceptance | null {
  const parsed = acceptance.safeParse(answer);
  if (!parsed.success) return null;
  const { kind, version, onboarded } = parsed.data;
  return { kind, version, onboarded };
}

export function parseDriverAttestation(answer: unknown): DriverAttestation | null {
  const parsed = driver.safeParse(answer);
  return parsed.success ? { driverAttested: true, validUntil: parsed.data.valid_until } : null;
}
