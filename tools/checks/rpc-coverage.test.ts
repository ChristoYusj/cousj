// B10: every public and svc function has a pgTAP file that declares `-- covers: <function>` (design 09 §4.3).
import { describe, expect, it } from 'vitest';
import {
  coveredFunctions,
  definedFunctions,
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
