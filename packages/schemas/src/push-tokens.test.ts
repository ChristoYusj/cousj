// The push token writes' answers (B25; 03 §4.1; 05 §10.2): register_push_token confirms the registration and
// unregister_push_token says whether a row of the caller's was removed. The answer is parsed before use: a
// malformed one, or one that does not confirm the registration, is null.
import { describe, expect, it } from 'vitest';
import { parsePushRegistration, parsePushUnregistration } from './push-tokens.ts';

// The shapes the migration builds (20261113120000_b13a_push_outbox.sql).
const notObjects = [null, undefined, [], 'ok', 1, true];

describe('parsePushRegistration', () => {
  it("reads register_push_token's answer", () => {
    expect(parsePushRegistration({ registered: true })).toEqual({ registered: true });
  });

  it('refuses an answer that does not confirm the registration, a mistyped flag, or no object', () => {
    expect(parsePushRegistration({ registered: false })).toBeNull();
    expect(parsePushRegistration({ registered: 'true' })).toBeNull();
    expect(parsePushRegistration({ registered: 1 })).toBeNull();
    expect(parsePushRegistration({})).toBeNull();
    for (const value of notObjects) expect(parsePushRegistration(value)).toBeNull();
  });
});

describe('parsePushUnregistration', () => {
  it("reads unregister_push_token's answer, whether a row was removed or not", () => {
    expect(parsePushUnregistration({ removed: true })).toEqual({ removed: true });
    // Another member's token, or one already gone, is left alone: removed false, not an error (03 §4.1).
    expect(parsePushUnregistration({ removed: false })).toEqual({ removed: false });
  });

  it('refuses a missing or mistyped flag, or no object', () => {
    expect(parsePushUnregistration({ removed: 'yes' })).toBeNull();
    expect(parsePushUnregistration({ removed: 1 })).toBeNull();
    expect(parsePushUnregistration({ removed: 0 })).toBeNull();
    expect(parsePushUnregistration({ removed: null })).toBeNull();
    expect(parsePushUnregistration({})).toBeNull();
    for (const value of notObjects) expect(parsePushUnregistration(value)).toBeNull();
  });
});
