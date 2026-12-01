// The error catalogue against the migrations (design 03 §1.3, 05 §4.4; audit L13; B08b). It reads the text
// of every file of supabase/migrations, comments removed, and in it every raise that is an error:
// `raise exception …`, and the forms without a level, `raise using …` and `raise sqlstate '…' using …`,
// which raise an exception too (a bare `raise;` raises the caught error again and is passed over). A raise
// carries `message = '<code>'` and, when the code is one a caller may be shown, `hint = 'errors.<code>'`.
// The check fails when
// - a hint is not 'errors.' + the message;
// - a raise without a hint is not an internal fault named below (a new hint-less code fails until it is named);
// - a code raised with a hint is missing from RPC_ERROR_CODES of @cousj/schemas;
// - a code of RPC_ERROR_CODES, or a named internal fault, appears in no migration's text with that role;
// - a code raised with a hint has no `errors.<code>` string in packages/i18n/en.json (CLAUDE.md: every code
//   has an English string);
// - a migration holds a `hint = '…'` that no raise read here carries, so a raise this file cannot read is
//   never passed over in silence.
// It proves what the migrations' text holds, no more: merged migrations are never edited, so a raise that a
// later `create or replace` drops from the database stays in the text, and this check still counts it.
// It proves itself on planted migration texts (strings in this file, never files).
import { RPC_ERROR_CODES } from '@cousj/schemas';
import { describe, expect, it } from 'vitest';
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

interface Migration {
  path: string;
  text: string;
}

interface Raise {
  at: string;
  message: string | undefined;
  hint: string | undefined;
}

/**
 * A migration's text without its comments. The line comments go first, so a slash and a star inside one
 * (a glob, as in "-- … tests/rpc/*.test.sql") open no block; then a block comment keeps only its line
 * breaks, so the lines after it keep their numbers.
 */
function withoutComments(text: string): string {
  return text
    .split('\n')
    .map((line) => line.replace(/--.*$/, ''))
    .join('\n')
    .replace(/\/\*[\s\S]*?\*\//g, (block) => block.replace(/[^\n]/g, ''));
}

/**
 * Every raise that is an error, up to its semicolon: any `raise` that is not of a lower level, however
 * the level is spaced. With no level, PL/pgSQL raises an exception; a bare `raise;` raises the caught error
 * again and carries no code of its own.
 */
function findRaises(migration: Migration): Raise[] {
  const sql = withoutComments(migration.text);
  const raises: Raise[] = [];
  for (const match of sql.matchAll(
    /\braise\b(?!\s+(?:log|notice|warning|info|debug)\b)(?!\s*;)[^;]*;/gi,
  )) {
    const line = sql.slice(0, match.index).split('\n').length;
    raises.push({
      at: `${migration.path}:${String(line)}`,
      message: /\bmessage\s*=\s*'([^']*)'/i.exec(match[0])?.[1],
      hint: /\bhint\s*=\s*'([^']*)'/i.exec(match[0])?.[1],
    });
  }
  return raises;
}

/** The `hint = '…'` a migration holds outside its comments. */
function countHints(migration: Migration): number {
  return [...withoutComments(migration.text).matchAll(/\bhint\s*=\s*'/gi)].length;
}

function checkErrorCatalogue(
  migrations: Migration[],
  catalogueKeys: readonly string[],
  codes: readonly string[] = RPC_ERROR_CODES,
): string[] {
  const problems: string[] = [];
  for (const migration of migrations) {
    const read = findRaises(migration).filter((raise) => raise.hint !== undefined).length;
    const held = countHints(migration);
    if (read !== held) {
      problems.push(
        `${migration.path}: ${String(held)} hints but ${String(read)} raises read with one: a raise was not read`,
      );
    }
  }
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
      problems.push(`RPC_ERROR_CODES has "${code}", which no migration's text raises`);
  }
  for (const fault of INTERNAL_FAULTS) {
    if (!hintless.has(fault))
      problems.push(`the internal fault "${fault}" is raised in no migration's text`);
  }

  for (const code of hinted) {
    if (!catalogueKeys.includes(`errors.${code}`)) {
      problems.push(`"${code}" has no "errors.${code}" string in packages/i18n/en.json`);
    }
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
  it('reads the raises of the migrations', () => {
    const migrations = repoMigrations();
    const raises = migrations.flatMap(findRaises);
    expect(raises.filter((raise) => raise.hint !== undefined).length).toBeGreaterThanOrEqual(65);
    expect(raises.filter((raise) => raise.hint === undefined).length).toBeGreaterThanOrEqual(8);
    expect(migrations.reduce((sum, migration) => sum + countHints(migration), 0)).toBe(
      raises.filter((raise) => raise.hint !== undefined).length,
    );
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
  // A small world of its own: two codes with a hint, each with a string, and the internal faults.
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
  raise exception using errcode = 'PT500', message = 'ban_hash_key_missing';
  raise exception using errcode = 'XX000', message = 'lock_key_null';
  raise exception using errcode = 'XX000', message = 'setting_missing', detail = '{}';
  raise exception using errcode = 'XX000', message = 'settings_registry_unreadable';
  raise log 'cousj.auth.refused hook=before_user_created rule=%', v_rule;
end;
$$;`,
  };
  const codes = ['invalid_input', 'not_found'];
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

  it("fails on a code of RPC_ERROR_CODES that no migration's text raises", () => {
    expect(checkErrorCatalogue([base], keys, [...codes, 'trip_full'])).toEqual([
      'RPC_ERROR_CODES has "trip_full", which no migration\'s text raises',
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

  it("fails when a named internal fault is in no migration's text", () => {
    const without: Migration = {
      path: base.path,
      text: base.text
        .split('\n')
        .filter((line) => !line.includes("'lock_key_null'"))
        .join('\n'),
    };
    expect(checkErrorCatalogue([without], keys, codes)).toEqual([
      'the internal fault "lock_key_null" is raised in no migration\'s text',
    ]);
  });

  it('reads a raise with no level, which raises an exception too', () => {
    // With a hint: held to the same rules as `raise exception`.
    expect(
      checkErrorCatalogue(
        plant(`raise using errcode = 'PT404', message = 'not_found', hint = 'errors.not_found';`),
        keys,
        codes,
      ),
    ).toEqual([]);
    expect(
      checkErrorCatalogue(
        plant(`raise using errcode = 'PT409', message = 'trip_full', hint = 'errors.trip_full';`),
        keys,
        [...codes, 'trip_full'],
      ),
    ).toEqual(['"trip_full" has no "errors.trip_full" string in packages/i18n/en.json']);
    expect(
      checkErrorCatalogue(
        plant(`raise sqlstate 'PT404' using message = 'not_found', hint = 'errors.invalid_input';`),
        keys,
        codes,
      ),
    ).toEqual([
      "planted/1_new.sql:2: the hint 'errors.invalid_input' must be 'errors.not_found', its message's key",
    ]);
    // Without a hint: a new code fails until it is a named internal fault.
    expect(
      checkErrorCatalogue(
        plant(`raise using errcode = 'XX000', message = 'queue_missing';`),
        keys,
        codes,
      ),
    ).toEqual([
      'planted/1_new.sql:2: "queue_missing" is raised without a hint and is not a named internal fault',
    ]);
    expect(
      checkErrorCatalogue(
        plant(`raise sqlstate 'XX000' using message = 'queue_missing';`),
        keys,
        codes,
      ),
    ).toEqual([
      'planted/1_new.sql:2: "queue_missing" is raised without a hint and is not a named internal fault',
    ]);
  });

  it('fails when a migration holds a hint that no raise read here carries', () => {
    // A semicolon inside the detail ends the statement early for this reader, so the hint is not read.
    expect(
      checkErrorCatalogue(
        plant(
          `raise exception using errcode = 'PT404', message = 'trip_full', detail = 'a; b', hint = 'errors.trip_full';`,
        ),
        keys,
        codes,
      ),
    ).toContain('planted/1_new.sql: 1 hints but 0 raises read with one: a raise was not read');
    // A hint on a lower level is not an error's: it is counted, and no raise read carries it.
    expect(
      checkErrorCatalogue(
        plant(`raise warning using message = 'not_found', hint = 'errors.not_found';`),
        keys,
        codes,
      ),
    ).toEqual(['planted/1_new.sql: 1 hints but 0 raises read with one: a raise was not read']);
  });

  it('reads no raise of a lower level, however it is spaced', () => {
    for (const statement of [
      `raise  notice 'two spaces: %', v_id;`,
      `raise
    warning 'on the next line';`,
      `raise	log 'after a tab';`,
      `RAISE   DEBUG 'in capitals';`,
      `raise info 'one space';`,
    ]) {
      expect(findRaises({ path: 'planted/3.sql', text: statement })).toEqual([]);
      expect(checkErrorCatalogue(plant(statement), keys, codes)).toEqual([]);
    }
  });

  it('reads no raise in a block comment, and keeps the line numbers after one', () => {
    expect(
      findRaises({
        path: 'planted/4.sql',
        text: `/* raise exception using message = 'in_a_block';
   raise exception using message = 'on_its_second_line', hint = 'errors.on_its_second_line'; */
  perform 1; /* raise using message = 'inline'; */
  raise exception using errcode = 'PT404', message = 'not_found', hint = 'errors.not_found';`,
      }),
    ).toEqual([{ at: 'planted/4.sql:4', message: 'not_found', hint: 'errors.not_found' }]);
    expect(
      checkErrorCatalogue(
        plant(
          `/* raise exception using message = 'queue_missing', hint = 'errors.queue_missing'; */`,
        ),
        keys,
        codes,
      ),
    ).toEqual([]);
  });

  it('opens no block comment from inside a line comment', () => {
    // As the migrations write it: "-- ... supabase/tests/rpc/*.test.sql".
    const text = `-- see tests/*.sql
raise exception using message = 'real';
-- a/b */`;
    expect(findRaises({ path: 'planted/6.sql', text })).toEqual([
      { at: 'planted/6.sql:2', message: 'real', hint: undefined },
    ]);
    expect(
      checkErrorCatalogue(
        plant(`-- see tests/*.sql
  raise exception using errcode = 'PT409', message = 'trip_full', hint = 'errors.trip_full';
  -- a/b */`),
        keys,
        codes,
      ),
    ).toEqual([
      '"trip_full" is raised with a hint but is not in RPC_ERROR_CODES (@cousj/schemas)',
      '"trip_full" has no "errors.trip_full" string in packages/i18n/en.json',
    ]);
    // A real block comment still hides its raise, after a line comment that names a glob too.
    expect(
      findRaises({
        path: 'planted/7.sql',
        text: `-- see tests/*.sql
/* raise exception using message = 'in_a_block'; */
raise exception using message = 'real';`,
      }),
    ).toEqual([{ at: 'planted/7.sql:3', message: 'real', hint: undefined }]);
  });

  it('passes over a bare raise, which raises the caught error again', () => {
    const statement = `exception when others then
    raise;`;
    expect(findRaises({ path: 'planted/5.sql', text: statement })).toEqual([]);
    expect(checkErrorCatalogue(plant(statement), keys, codes)).toEqual([]);
  });

  it('reads no raise in a comment, and no raise log', () => {
    expect(
      findRaises({
        path: 'planted/2.sql',
        text: `-- raise exception using message = 'in_a_comment';
  raise log 'not an exception';
  raise notice 'nor this: %', v_id;
  perform 1; -- then: raise exception using message = 'also_in_a_comment';
  RAISE EXCEPTION USING ERRCODE = 'PT404', MESSAGE = 'not_found', HINT = 'errors.not_found';`,
      }),
    ).toEqual([{ at: 'planted/2.sql:5', message: 'not_found', hint: 'errors.not_found' }]);
  });
});
