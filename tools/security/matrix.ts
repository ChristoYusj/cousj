// The persona matrix (design 08 §7.1–§7.2, 02 §12, 09 §4.3; B10): the two matrix files, the personas and
// their validation, shared by the generator (rls-gen.ts) and the coverage check (matrix-coverage.ts).
// Personas come from packages/test-fixtures/personas.json; supabase/tests/fixtures/personas.sql mirrors
// them (personas.test.ts is the drift test). In the fixtures a persona's account id is its Keycloak `sub`.
import { parse } from 'yaml';
import { read } from '../checks/lib/repo.ts';

export const RLS_MATRIX = 'security/rls-matrix.yaml';
export const RPC_MATRIX = 'security/rpc-matrix.yaml';
export const PERSONAS_JSON = 'packages/test-fixtures/personas.json';
export const PERSONAS_SQL = 'supabase/tests/fixtures/personas.sql';

/** A coded persona of 08 §7.1 / 02 §12.1, as the matrices name it. */
export interface MatrixPersona {
  code: string;
  username: string;
  first: string;
  last: string;
  group: string;
  email: string;
  uid: string;
  oid: string;
  tid: string;
}

export interface TableRow {
  rls?: 'required';
  policies?: 'none';
  grants?: 'none';
  /** The harness's own table (private.canary): created by the fixtures, not by a migration. */
  fixture_only?: boolean;
  /** Each selector's rows, as a predicate; `:uid` is the acting persona's account id. */
  rows?: Record<string, string>;
  select?: Record<string, string[]>;
  columns?: Record<string, { select: string[] }>;
}

export interface RlsMatrix {
  version: 1;
  defaults: { deny_writes: boolean; anon?: 'denied'; svc?: 'denied' };
  tables: Record<string, TableRow>;
}

export interface RpcRow {
  /** The call, with `:<persona>` for a persona's account id. */
  call: string;
  allow: string[];
  deny?: Record<string, string>;
  /** The code every persona the row neither allows nor denies gets (required; the B10 decision 5). */
  others: string;
  rules?: Record<string, string>;
  audit?: string;
}

export interface RpcMatrix {
  version: 1;
  rpcs: Record<string, RpcRow>;
  private?: { owner_only?: string[]; authenticated?: string[]; supabase_auth_admin?: string[] };
}

/** A pseudo persona: a persona in another state, here a persona whose session's SSO is stale (08 §5.9). */
export const STALE_SSO = '_stale_sso';
const PLACEHOLDER = /:((?:U-[A-Z]+)|MOD|ADM)\b/g;

interface JsonPersona {
  code?: string;
  username: string;
  first: string;
  last: string;
  group: string;
  email: string;
  sub: string;
  oid: string;
  tid: string;
}

export function loadMatrixPersonas(): MatrixPersona[] {
  const file = JSON.parse(read(PERSONAS_JSON)) as { personas: JsonPersona[] };
  return file.personas.flatMap((p) =>
    p.code === undefined
      ? []
      : [
          {
            code: p.code,
            username: p.username,
            first: p.first,
            last: p.last,
            group: p.group,
            email: p.email,
            uid: p.sub,
            oid: p.oid,
            tid: p.tid,
          },
        ],
  );
}

/** Every persona a check runs as: anon, the coded personas, then svc (service_role). */
export function personaOrder(personas: MatrixPersona[]): string[] {
  return ['anon', ...personas.map((persona) => persona.code), 'svc'];
}

export const loadRls = (): RlsMatrix => parse(read(RLS_MATRIX)) as RlsMatrix;
export const loadRpc = (): RpcMatrix => parse(read(RPC_MATRIX)) as RpcMatrix;

/** `members` stands for every coded persona, staff included (DM-9). */
export function expand(list: string[], codes: string[]): string[] {
  return [...new Set(list.flatMap((name) => (name === 'members' ? codes : [name])))];
}

export function placeholders(call: string): string[] {
  return [...call.matchAll(PLACEHOLDER)].map((match) => String(match[1]));
}

export function validateRls(doc: RlsMatrix, codes: string[]): string[] {
  const findings: string[] = [];
  for (const [table, row] of Object.entries(doc.tables)) {
    for (const [selector, list] of Object.entries(row.select ?? {})) {
      const where = `rls-matrix.yaml ${table} select.${selector}`;
      if (!Array.isArray(list)) {
        findings.push(`${where}: must be a list of personas`);
        continue;
      }
      for (const name of list) {
        if (name === 'anon' || name === 'svc') {
          findings.push(`${where}: anon and svc follow defaults, never a select list`);
        } else if (name !== 'members' && !codes.includes(name)) {
          findings.push(`${where}: unknown persona ${name}`);
        }
      }
      if (row.rows?.[selector] === undefined) findings.push(`${where}: no predicate under rows`);
    }
    for (const [column, rule] of Object.entries(row.columns ?? {})) {
      for (const name of rule.select) {
        if (name !== 'members' && !codes.includes(name)) {
          findings.push(`rls-matrix.yaml ${table} columns.${column}: unknown persona ${name}`);
        }
      }
    }
  }
  return findings;
}

export function validateRpc(doc: RpcMatrix, codes: string[]): string[] {
  const findings: string[] = [];
  const known = (name: string): boolean =>
    name === 'anon' ||
    name === 'svc' ||
    name === 'members' ||
    codes.includes(name) ||
    (name.endsWith(STALE_SSO) && codes.includes(name.slice(0, -STALE_SSO.length)));
  for (const [name, row] of Object.entries(doc.rpcs)) {
    const where = `rpc-matrix.yaml ${name}`;
    if (typeof row.call !== 'string') {
      findings.push(`${where}: no call`);
    } else {
      for (const code of placeholders(row.call)) {
        if (!codes.includes(code)) findings.push(`${where} call: unknown persona ${code}`);
      }
    }
    if (typeof row.others !== 'string' || row.others === '') {
      findings.push(`${where}: no others code (the code every persona the row does not list gets)`);
    }
    for (const persona of row.allow) {
      if (!known(persona)) findings.push(`${where} allow: unknown persona ${persona}`);
    }
    const allowed = expand(row.allow, codes);
    for (const persona of Object.keys(row.deny ?? {})) {
      if (!known(persona)) findings.push(`${where} deny: unknown persona ${persona}`);
      else if (allowed.includes(persona))
        findings.push(`${where}: ${persona} is both allowed and denied`);
    }
  }
  return findings;
}

/** A persona row of personas.sql's `insert into tests.personas` block, as the drift test reads it. */
export interface SqlPersona {
  code: string;
  username: string | null;
  first: string | null;
  last: string | null;
  badge: string | null;
  email: string | null;
  userId: string | null;
  oid: string | null;
  tid: string | null;
  state: string | null;
  sessionId: string | null;
  staleSessionId: string | null;
}

/** Reads the persona lines: `('U-DRV', 'karim.haddad', …),`, one persona per line (12 values). */
export function parsePersonasSql(text: string): SqlPersona[] {
  const out: SqlPersona[] = [];
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*\(('(?:U-[A-Z]+|MOD|ADM|anon|svc)'.*)\),?\s*;?\s*$/.exec(line);
    if (!match) continue;
    const values = String(match[1])
      .split(/,\s*/)
      .map((value) => (value === 'null' ? null : value.replace(/^'|'$/g, '').replace(/''/g, "'")));
    if (values.length !== 12)
      throw new Error(`personas.sql: 12 values expected in: ${line.trim()}`);
    const at = (index: number): string | null => values[index] as string | null;
    out.push({
      code: String(at(0)),
      username: at(1),
      first: at(2),
      last: at(3),
      badge: at(4),
      email: at(5),
      userId: at(6),
      oid: at(7),
      tid: at(8),
      state: at(9),
      sessionId: at(10),
      staleSessionId: at(11),
    });
  }
  return out;
}
