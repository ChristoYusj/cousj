// B10: every public and svc function has a pgTAP file that declares `-- covers: <function>` (design 09 §4.3).
import { describe, expect, it } from 'vitest';
import {
  coveredFunctions,
  definedFunctions,
  migrationFiles,
  overloadFindings,
  repoFindings,
  rpcCoverageFindings,
} from './rpc-coverage.ts';

describe('definedFunctions: the public and svc functions the migrations leave', () => {
  it('reads create and create or replace, qualified and quoted names, and drops', () => {
    const files = [
      {
        path: '1.sql',
        text: `create function public.get_public_config() returns jsonb as $$ select 1 $$;
create or replace function svc.outbox_claim(p int) returns void as $$ select 1 $$;
CREATE FUNCTION "public"."admin_grant_role"(uuid) returns jsonb as $$ select 1 $$;
create function private.has_role(uuid) returns boolean as $$ select 1 $$;
create function public.old_thing() returns int as $$ select 1 $$;`,
      },
      { path: '2.sql', text: 'drop function if exists public.old_thing();' },
    ];
    expect(definedFunctions(files)).toEqual([
      'public.admin_grant_role',
      'public.get_public_config',
      'svc.outbox_claim',
    ]);
  });

  it('ignores a function named in a comment or inside a body', () => {
    const files = [
      {
        path: '1.sql',
        text: `-- create function public.commented() returns int
create function private.wrapper() returns void language plpgsql as $$
begin
  execute 'create function public.inner_one() returns int as ''select 1''';
end;
$$;`,
      },
    ];
    expect(definedFunctions(files)).toEqual([]);
  });
});

describe('coveredFunctions and rpcCoverageFindings', () => {
  it('reads -- covers: lines and names each uncovered function', () => {
    const covered = coveredFunctions([
      { path: 'a.test.sql', text: '-- covers: public.get_public_config\nselect 1;' },
      { path: 'b.test.sql', text: '--covers:  svc.outbox_claim \n' },
    ]);
    expect(covered).toEqual(['public.get_public_config', 'svc.outbox_claim']);
    expect(
      rpcCoverageFindings(['public.admin_grant_role', 'public.get_public_config'], covered),
    ).toEqual([
      'public.admin_grant_role has no pgTAP file declaring "-- covers: public.admin_grant_role"',
    ]);
  });

  it('passes on the repository', () => {
    expect(repoFindings()).toEqual([]);
  });
});

// Pass 2, /code-review high with a security lens (Thu 12 Nov 2026; evidence/steps/b10/record.md).
describe('pass 2: overloadFindings, one argument list per public or svc function (F4)', () => {
  it('fails on a second argument list in a later migration, whatever the argument names', () => {
    const files = [
      {
        path: '1.sql',
        text: 'create function public.admin_grant_role(p_target uuid, p_role public.staff_role, p_reason text) returns void as $$ select 1 $$;',
      },
      {
        path: '2.sql',
        text: `create or replace function public.admin_grant_role(target uuid, "role" staff_role, reason text default 'x') returns void as $$ select 1 $$;
create function public.admin_grant_role(p_target uuid, p_role staff_role) returns void as $$ select 1 $$;
create function svc.outbox_claim(p_limit int, p_now timestamp with time zone) returns void as $$ select 1 $$;`,
      },
    ];
    expect(overloadFindings(files)).toEqual([
      'public.admin_grant_role is defined with 2 argument lists across the migrations ((uuid,staff_role), (uuid,staff_role,text)): the generated test covers one, so drop the overload or rename it',
    ]);
  });

  it('forgets an argument list that a later migration drops, by its types or by its name alone', () => {
    const files = [
      {
        path: '1.sql',
        text: `create function public.f(p uuid) returns int as $$ select 1 $$;
create function public.f(p uuid, q text) returns int as $$ select 1 $$;
create function public.g(p uuid) returns int as $$ select 1 $$;
create function public.g(p text) returns int as $$ select 1 $$;`,
      },
      {
        path: '2.sql',
        text: 'drop function public.f(uuid, text);\ndrop function if exists public.g;',
      },
    ];
    expect(overloadFindings(files)).toEqual([]);
  });

  it('passes on the repository', () => {
    expect(overloadFindings(migrationFiles())).toEqual([]);
  });
});

describe('pass 2 cross-check: argument lists compare as Postgres identities', () => {
  const findings = (...texts: string[]): string[] =>
    overloadFindings(texts.map((text, index) => ({ path: `${String(index)}.sql`, text })));
  const body = 'returns void as $$ select 1 $$;';

  it('leaves OUT arguments out of the identity, so a drop by the IN types forgets the function', () => {
    expect(
      findings(
        `create function public.f(p_a uuid, out p_b int) ${body}`,
        `drop function public.f(uuid);\ncreate function public.f(p_a uuid) ${body}`,
      ),
    ).toEqual([]);
    expect(
      findings(
        `create function public.g(p_a uuid, out integer, inout p_c text) ${body}`,
        `create or replace function public.g(x uuid, y text) ${body}`,
      ),
    ).toEqual([]);
  });

  it('ignores the columns of returns table, which are not arguments', () => {
    expect(
      findings(
        'create function public.h(p uuid) returns table(a int, b text) as $$ select 1, $$x$$ $$;',
        `drop function public.h(uuid);\ncreate function public.h(p text) ${body}`,
      ),
    ).toEqual([]);
  });

  it.each([
    ['integer', 'int'],
    ['int4', 'integer'],
    ['int8', 'bigint'],
    ['int2', 'smallint'],
    ['bool', 'boolean'],
    ['timestamptz', 'timestamp with time zone'],
    ['timestamp(3) with time zone', 'timestamptz'],
    ['timestamp', 'timestamp without time zone'],
    ['timetz', 'time with time zone'],
    ['varchar(20)', 'character varying'],
    ['char varying', 'varchar'],
    ['char(2)', 'character'],
    ['float8', 'double precision'],
    ['float4', 'real'],
    ['decimal(10, 2)', 'numeric'],
    ['int[]', 'integer[]'],
    ['pg_catalog.int4', 'int'],
  ])('reads %s and %s as one type', (first, second) => {
    expect(
      findings(
        `create function public.f(p_a ${first}) ${body}`,
        `create or replace function public.f(p_a ${second}) ${body}`,
      ),
    ).toEqual([]);
  });

  it('reads an argument named like the first word of a type as a name', () => {
    expect(
      findings(
        `create function public.f(time timestamptz, double int) ${body}`,
        `create or replace function public.f(p timestamp with time zone, q integer) ${body}`,
      ),
    ).toEqual([]);
  });

  it('still tells distinct types apart, by their canonical names', () => {
    expect(
      findings(
        `create function public.f(p_a timestamptz) ${body}`,
        `create function public.f(p_a timestamp) ${body}`,
      ),
    ).toEqual([
      'public.f is defined with 2 argument lists across the migrations ((timestamp with time zone), (timestamp without time zone)): the generated test covers one, so drop the overload or rename it',
    ]);
  });
});
