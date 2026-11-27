// The error catalogue against the migrations (design 03 §1.3, 05 §4.4; audit L13; B08b). Every `raise
// exception` of supabase/migrations is read as text. A raise carries `message = '<code>'` and, when the code
// is one a caller may be shown, `hint = 'errors.<code>'`. The check fails when
// - a hint is not 'errors.' + the message;
// - a raise without a hint is not an internal fault named below (a new hint-less code fails until it is named);
// - a code raised with a hint is missing from RPC_ERROR_CODES of @cousj/schemas, or a code of that list is no
//   longer raised;
// - a code raised with a hint has no `errors.<code>` string in packages/i18n/en.json, unless it is named below
//   with the reason it needs none in the app today; and a named code that got a string, or is no longer
//   raised, fails too, so the lists cannot go stale.
// It proves itself on planted migration texts (strings in this file, never files).
import { describe, expect, it } from 'vitest';
import { RPC_ERROR_CODES } from '../../packages/schemas/src/rpc-error.ts';
import { read, walk } from './lib/repo.ts';

/**
 * Programming or deployment faults: raised without a hint, never shown, read by the app as `unknown`.
 * - ban_hash_key_missing (PT500): private.subject_hash, the Vault key of the ban list is not set (B09).
 * - lock_key_null (XX000): private.lock_key was given a null kind or id (B11b).
 * - setting_missing (XX000): private.setting was asked for a key app_settings does not hold (B11b).
 * - settings_registry_unreadable (XX000): private.check_settings_registry could not read a registry value
 *   it compares (B11b).
 */
const INTERNAL_FAULTS = [
  'ban_hash_key_missing',
  'lock_key_null',
  'setting_missing',
  'settings_registry_unreadable',
];

/**
 * Codes with a hint whose string is not in the app's catalogue, each with its reason.
 * Console only: raised by admin_grant_role, admin_revoke_role and private.require_reason once the caller is
 * known to be an admin. The console's own catalogue brings their strings (B19).
 */
const CONSOLE_ONLY = [
  'already_has_role',
  'last_admin',
  'reason_required',
  'self_action_forbidden',
  'target_not_active',
];

/**
 * No RPC a member's app calls can raise these today, and the design gives no general sentence for them. The
 * step whose RPC first raises one to a member adds its string and takes the name off this list.
 * - idempotency_key_reused: private.idem_begin, which no RPC calls yet.
 * - invalid_state: private.check_transition, the audit chain, idem_begin, the settings registry and
 *   admin_revoke_role; 05 §4.4 words it per screen ("This trip has already started.").
 * - reauth_required: private.assert_recent_sso, called by the admin RPCs only; in the app it opens the
 *   step-up sign-in and shows no sentence (05 §4.4, §6.13).
 */
const NO_MEMBER_RPC_YET = ['idempotency_key_reused', 'invalid_state', 'reauth_required'];

interface Migration {
  path: string;
  text: string;
}

interface Raise {
  at: string;
  message: string | undefined;
  hint: string | undefined;
}

/** Every `raise exception` statement, up to its semicolon, with SQL line comments removed. */
function findRaises(migration: Migration): Raise[] {
  const sql = migration.text
    .split('\n')
    .map((line) => line.replace(/--.*$/, ''))
    .join('\n');
  const raises: Raise[] = [];
  for (const match of sql.matchAll(/\braise\s+exception\b[^;]*;/gi)) {
    const line = sql.slice(0, match.index).split('\n').length;
    raises.push({
      at: `${migration.path}:${String(line)}`,
      message: /\bmessage\s*=\s*'([^']*)'/i.exec(match[0])?.[1],
      hint: /\bhint\s*=\s*'([^']*)'/i.exec(match[0])?.[1],
    });
  }
  return raises;
}

function checkErrorCatalogue(
  migrations: Migration[],
  catalogueKeys: readonly string[],
  codes: readonly string[] = RPC_ERROR_CODES,
): string[] {
  const problems: string[] = [];
  const hinted = new Set<string>();
  const hintless = new Set<string>();
  for (const raise of migrations.flatMap(findRaises)) {
    if (raise.message === undefined || !/^[a-z][a-z0-9_]*$/.test(raise.message)) {
      problems.push(`${raise.at}: a raise needs message = '<code>', a code in snake_case`);
      continue;
    }
    if (raise.hint === undefined) {
      hintless.add(raise.message);
      if (!INTERNAL_FAULTS.includes(raise.message)) {
        problems.push(
          `${raise.at}: "${raise.message}" is raised without a hint and is not a named internal fault`,
        );
      }
      continue;
    }
    if (raise.hint !== `errors.${raise.message}`) {
      problems.push(
        `${raise.at}: the hint '${raise.hint}' must be 'errors.${raise.message}', its message's key`,
      );
      continue;
    }
    if (INTERNAL_FAULTS.includes(raise.message)) {
      problems.push(`${raise.at}: the internal fault "${raise.message}" must not carry a hint`);
    }
    hinted.add(raise.message);
  }

  for (const code of hinted) {
    if (!codes.includes(code)) {
      problems.push(
        `"${code}" is raised with a hint but is not in RPC_ERROR_CODES (@cousj/schemas)`,
      );
    }
  }
  for (const code of codes) {
    if (!hinted.has(code))
      problems.push(`RPC_ERROR_CODES has "${code}", which no migration raises`);
  }
  for (const fault of INTERNAL_FAULTS) {
    if (!hintless.has(fault)) problems.push(`the internal fault "${fault}" is no longer raised`);
  }

  const withoutString = [...CONSOLE_ONLY, ...NO_MEMBER_RPC_YET];
  for (const code of hinted) {
    const hasString = catalogueKeys.includes(`errors.${code}`);
    const named = withoutString.includes(code);
    if (!hasString && !named) {
      problems.push(`"${code}" has no "errors.${code}" string in packages/i18n/en.json`);
    }
    if (hasString && named) {
      problems.push(`"${code}" has a string now: take it off the list of codes without one`);
    }
  }
  for (const code of withoutString) {
    if (!hinted.has(code))
      problems.push(`"${code}" is named as a code without a string but is not raised`);
  }
  return problems;
}

function repoMigrations(): Migration[] {
  return walk('supabase/migrations')
    .filter((path) => path.endsWith('.sql'))
    .map((path) => ({ path, text: read(path) }));
}

function repoKeys(): string[] {
  return Object.keys(JSON.parse(read('packages/i18n/en.json')) as Record<string, string>);
}

describe('the error catalogue and the migrations (03 §1.3; audit L13)', () => {
  it('reads every raise of the migrations: as many hints as the files hold', () => {
    const migrations = repoMigrations();
    const raises = migrations.flatMap(findRaises);
    // Counted another way: every `hint = '…'` outside a comment belongs to one raise that was read.
    const hints = migrations
      .flatMap((migration) => migration.text.split('\n'))
      .map((line) => line.replace(/--.*$/, ''))
      .filter((line) => /\bhint\s*=\s*'/.test(line)).length;
    expect(hints).toBeGreaterThanOrEqual(65);
    expect(raises.filter((raise) => raise.hint !== undefined)).toHaveLength(hints);
    expect(raises.filter((raise) => raise.hint === undefined).length).toBeGreaterThanOrEqual(8);
  });

  it('holds on the repository: hints, internal faults, RPC_ERROR_CODES and the strings', () => {
    expect(checkErrorCatalogue(repoMigrations(), repoKeys())).toEqual([]);
  });

  it('names the four internal faults the migrations raise without a hint', () => {
    const hintless = repoMigrations()
      .flatMap(findRaises)
      .filter((raise) => raise.hint === undefined)
      .map((raise) => raise.message);
    expect([...new Set(hintless)].sort()).toEqual(INTERNAL_FAULTS);
  });
});

describe('the check on planted migration texts', () => {
  // A small world of its own: three codes with a hint, each with a string, and the internal faults.
  const base: Migration = {
    path: 'planted/0_base.sql',
    text: `
create function private.a() returns void language plpgsql as $$
begin
  raise exception using
    errcode = 'PT400',
    message = 'invalid_input',
    detail = json_build_object('field', 'x', 'rule', 'required')::text,
    hint = 'errors.invalid_input';
  raise exception using errcode = 'PT404', message = 'not_found', hint = 'errors.not_found';
  raise exception using errcode = 'PT409', message = 'last_admin', hint = 'errors.last_admin';
  raise exception using errcode = 'PT409', message = 'already_has_role', hint = 'errors.already_has_role';
  raise exception using errcode = 'PT400', message = 'reason_required', hint = 'errors.reason_required';
  raise exception using errcode = 'PT403', message = 'self_action_forbidden', hint = 'errors.self_action_forbidden';
  raise exception using errcode = 'PT409', message = 'target_not_active', hint = 'errors.target_not_active';
  raise exception using errcode = 'PT422', message = 'idempotency_key_reused', hint = 'errors.idempotency_key_reused';
  raise exception using errcode = 'PT409', message = 'invalid_state', hint = 'errors.invalid_state';
  raise exception using errcode = 'PT401', message = 'reauth_required', hint = 'errors.reauth_required';
  raise exception using errcode = 'PT500', message = 'ban_hash_key_missing';
  raise exception using errcode = 'XX000', message = 'lock_key_null';
  raise exception using errcode = 'XX000', message = 'setting_missing', detail = '{}';
  raise exception using errcode = 'XX000', message = 'settings_registry_unreadable';
  raise log 'cousj.auth.refused hook=before_user_created rule=%', v_rule;
end;
$$;`,
  };
  const codes = ['invalid_input', 'not_found', ...CONSOLE_ONLY, ...NO_MEMBER_RPC_YET];
  const keys = ['errors.invalid_input', 'errors.not_found', 'errors.unknown'];
  const plant = (statement: string): Migration[] => [
    base,
    { path: 'planted/1_new.sql', text: `begin\n  ${statement}\nend;` },
  ];

  it('accepts the planted base', () => {
    expect(checkErrorCatalogue([base], keys, codes)).toEqual([]);
  });

  it('fails on a hint whose code has no string in en.json', () => {
    expect(
      checkErrorCatalogue(
        plant(
          `raise exception using errcode = 'PT409', message = 'trip_full', hint = 'errors.trip_full';`,
        ),
        keys,
        [...codes, 'trip_full'],
      ),
    ).toEqual(['"trip_full" has no "errors.trip_full" string in packages/i18n/en.json']);
  });

  it('fails on a code raised with a hint that RPC_ERROR_CODES lacks', () => {
    expect(
      checkErrorCatalogue(
        plant(
          `raise exception using errcode = 'PT409', message = 'trip_full', hint = 'errors.trip_full';`,
        ),
        [...keys, 'errors.trip_full'],
        codes,
      ),
    ).toEqual(['"trip_full" is raised with a hint but is not in RPC_ERROR_CODES (@cousj/schemas)']);
  });

  it('fails on a code of RPC_ERROR_CODES that no migration raises', () => {
    expect(checkErrorCatalogue([base], keys, [...codes, 'trip_full'])).toEqual([
      'RPC_ERROR_CODES has "trip_full", which no migration raises',
    ]);
  });

  it("fails on a hint that is not its message's key, on several lines too", () => {
    expect(
      checkErrorCatalogue(
        plant(`raise exception using
    errcode = 'PT404',
    message = 'not_found',
    hint = 'errors.invalid_input';`),
        keys,
        codes,
      ),
    ).toEqual([
      "planted/1_new.sql:2: the hint 'errors.invalid_input' must be 'errors.not_found', its message's key",
    ]);
    expect(
      checkErrorCatalogue(
        plant(
          `raise exception using errcode = 'PT404', message = 'not_found', hint = 'not_found';`,
        ),
        keys,
        codes,
      ),
    ).toEqual([
      "planted/1_new.sql:2: the hint 'not_found' must be 'errors.not_found', its message's key",
    ]);
  });

  it('fails on a new code raised without a hint', () => {
    expect(
      checkErrorCatalogue(
        plant(`raise exception using errcode = 'XX000', message = 'queue_missing';`),
        keys,
        codes,
      ),
    ).toEqual([
      'planted/1_new.sql:2: "queue_missing" is raised without a hint and is not a named internal fault',
    ]);
    // A catalogue code that lost its hint is caught the same way.
    expect(
      checkErrorCatalogue(
        plant(`raise exception using errcode = 'PT404', message = 'not_found';`),
        keys,
        codes,
      ),
    ).toEqual([
      'planted/1_new.sql:2: "not_found" is raised without a hint and is not a named internal fault',
    ]);
  });

  it('fails on an internal fault that carries a hint', () => {
    expect(
      checkErrorCatalogue(
        plant(
          `raise exception using errcode = 'XX000', message = 'setting_missing', hint = 'errors.setting_missing';`,
        ),
        keys,
        codes,
      ),
    ).toContain('planted/1_new.sql:2: the internal fault "setting_missing" must not carry a hint');
  });

  it('fails on a raise with no message code', () => {
    for (const statement of [
      `raise exception 'something broke: %', v_id;`,
      `raise exception using errcode = 'PT400', message = 'Not a code', hint = 'errors.invalid_input';`,
    ]) {
      expect(checkErrorCatalogue(plant(statement), keys, codes)).toEqual([
        "planted/1_new.sql:2: a raise needs message = '<code>', a code in snake_case",
      ]);
    }
  });

  it('fails when a list in this file goes stale', () => {
    expect(checkErrorCatalogue([base], [...keys, 'errors.last_admin'], codes)).toEqual([
      '"last_admin" has a string now: take it off the list of codes without one',
    ]);
    const without = (code: string): Migration => ({
      path: base.path,
      text: base.text
        .split('\n')
        .filter((line) => !line.includes(`'${code}'`))
        .join('\n'),
    });
    expect(
      checkErrorCatalogue(
        [without('reauth_required')],
        keys,
        codes.filter((code) => code !== 'reauth_required'),
      ),
    ).toEqual(['"reauth_required" is named as a code without a string but is not raised']);
    expect(checkErrorCatalogue([without('lock_key_null')], keys, codes)).toEqual([
      'the internal fault "lock_key_null" is no longer raised',
    ]);
  });

  it('reads no raise in a comment, and no raise log', () => {
    expect(
      findRaises({
        path: 'planted/2.sql',
        text: `-- raise exception using message = 'in_a_comment';
  raise log 'not an exception';
  perform 1; -- then: raise exception using message = 'also_in_a_comment';
  RAISE EXCEPTION USING ERRCODE = 'PT404', MESSAGE = 'not_found', HINT = 'errors.not_found';`,
      }),
    ).toEqual([{ at: 'planted/2.sql:4', message: 'not_found', hint: 'errors.not_found' }]);
  });
});
