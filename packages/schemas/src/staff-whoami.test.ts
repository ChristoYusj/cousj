// admin_whoami() and admin_session_start() answers (B19; 06 §4.2 steps 4 and 5, §10): the console routes on
// whoami, so a malformed answer is null and the console treats it as a fault, never as a staff member.
import { describe, expect, it } from 'vitest';
import { parseSessionStart, parseStaffWhoami } from './staff-whoami.ts';

// The shape the migration builds (20261217012000_b19_console_signin.sql): flag keys lose their `features.`
// prefix there. Fictitious values.
const answer = {
  user_id: '00000000-0000-4000-8000-00000000a0d1',
  display_name: 'Lina F.',
  roles: ['moderator'],
  account_status: 'active',
  aal: 'aal2',
  mfa: { required: false, enrolled: true },
  environment: 'local',
  wallet_provider: 'mock',
  flags: { wallet: false, vehicles: true },
};

describe('parseStaffWhoami', () => {
  it("reads a moderator's answer", () => {
    expect(parseStaffWhoami(answer)).toEqual({
      userId: '00000000-0000-4000-8000-00000000a0d1',
      displayName: 'Lina F.',
      roles: ['moderator'],
      accountStatus: 'active',
      aal: 'aal2',
      mfa: { required: false, enrolled: true },
      environment: 'local',
      walletProvider: 'mock',
      flags: { wallet: false, vehicles: true },
    });
  });

  it('reads a member with no staff role, no display name, no environment label or wallet setting', () => {
    const parsed = parseStaffWhoami({
      ...answer,
      display_name: null,
      roles: [],
      aal: 'aal1',
      environment: null,
      wallet_provider: null,
      flags: {},
    });
    expect(parsed).toMatchObject({ displayName: null, roles: [], aal: 'aal1', environment: null });
  });

  it.each(['suspended', 'banned', 'deleting'])('reads account status %s', (status) => {
    expect(parseStaffWhoami({ ...answer, account_status: status })?.accountStatus).toBe(status);
  });

  it.each([
    ['an unknown role', { roles: ['owner'] }],
    ['an unknown account status', { account_status: 'paused' }],
    ['an unknown aal', { aal: 'aal3' }],
    ['a user id that is not a uuid', { user_id: 'x' }],
    ['mfa without enrolled', { mfa: { required: true } }],
    ['mfa without required', { mfa: { enrolled: true } }],
    ['a flag that is not a boolean', { flags: { wallet: 'yes' } }],
    // No profile_private row: the server sends null, and the console must not read that as active.
    ['no account status', { account_status: null }],
    ['no mfa object', { mfa: null }],
    ['roles that are not a list', { roles: 'moderator' }],
  ])('refuses %s', (_name, change) => {
    expect(parseStaffWhoami({ ...answer, ...change })).toBeNull();
  });

  it.each([null, undefined, 'x', 1, []])('refuses %j', (value) => {
    expect(parseStaffWhoami(value)).toBeNull();
  });
});

describe('parseSessionStart', () => {
  it('reads the start time', () => {
    expect(parseSessionStart({ started_at: '2026-12-15T18:00:00.123456+00:00' })).toEqual({
      startedAt: '2026-12-15T18:00:00.123456+00:00',
    });
  });

  it.each([null, {}, { started_at: 'yesterday' }, { started_at: 1 }])('refuses %j', (value) => {
    expect(parseSessionStart(value)).toBeNull();
  });
});
