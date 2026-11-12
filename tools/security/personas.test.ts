// B10: the drift test between supabase/tests/fixtures/personas.sql and packages/test-fixtures/personas.json
// (design 09 §4.3): the pgTAP personas carry the ids, names, e-mails and Entra-shaped claims of the JSON file,
// and the account states of 08 §7.1 and 02 §12.1. Fictitious people only.
import { describe, expect, it } from 'vitest';
import { read } from '../checks/lib/repo.ts';
import { PERSONAS_SQL, loadMatrixPersonas, parsePersonasSql } from './matrix.ts';

const json = loadMatrixPersonas();
const sql = parsePersonasSql(read(PERSONAS_SQL));
const members = sql.filter((row) => row.userId !== null);

describe('personas.sql mirrors personas.json', () => {
  it('lists anon, the 14 coded personas in the same order, then svc', () => {
    expect(sql.map((row) => row.code)).toEqual(['anon', ...json.map((p) => p.code), 'svc']);
  });

  it('uses the same id, username, name, group, e-mail, tenant and object id', () => {
    for (const persona of json) {
      const row = sql.find((r) => r.code === persona.code);
      expect(row, persona.code).toEqual(
        expect.objectContaining({
          username: persona.username,
          first: persona.first,
          last: persona.last,
          badge: persona.group,
          email: persona.email,
          userId: persona.uid,
          oid: persona.oid,
          tid: persona.tid,
        }),
      );
    }
  });

  it('gives anon and svc no account', () => {
    for (const code of ['anon', 'svc']) {
      expect(sql.find((row) => row.code === code)).toEqual(
        expect.objectContaining({ userId: null, email: null, sessionId: null }),
      );
    }
  });
});

describe('the account states of 08 §7.1 and 02 §12.1', () => {
  it('suspends U-SUS, bans U-BAN, leaves U-NEW not onboarded and the others active', () => {
    const state = Object.fromEntries(members.map((row) => [row.code, row.state]));
    expect(state).toEqual({
      'U-DRV': 'active',
      'U-ACC': 'active',
      'U-REQ': 'active',
      'U-INV': 'active',
      'U-PIN': 'active',
      'U-UNR': 'active',
      'U-BLK': 'active',
      'U-SUS': 'suspended',
      'U-PAST': 'active',
      'U-CXL': 'active',
      'U-NEW': 'not_onboarded',
      'U-BAN': 'banned',
      MOD: 'active',
      ADM: 'active',
    });
  });

  it('gives every member its own SSO session, and ADM alone a stale one (08 §5.9)', () => {
    const sessions = members.map((row) => row.sessionId);
    expect(new Set(sessions).size).toBe(14);
    expect(sessions.every((id) => id !== null)).toBe(true);
    expect(members.filter((row) => row.staleSessionId !== null).map((row) => row.code)).toEqual([
      'ADM',
    ]);
  });
});
