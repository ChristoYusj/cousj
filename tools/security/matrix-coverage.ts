// The coverage check (design 08 §7.5, 09 §4.3; B10): fails when a table, a column restriction, a public/svc
// function or a private/wallet helper exists in the database but not in security/rls-matrix.yaml /
// rpc-matrix.yaml, or the reverse, and when a public/svc function has more than one argument list (the matrix
// row and its generated test cover one; pass 2, F3 and F4). A column restriction is a column that
// `authenticated` may not select on a table where it may select some columns. Realtime topic prefixes join
// with the first topic (B12): each prefix a policy on realtime.messages names, read (SELECT) or sent to
// (INSERT), against the matrix's `topics`. Runs on the local database after `supabase db reset`.
// The launcher is security/matrix-coverage.ts, where the design names it.
import { qualified, type RlsMatrix, type RpcMatrix } from './matrix.ts';

export interface Catalog {
  tables: string[];
  restrictedColumns: string[];
  /** Each public/svc function with its identity arguments, one entry per oid: `public.f(p_x uuid)`. */
  functions: string[];
  /** Each private and wallet function, as a regprocedure. */
  privateFunctions: string[];
  /** B12: the topic prefixes the policies on realtime.messages name, by command, e.g. `user:`. */
  topics?: { select: string[]; insert: string[] };
}

const OURS = "('public', 'private', 'svc', 'wallet')";
const NOT_EXTENSION = (table: string, oid: string): string =>
  `not exists (select 1 from pg_catalog.pg_depend as d where d.classid = '${table}'::regclass and d.objid = ${oid} and d.deptype = 'e')`;

/** The prefixes ('user:', 'trip:' …) quoted in one expression of the policies on realtime.messages. */
function topicPrefixes(column: 'qual' | 'with_check', command: string): string {
  return `coalesce((
      select pg_catalog.json_agg(t.prefix order by t.prefix) from (
        select distinct m[1] as prefix
        from pg_catalog.pg_policies as p, pg_catalog.regexp_matches(p.${column}, '''([a-z_]+:)', 'g') as m
        where p.schemaname = 'realtime' and p.tablename = 'messages' and ${command}) as t), '[]')`;
}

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
    select pg_catalog.json_agg(n.nspname || '.' || p.proname || '(' || pg_catalog.pg_get_function_identity_arguments(p.oid) || ')' order by 1)
    from pg_catalog.pg_proc as p join pg_catalog.pg_namespace as n on n.oid = p.pronamespace
    where n.nspname in ('public', 'svc') and ${NOT_EXTENSION('pg_catalog.pg_proc', 'p.oid')}), '[]'),
  'privateFunctions', coalesce((
    select pg_catalog.json_agg(p.oid::pg_catalog.regprocedure::text order by 1)
    from pg_catalog.pg_proc as p join pg_catalog.pg_namespace as n on n.oid = p.pronamespace
    where n.nspname in ('private', 'wallet') and ${NOT_EXTENSION('pg_catalog.pg_proc', 'p.oid')}), '[]'),
  'topics', pg_catalog.json_build_object(
    'select', ${topicPrefixes('qual', "p.cmd in ('SELECT', 'ALL')")},
    'insert', ${topicPrefixes('with_check', "p.cmd in ('INSERT', 'ALL')")}))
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
  // Pass 2, F4: one entry per oid, so a second argument list of a listed name is seen.
  const argumentLists = new Map<string, string[]>();
  for (const entry of catalog.functions) {
    const open = entry.indexOf('(');
    const name = open < 0 ? entry : entry.slice(0, open);
    argumentLists.set(name, [
      ...(argumentLists.get(name) ?? []),
      open < 0 ? '()' : entry.slice(open),
    ]);
  }
  const functions = new Set(argumentLists.keys());
  const named = new Set(Object.keys(rpc.rpcs).map(qualified));
  for (const [fn, lists] of argumentLists) {
    if (!named.has(fn)) findings.push(`function ${fn} is in the database but not in ${rpcFile}`);
    else if (lists.length > 1)
      findings.push(
        `function ${fn} has ${String(lists.length)} argument lists in the database (${lists.join(', ')}): the matrix row and its generated test cover one, so drop the overload or rename it`,
      );
  }
  for (const fn of named) {
    if (!functions.has(fn))
      findings.push(`function ${fn} is in ${rpcFile} but not in the database`);
  }
  const helpers = new Set(catalog.privateFunctions.map(signature));
  const lists = rpc.private ?? {};
  const listedHelpers = [
    ...(lists.owner_only ?? []),
    ...(lists.authenticated ?? []),
    ...(lists.supabase_auth_admin ?? []),
  ];
  for (const fn of listedHelpers) {
    if (!helpers.has(signature(fn)))
      findings.push(`function ${fn} is in ${rpcFile} but not in the database`);
  }
  // Pass 2, F3: the other way too, so every private and wallet function has its EXECUTE rights asserted.
  const inMatrix = new Set(listedHelpers.map(signature));
  for (const fn of catalog.privateFunctions) {
    if (!inMatrix.has(signature(fn)))
      findings.push(`function ${fn} is in the database but not in ${rpcFile}`);
  }
  findings.push(...topicFindings(catalog.topics ?? { select: [], insert: [] }, rls, rlsFile));
  return findings;
}

/** B12: every prefix the policies read or send to is in the matrix with that right, and the reverse. */
function topicFindings(
  db: { select: string[]; insert: string[] },
  rls: RlsMatrix,
  rlsFile: string,
): string[] {
  const findings: string[] = [];
  const rows = Object.entries(rls.topics ?? {});
  const sides = [
    ['select', 'read', db.select],
    ['insert', 'sent to', db.insert],
  ] as const;
  for (const [command, verb, prefixes] of sides) {
    const listed = new Set(rows.filter(([, row]) => row[command].length > 0).map(([p]) => p));
    const found = new Set(prefixes);
    for (const prefix of prefixes) {
      if (!listed.has(prefix))
        findings.push(
          `topic prefix ${prefix} is ${verb} through realtime.messages in the database but not in ${rlsFile}`,
        );
    }
    for (const prefix of listed) {
      if (!found.has(prefix))
        findings.push(
          `topic prefix ${prefix} is ${verb} in ${rlsFile} but not through realtime.messages in the database`,
        );
    }
  }
  return findings;
}
