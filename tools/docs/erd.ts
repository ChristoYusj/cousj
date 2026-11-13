// The ERD (design 09 §9.3; B11c): a Mermaid erDiagram of every table in the schemas we own, read from the
// local database's information_schema after `supabase db reset`, written to docs/generated/erd.md. The
// foreign keys come from pg_catalog.pg_constraint: information_schema.constraint_column_usage shows only the
// tables the current role owns, so it hides every foreign key into auth.users. With --check it writes nothing
// and fails on any difference (the db job and pnpm verify).
// Usage: node tools/docs/erd.ts [--check]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { repoRoot } from '../checks/lib/repo.ts';
import { psqlJson } from '../security/db.ts';

export const ERD_PATH = 'docs/generated/erd.md';

export interface ErdColumn {
  name: string;
  /** The column's type as Mermaid can print it: the udt name, `[]` for an array. */
  type: string;
  nullable: boolean;
  pk: boolean;
  fk: boolean;
  uk: boolean;
}

export interface ErdTable {
  /** `schema.table`. */
  name: string;
  columns: ErdColumn[];
}

export interface ErdRelation {
  name: string;
  /** The referencing table, `schema.table`. */
  from: string;
  /** The referenced table, `schema.table`. */
  to: string;
  /** A referencing column may be null. */
  optional: boolean;
  /** The referencing columns are unique, so at most one row refers to each referenced row. */
  one: boolean;
}

export interface ErdCatalog {
  tables: ErdTable[];
  relations: ErdRelation[];
}

const SCHEMAS = ['public', 'private', 'svc', 'wallet'];
const OURS = `(${SCHEMAS.map((schema) => `'${schema}'`).join(', ')})`;
const NOT_EXTENSION = `not exists (select 1 from pg_catalog.pg_depend as d
      where d.classid = 'pg_catalog.pg_class'::regclass and d.objid = k.oid and d.deptype = 'e')`;
/** The columns of a constraint of `contype` on table `k`, as an attnum array. */
const KEYED = (contype: string, column: string): string =>
  `exists (select 1 from pg_catalog.pg_constraint as x
          where x.conrelid = k.oid and x.contype = '${contype}' and ${column} = any (x.conkey))`;

export const ERD_SQL = `
select pg_catalog.json_build_object(
  'tables', coalesce((
    select pg_catalog.json_agg(pg_catalog.json_build_object('name', t.name, 'columns', t.columns) order by t.name)
    from (
      select col.table_schema || '.' || col.table_name as name,
        pg_catalog.json_agg(pg_catalog.json_build_object(
            'name', col.column_name,
            'type', case when col.data_type = 'ARRAY' then pg_catalog.substr(col.udt_name, 2) || '[]' else col.udt_name end,
            'nullable', col.is_nullable = 'YES',
            'pk', ${KEYED('p', 'a.attnum')},
            'fk', ${KEYED('f', 'a.attnum')},
            'uk', ${KEYED('u', 'a.attnum')})
          order by col.ordinal_position) as columns
      from information_schema.columns as col
      join pg_catalog.pg_namespace as n on n.nspname = col.table_schema
      join pg_catalog.pg_class as k on k.relnamespace = n.oid and k.relname = col.table_name
      join pg_catalog.pg_attribute as a on a.attrelid = k.oid and a.attname = col.column_name
      where col.table_schema in ${OURS} and k.relkind in ('r', 'p') and ${NOT_EXTENSION}
      group by col.table_schema, col.table_name) as t), '[]'),
  'relations', coalesce((
    select pg_catalog.json_agg(pg_catalog.json_build_object(
        'name', con.conname,
        'from', n.nspname || '.' || k.relname,
        'to', rn.nspname || '.' || r.relname,
        'optional', exists (select 1 from pg_catalog.pg_attribute as a
          where a.attrelid = k.oid and a.attnum = any (con.conkey) and not a.attnotnull),
        'one', exists (select 1 from pg_catalog.pg_constraint as x
          where x.conrelid = k.oid and x.contype in ('p', 'u')
            and x.conkey @> con.conkey and con.conkey @> x.conkey))
      order by n.nspname || '.' || k.relname, con.conname)
    from pg_catalog.pg_constraint as con
    join pg_catalog.pg_class as k on k.oid = con.conrelid
    join pg_catalog.pg_namespace as n on n.oid = k.relnamespace
    join pg_catalog.pg_class as r on r.oid = con.confrelid
    join pg_catalog.pg_namespace as rn on rn.oid = r.relnamespace
    where con.contype = 'f' and n.nspname in ${OURS} and ${NOT_EXTENSION}), '[]'))
`;

/** `schema.table` as a Mermaid entity name, which needs no quotes. */
export const entityName = (qualified: string): string => qualified.replace('.', '_');

const byText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

function attribute(column: ErdColumn): string {
  const keys = [column.pk && 'PK', column.fk && 'FK', column.uk && 'UK'].filter(Boolean).join(', ');
  return ['   ', column.type, column.name, keys, column.nullable ? '"nullable"' : '']
    .filter((part) => part !== '')
    .join(' ');
}

export function renderErd(catalog: ErdCatalog): string {
  const tables = [...catalog.tables].sort((a, b) => byText(a.name, b.name));
  const relations = [...catalog.relations].sort(
    (a, b) => byText(a.from, b.from) || byText(a.name, b.name),
  );
  const outside = [...new Set(relations.map((relation) => relation.to))]
    .filter((name) => !SCHEMAS.includes(name.split('.')[0] ?? ''))
    .sort(byText);
  const summary = [
    `${String(tables.length)} tables in the schemas \`public\`, \`private\`, \`svc\` and \`wallet\`, ${String(relations.length)} foreign keys.`,
    outside.length === 0
      ? ''
      : ` A table outside them (${outside.map((name) => `\`${name}\``).join(', ')}) appears only as the end of a foreign key.`,
  ].join('');
  const lines = [
    '<!-- GENERATED by tools/docs/erd.ts: do not edit -->',
    '',
    '# Entity-relationship diagram',
    '',
    "> Source: the local database's `information_schema` (the foreign keys from `pg_catalog.pg_constraint`, which also sees the ones into `auth`), after `pnpm db:reset`. Regenerate it with `node tools/docs/erd.ts`; the `db` job and `pnpm verify` run it with `--check` and fail on any difference (design 09 §9.3, §9.4).",
    '',
    summary,
    '',
    '```mermaid',
    'erDiagram',
  ];
  for (const table of tables) {
    lines.push(`  ${entityName(table.name)} {`, ...table.columns.map(attribute), '  }');
  }
  for (const relation of relations) {
    const parent = relation.optional ? '|o' : '||';
    const child = relation.one ? 'o|' : 'o{';
    lines.push(
      `  ${entityName(relation.to)} ${parent}--${child} ${entityName(relation.from)} : "${relation.name}"`,
    );
  }
  lines.push('```', '');
  return lines.join('\n');
}

/** Null when the committed file matches the generated one (line endings aside), else the finding. */
export function erdDrift(current: string | null, generated: string): string | null {
  if (current === null) return `${ERD_PATH} is missing: run node tools/docs/erd.ts and commit it`;
  return current.replace(/\r\n/g, '\n') === generated
    ? null
    : `${ERD_PATH} is out of date with the database: run node tools/docs/erd.ts and commit it`;
}

/* v8 ignore next -- @preserve */
if (import.meta.main) {
  const generated = renderErd(psqlJson(ERD_SQL) as ErdCatalog);
  const path = join(repoRoot, ERD_PATH);
  if (process.argv.includes('--check')) {
    const finding = erdDrift(existsSync(path) ? readFileSync(path, 'utf8') : null, generated);
    if (finding !== null) {
      console.error(`erd: refused. ${finding}`);
      process.exit(1);
    }
    console.log(`erd: OK (${ERD_PATH} matches the database)`);
  } else {
    writeFileSync(path, generated);
    console.log(`erd: wrote ${ERD_PATH}`);
  }
}
