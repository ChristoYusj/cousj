// The coverage check (design 08 §7.5, 09 §4.3; B10): fails when a table, a column restriction or a public/svc
// function exists in the database but not in security/rls-matrix.yaml / rpc-matrix.yaml, or the reverse, and
// when a private helper rpc-matrix.yaml names does not exist. A column restriction is a column that
// `authenticated` may not select on a table where it may select some columns. Realtime topic prefixes join
// with the first topic (B12). Runs on the local database after `supabase db reset`.
// The launcher is security/matrix-coverage.ts, where the design names it.
import type { RlsMatrix, RpcMatrix } from './matrix.ts';

export interface Catalog {
  tables: string[];
  restrictedColumns: string[];
  functions: string[];
  privateFunctions: string[];
}

const OURS = "('public', 'private', 'svc', 'wallet')";
const NOT_EXTENSION = (table: string, oid: string): string =>
  `not exists (select 1 from pg_catalog.pg_depend as d where d.classid = '${table}'::regclass and d.objid = ${oid} and d.deptype = 'e')`;

export const CATALOG_SQL = `
select pg_catalog.json_build_object(
  'tables', coalesce((
    select pg_catalog.json_agg(n.nspname || '.' || c.relname order by 1)
    from pg_catalog.pg_class as c join pg_catalog.pg_namespace as n on n.oid = c.relnamespace
    where n.nspname in ${OURS} and c.relkind in ('r', 'p') and ${NOT_EXTENSION('pg_catalog.pg_class', 'c.oid')}), '[]'),
  'restrictedColumns', coalesce((
    select pg_catalog.json_agg(n.nspname || '.' || c.relname || '.' || a.attname order by 1)
    from pg_catalog.pg_class as c
    join pg_catalog.pg_namespace as n on n.oid = c.relnamespace
    join pg_catalog.pg_attribute as a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
    where n.nspname in ${OURS} and c.relkind in ('r', 'p')
      and not pg_catalog.has_table_privilege('authenticated', c.oid, 'select')
      and pg_catalog.has_any_column_privilege('authenticated', c.oid, 'select')
      and not pg_catalog.has_column_privilege('authenticated', c.oid, a.attnum, 'select')), '[]'),
  'functions', coalesce((
    select pg_catalog.json_agg(distinct n.nspname || '.' || p.proname)
    from pg_catalog.pg_proc as p join pg_catalog.pg_namespace as n on n.oid = p.pronamespace
    where n.nspname in ('public', 'svc') and ${NOT_EXTENSION('pg_catalog.pg_proc', 'p.oid')}), '[]'),
  'privateFunctions', coalesce((
    select pg_catalog.json_agg(p.oid::pg_catalog.regprocedure::text order by 1)
    from pg_catalog.pg_proc as p join pg_catalog.pg_namespace as n on n.oid = p.pronamespace
    where n.nspname = 'private' and ${NOT_EXTENSION('pg_catalog.pg_proc', 'p.oid')}), '[]'))
`;

/** A signature without spaces and without the `public.` of an argument type. */
const signature = (text: string): string =>
  text.replace(/\s+/g, '').replace(/([(,])public\./g, '$1');

export function coverageFindings(catalog: Catalog, rls: RlsMatrix, rpc: RpcMatrix): string[] {
  const findings: string[] = [];
  const rlsFile = 'security/rls-matrix.yaml';
  const rpcFile = 'security/rpc-matrix.yaml';
  const tables = new Set(catalog.tables);
  for (const table of catalog.tables) {
    if (rls.tables[table] === undefined)
      findings.push(`table ${table} is in the database but not in ${rlsFile}`);
  }
  for (const [table, row] of Object.entries(rls.tables)) {
    if (!tables.has(table) && row.fixture_only !== true) {
      findings.push(`table ${table} is in ${rlsFile} but not in the database`);
    }
  }
  const restricted = new Set(catalog.restrictedColumns);
  const listed = new Set(
    Object.entries(rls.tables).flatMap(([table, row]) =>
      Object.keys(row.columns ?? {}).map((column) => `${table}.${column}`),
    ),
  );
  for (const column of catalog.restrictedColumns) {
    if (!listed.has(column))
      findings.push(`column ${column} is restricted in the database but not in ${rlsFile}`);
  }
  for (const column of listed) {
    if (!restricted.has(column))
      findings.push(`column ${column} is restricted in ${rlsFile} but not in the database`);
  }
  const functions = new Set(catalog.functions);
  const named = new Set(
    Object.keys(rpc.rpcs).map((name) => (name.includes('.') ? name : `public.${name}`)),
  );
  for (const fn of catalog.functions) {
    if (!named.has(fn)) findings.push(`function ${fn} is in the database but not in ${rpcFile}`);
  }
  for (const fn of named) {
    if (!functions.has(fn))
      findings.push(`function ${fn} is in ${rpcFile} but not in the database`);
  }
  const helpers = new Set(catalog.privateFunctions.map(signature));
  const lists = rpc.private ?? {};
  for (const fn of [
    ...(lists.owner_only ?? []),
    ...(lists.authenticated ?? []),
    ...(lists.supabase_auth_admin ?? []),
  ]) {
    if (!helpers.has(signature(fn)))
      findings.push(`function ${fn} is in ${rpcFile} but not in the database`);
  }
  return findings;
}
