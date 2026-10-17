import { describe, expect, it } from 'vitest';
import { checkSql } from './sql-conventions.ts';

const definer = (body = 'select 1;'): string => `
create or replace function public.get_thing()
returns int
language plpgsql
security definer
set search_path = ''
as $$
begin
  ${body}
  return 1;
end;
$$;
revoke all on function public.get_thing() from public, anon;
grant execute on function public.get_thing() to authenticated;
comment on function public.get_thing() is 'Returns a thing.';
`;

describe('checkSql (design 09 §2.4 SQL row; CLAUDE.md database rules)', () => {
  it('accepts a well-formed table and SECURITY DEFINER function', () => {
    const sql = `create table private.things (id uuid primary key);
alter table private.things enable row level security;
${definer()}`;
    expect(checkSql('m.sql', sql)).toEqual([]);
  });

  it('refuses a table in our schemas without RLS in the same migration', () => {
    expect(checkSql('m.sql', 'create table if not exists public.canary (id int);')).toEqual([
      'm.sql: table public.canary has no "alter table public.canary enable row level security" in this migration',
    ]);
    expect(checkSql('m.sql', 'create table svc.jobs (id int);')).toHaveLength(1);
    expect(checkSql('m.sql', 'create table things (id int);')).toEqual([
      'm.sql: table public.things has no "alter table public.things enable row level security" in this migration',
    ]);
  });

  it('leaves tables outside our schemas alone', () => {
    expect(checkSql('m.sql', 'create table auth.other (id int);')).toEqual([]);
  });

  it('refuses a SECURITY DEFINER function without the empty search_path or the revoke pair', () => {
    const noPath = definer().replace("set search_path = ''\n", '');
    expect(checkSql('m.sql', noPath)).toEqual([
      "m.sql: function public.get_thing is SECURITY DEFINER without set search_path = ''",
    ]);
    const noRevoke = definer().replace(
      'revoke all on function public.get_thing() from public, anon;\n',
      '',
    );
    expect(checkSql('m.sql', noRevoke)).toEqual([
      'm.sql: function public.get_thing is SECURITY DEFINER without "revoke … on function public.get_thing … from public, anon"',
    ]);
  });

  it('refuses dynamic SQL built with ||', () => {
    expect(checkSql('m.sql', definer("execute 'select ' || quote_ident(x);"))).toEqual([
      'm.sql: function public.get_thing builds dynamic SQL with || (use format() with %I and %L)',
    ]);
    expect(checkSql('m.sql', definer("execute format('select %I', x);"))).toEqual([]);
  });

  it('refuses a public or svc function without a comment', () => {
    const noComment = definer().replace(
      "comment on function public.get_thing() is 'Returns a thing.';\n",
      '',
    );
    expect(checkSql('m.sql', noComment)).toEqual([
      'm.sql: function public.get_thing has no "comment on function"',
    ]);
    const privateFunction = noComment.replaceAll('public.get_thing', 'private.get_thing');
    expect(checkSql('m.sql', privateFunction)).toEqual([]);
  });

  it('ignores SQL comments and text inside function bodies', () => {
    const sql = `-- create table public.commented (id int);
/* create table public.block (id int); */
${definer("raise notice 'create table public.in_body (id int)';")}`;
    expect(checkSql('m.sql', sql)).toEqual([]);
  });
});

describe('checkSql, the edges of a file (B03a coverage)', () => {
  it('reads to the end of a file inside a comment, a body or a statement', () => {
    expect(checkSql('m.sql', 'create table public.t (id int); -- no newline')).toHaveLength(1);
    expect(checkSql('m.sql', 'create table public.t (id int); /* never closed')).toHaveLength(1);
    expect(
      checkSql('m.sql', 'create function private.f() returns int language sql as $$ select 1'),
    ).toEqual([]);
    expect(
      checkSql('m.sql', 'create function public.f() returns int language sql as $$ select 1'),
    ).toEqual(['m.sql: function public.f has no "comment on function"']);
  });

  it('accepts quoted names, "set search_path to" and "revoke execute"', () => {
    const sql = `create table "private"."Things" (id int);
alter table only "private"."Things" enable row level security;
create function svc.run() returns int language plpgsql security definer set search_path to ''
as $fn$ begin return 1; end; $fn$;
revoke execute on function svc.run() from public, anon;
comment on function svc.run() is 'Runs.';`;
    expect(checkSql('m.sql', sql)).toEqual([]);
  });
});
