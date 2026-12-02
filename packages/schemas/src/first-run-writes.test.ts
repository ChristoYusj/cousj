// The first run's three write answers (B24; 03 §4.1; 05 M06, M08): confirm_age_18, accept_legal_document and
// attest_driver each answer with their own confirmation of the write. The answer is parsed before use: a
// malformed one, or one that does not confirm the write, is null.
import { describe, expect, it } from 'vitest';
import {
  parseAgeConfirmation,
  parseDriverAttestation,
  parseLegalAcceptance,
} from './first-run-writes.ts';

// The shapes the migration builds (20261128090000_b24a_first_run.sql), with PostgreSQL's jsonb timestamp.
const age = { age_confirmed: true, onboarded: false };
const acceptance = { kind: 'privacy_notice', version: 'privacy_notice@v1', onboarded: true };
const driver = { driver_attested: true, valid_until: '2027-12-02T10:00:00.123456+00:00' };

const notObjects = [null, undefined, [], 'ok', 1, true];

describe('parseAgeConfirmation', () => {
  it("reads confirm_age_18's answer, onboarded or not", () => {
    expect(parseAgeConfirmation(age)).toEqual({ ageConfirmed: true, onboarded: false });
    expect(parseAgeConfirmation({ ...age, onboarded: true })).toEqual({
      ageConfirmed: true,
      onboarded: true,
    });
  });

  it('refuses an answer that does not confirm the age, a missing or mistyped field, or no object', () => {
    expect(parseAgeConfirmation({ ...age, age_confirmed: false })).toBeNull();
    expect(parseAgeConfirmation({ ...age, age_confirmed: 'true' })).toBeNull();
    expect(parseAgeConfirmation({ age_confirmed: true })).toBeNull();
    expect(parseAgeConfirmation({ ...age, onboarded: null })).toBeNull();
    for (const value of notObjects) expect(parseAgeConfirmation(value)).toBeNull();
  });
});

describe('parseLegalAcceptance', () => {
  it("reads accept_legal_document's answer for the charter and the privacy notice", () => {
    expect(parseLegalAcceptance(acceptance)).toEqual({
      kind: 'privacy_notice',
      version: 'privacy_notice@v1',
      onboarded: true,
    });
    expect(parseLegalAcceptance({ ...acceptance, kind: 'charter' })?.kind).toBe('charter');
  });

  it('refuses a kind the first run does not accept, an empty version, a missing field, or no object', () => {
    // accept_legal_document takes only the charter and the privacy notice (03 §4.1).
    expect(parseLegalAcceptance({ ...acceptance, kind: 'wallet_terms' })).toBeNull();
    expect(parseLegalAcceptance({ ...acceptance, kind: 'Charter' })).toBeNull();
    expect(parseLegalAcceptance({ ...acceptance, version: '' })).toBeNull();
    expect(parseLegalAcceptance({ ...acceptance, version: null })).toBeNull();
    expect(parseLegalAcceptance({ kind: 'charter', version: 'charter@v1' })).toBeNull();
    for (const value of notObjects) expect(parseLegalAcceptance(value)).toBeNull();
  });
});

describe('parseDriverAttestation', () => {
  it("reads attest_driver's answer with the attestation's end", () => {
    expect(parseDriverAttestation(driver)).toEqual({
      driverAttested: true,
      validUntil: '2027-12-02T10:00:00.123456+00:00',
    });
  });

  it('refuses an answer that does not confirm the attestation, an end that is not a timestamp, or no object', () => {
    expect(parseDriverAttestation({ ...driver, driver_attested: false })).toBeNull();
    expect(parseDriverAttestation({ ...driver, valid_until: null })).toBeNull();
    expect(parseDriverAttestation({ ...driver, valid_until: 'next year' })).toBeNull();
    expect(parseDriverAttestation({ driver_attested: true })).toBeNull();
    for (const value of notObjects) expect(parseDriverAttestation(value)).toBeNull();
  });
});
