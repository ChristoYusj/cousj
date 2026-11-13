// B10: the coverage check (design 08 §7.5, 09 §4.3). It fails when a table, a column restriction or a
// public/svc function exists in the database but not in the matrix files, or the reverse; and when a private
// helper the RPC matrix names does not exist. The Realtime topic prefixes join with B12.
import { describe, expect, it } from 'vitest';
import type { RlsMatrix, RpcMatrix } from './matrix.ts';
import { CATALOG_SQL, coverageFindings, type Catalog } from './matrix-coverage.ts';

const rls: RlsMatrix = {
  version: 1,
  defaults: { deny_writes: true, anon: 'denied', svc: 'denied' },
  tables: {
    'public.profiles': {
      rls: 'required',
      rows: { own_row: 'id = :uid' },
      select: { own_row: ['members'] },
      columns: { badge: { select: [] } },
    },
    'private.canary': {
      rls: 'required',
      fixture_only: true,
      rows: { any_row: 'true' },
      select: { any_row: [] },
    },
  },
};
const rpc: RpcMatrix = {
  version: 1,
  rpcs: {
    get_public_config: {
      call: 'public.get_public_config()',
      allow: ['anon', 'members'],
      others: '42501',
    },
  },
  private: { owner_only: ['private.has_role(uuid, staff_role)'] },
};
const catalog: Catalog = {
  tables: ['public.profiles'],
  restrictedColumns: ['public.profiles.badge'],
  functions: ['public.get_public_config'],
  // Pass 2, F3: an unlisted private helper is now a finding (below), so the agreeing catalog lists none.
  privateFunctions: ['private.has_role(uuid,staff_role)'],
};

describe('coverageFindings', () => {
  it('passes when the database and the matrices agree', () => {
    expect(coverageFindings(catalog, rls, rpc)).toEqual([]);
  });

  it('fails on a planted uncovered table', () => {
    const planted = { ...catalog, tables: [...catalog.tables, 'public.planted'] };
    expect(coverageFindings(planted, rls, rpc)).toEqual([
      'table public.planted is in the database but not in security/rls-matrix.yaml',
    ]);
  });

  it('fails on a matrix table the database does not have, except a fixture-only one', () => {
    const gone = { ...catalog, tables: [], restrictedColumns: [] };
    expect(coverageFindings(gone, rls, rpc)).toEqual([
      'table public.profiles is in security/rls-matrix.yaml but not in the database',
      'column public.profiles.badge is restricted in security/rls-matrix.yaml but not in the database',
    ]);
  });

  it('fails on a column restriction the matrix does not list, and on a listed one that is granted', () => {
    const more = {
      ...catalog,
      restrictedColumns: ['public.profiles.badge', 'public.profiles.created_at'],
    };
    expect(coverageFindings(more, rls, rpc)).toEqual([
      'column public.profiles.created_at is restricted in the database but not in security/rls-matrix.yaml',
    ]);
    const granted = { ...catalog, restrictedColumns: [] };
    expect(coverageFindings(granted, rls, rpc)).toEqual([
      'column public.profiles.badge is restricted in security/rls-matrix.yaml but not in the database',
    ]);
  });

  it('fails on a public or svc function the RPC matrix does not list, and the reverse', () => {
    const more = { ...catalog, functions: [...catalog.functions, 'svc.outbox_claim'] };
    expect(coverageFindings(more, rls, rpc)).toEqual([
      'function svc.outbox_claim is in the database but not in security/rpc-matrix.yaml',
    ]);
    const none = { ...catalog, functions: [] };
    expect(coverageFindings(none, rls, rpc)).toEqual([
      'function public.get_public_config is in security/rpc-matrix.yaml but not in the database',
    ]);
  });

  it('fails on a private helper the RPC matrix names that does not exist (spacing and public. ignored)', () => {
    const none = { ...catalog, privateFunctions: [] };
    expect(coverageFindings(none, rls, rpc)).toEqual([
      'function private.has_role(uuid, staff_role) is in security/rpc-matrix.yaml but not in the database',
    ]);
    const qualified = {
      ...catalog,
      privateFunctions: ['private.has_role(uuid, public.staff_role)'],
    };
    expect(coverageFindings(qualified, rls, rpc)).toEqual([]);
  });
});

describe('CATALOG_SQL', () => {
  it('reads our schemas, leaves extension objects out and prints one JSON object', () => {
    expect(CATALOG_SQL).toContain("('public', 'private', 'svc', 'wallet')");
    expect(CATALOG_SQL).toContain("deptype = 'e'");
    expect(CATALOG_SQL.trim().startsWith('select pg_catalog.json_build_object(')).toBe(true);
  });
});

describe('coverageFindings: qualified RPC names and a matrix with no private helpers', () => {
  it('reads an svc RPC by its qualified name and needs no private section', () => {
    const svc: RpcMatrix = {
      version: 1,
      rpcs: {
        get_public_config: { call: 'public.get_public_config()', allow: ['anon'], others: '42501' },
        'svc.outbox_claim': { call: 'svc.outbox_claim(1)', allow: ['svc'], others: '42501' },
      },
    };
    // Pass 2, F3: a database private helper now needs a matrix row, so this database has none.
    const both = {
      ...catalog,
      functions: ['public.get_public_config', 'svc.outbox_claim'],
      privateFunctions: [],
    };
    expect(coverageFindings(both, rls, svc)).toEqual([]);
    const partial: RpcMatrix = { ...svc, private: { authenticated: ['private.missing(uuid)'] } };
    expect(coverageFindings(both, rls, partial)).toEqual([
      'function private.missing(uuid) is in security/rpc-matrix.yaml but not in the database',
    ]);
  });
});

// Pass 2, /code-review high with a security lens (Thu 12 Nov 2026; evidence/steps/b10/record.md).
describe('pass 2: private and wallet functions both ways (F3)', () => {
  it('fails on a private or wallet function the RPC matrix does not list', () => {
    const more = {
      ...catalog,
      privateFunctions: [
        ...catalog.privateFunctions,
        'private.is_clean_text(text,integer)',
        'wallet.post_entry(uuid,bigint)',
      ],
    };
    expect(coverageFindings(more, rls, rpc)).toEqual([
      'function private.is_clean_text(text,integer) is in the database but not in security/rpc-matrix.yaml',
      'function wallet.post_entry(uuid,bigint) is in the database but not in security/rpc-matrix.yaml',
    ]);
  });

  it('reads the private and wallet schemas for helpers', () => {
    expect(CATALOG_SQL).toContain("n.nspname in ('private', 'wallet')");
  });
});

describe('pass 2: public and svc functions by argument list, so an overload is caught (F4)', () => {
  it('fails on a second argument list of a listed RPC', () => {
    const overloaded = {
      ...catalog,
      functions: [
        'public.get_public_config()',
        'public.get_public_config(p_lang text)',
        'svc.outbox_claim(p_limit integer)',
      ],
    };
    const svc: RpcMatrix = {
      ...rpc,
      rpcs: {
        ...rpc.rpcs,
        'svc.outbox_claim': { call: 'svc.outbox_claim(1)', allow: ['svc'], others: '42501' },
      },
    };
    expect(coverageFindings(overloaded, rls, svc)).toEqual([
      'function public.get_public_config has 2 argument lists in the database ((), (p_lang text)): the matrix row and its generated test cover one, so drop the overload or rename it',
    ]);
  });

  it('reads each function with its identity arguments, one entry per oid', () => {
    expect(CATALOG_SQL).toContain('pg_catalog.pg_get_function_identity_arguments(p.oid)');
    expect(CATALOG_SQL).not.toContain('json_agg(distinct');
  });
});

// B12: the Realtime topic prefixes (02 §7.2, 08 §6.8, 09 §4.3 "or a Realtime topic prefix").
describe('B12: Realtime topic prefixes both ways', () => {
  const topics: RlsMatrix = { ...rls, topics: { 'user:': { select: ['self'], insert: [] } } };
  const withTopics = { ...catalog, topics: { select: ['user:'], insert: [] } };

  it('passes when the policies and the matrix name the same prefixes', () => {
    expect(coverageFindings(withTopics, topics, rpc)).toEqual([]);
  });

  it('fails on a prefix of the SELECT policy the matrix does not list, and the reverse', () => {
    const more = { ...catalog, topics: { select: ['trip:', 'user:'], insert: [] } };
    expect(coverageFindings(more, topics, rpc)).toEqual([
      'topic prefix trip: is read through realtime.messages in the database but not in security/rls-matrix.yaml',
    ]);
    const none = { ...catalog, topics: { select: [], insert: [] } };
    expect(coverageFindings(none, topics, rpc)).toEqual([
      'topic prefix user: is read in security/rls-matrix.yaml but not through realtime.messages in the database',
    ]);
  });

  it('fails on a client-send prefix the matrix does not allow, and the reverse', () => {
    const sends = { ...catalog, topics: { select: ['user:'], insert: ['user:'] } };
    expect(coverageFindings(sends, topics, rpc)).toEqual([
      'topic prefix user: is sent to through realtime.messages in the database but not in security/rls-matrix.yaml',
    ]);
    const allowed: RlsMatrix = {
      ...rls,
      topics: { 'user:': { select: ['self'], insert: ['self'] } },
    };
    expect(coverageFindings(withTopics, allowed, rpc)).toEqual([
      'topic prefix user: is sent to in security/rls-matrix.yaml but not through realtime.messages in the database',
    ]);
  });

  it('reads the prefixes from the policies on realtime.messages, by command', () => {
    expect(CATALOG_SQL).toContain("p.schemaname = 'realtime' and p.tablename = 'messages'");
    expect(CATALOG_SQL).toContain("p.cmd in ('SELECT', 'ALL')");
    expect(CATALOG_SQL).toContain("p.cmd in ('INSERT', 'ALL')");
  });
});
