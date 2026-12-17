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
/** The error codes an RPC row may expect: design 03 §1.3's table (pass 2, F7). */
export const ERROR_CODES_DOC = 'docs/design/03-domain-logic.md';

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
  /**
   * The personas a selector allows that legitimately own none of its fixture rows (pass 2, F2): the
   * generator proves they own none, and that every other allowed persona owns at least one.
   */
  empty?: Record<string, string[]>;
  columns?: Record<string, { select: string[] }>;
}

export interface RlsMatrix {
  version: 1;
  defaults: { deny_writes: boolean; anon?: 'denied'; svc?: 'denied' };
  tables: Record<string, TableRow>;
  /**
   * B12: the Realtime topic prefixes (02 §7.2, 08 §6.8), e.g. `user:`: who receives (`select`) and who may
   * send from a client (`insert`; empty when only the database sends).
   */
  topics?: Record<string, { select: string[]; insert: string[] }>;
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
/** A pseudo persona: a staff persona (MOD, ADM) whose session has not passed MFA yet (aal1; 06 §4.5, B19). */
export const AAL1 = '_aal1';
/** The personas that hold a staff role, the only ones `_aal1` may follow (06 §4.5). */
const STAFF_CODES: readonly string[] = ['MOD', 'ADM'];
const PLACEHOLDER = /:((?:U-[A-Z]+)|MOD|ADM)\b/g;
const SQLSTATE = /^[0-9A-Z]{5}$/;
const RPC_NAME = /^(?:[a-z_][a-z0-9_]*\.)?[a-z_][a-z0-9_]*$/;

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

/** The `code` values of the table under design 03's "### 1.3 Error model", in order (pass 2, F7). */
export function parseErrorCodes(text: string): string[] {
  const codes: string[] = [];
  let inSection = false;
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith('### ')) inSection = line.startsWith('### 1.3 ');
    else if (inSection && line.startsWith('| `')) {
      const cell = line.split('|')[1] ?? '';
      for (const match of cell.matchAll(/`([a-z][a-z0-9_]*)`/g)) codes.push(String(match[1]));
    }
  }
  return codes;
}

export const loadErrorCodes = (): string[] => parseErrorCodes(read(ERROR_CODES_DOC));

/** An RPC key's function, schema-qualified: a bare name is in public (08 §7.4). */
export const qualified = (name: string): string => (name.includes('.') ? name : `public.${name}`);

export const loadRls = (): RlsMatrix => parse(read(RLS_MATRIX)) as RlsMatrix;
export const loadRpc = (): RpcMatrix => parse(read(RPC_MATRIX)) as RpcMatrix;

/** `members` stands for every coded persona, staff included (DM-9). */
export function expand(list: string[], codes: string[]): string[] {
  return [...new Set(list.flatMap((name) => (name === 'members' ? codes : [name])))];
}

export function placeholders(call: string): string[] {
  return [...call.matchAll(PLACEHOLDER)].map((match) => String(match[1]));
}

/**
 * Whether `call` is one call of the RPC `name`: `<name>(` or `<schema>.<name>(`, then arguments up to the
 * parenthesis that closes it, and nothing after (pass 2 cross-check). Quoted text is skipped.
 */
export function isCallOf(call: string, name: string): boolean {
  const text = call.trim();
  const prefix = [qualified(name), name].find((head) => text.startsWith(`${head}(`));
  if (prefix === undefined) return false;
  let depth = 0;
  let quote: string | null = null;
  for (let at = prefix.length; at < text.length; at += 1) {
    const char = String(text[at]);
    if (quote !== null) {
      if (char === quote) quote = null;
    } else if (char === "'" || char === '"') quote = char;
    else if (char === '(') depth += 1;
    else if (char === ')') {
      depth -= 1;
      if (depth === 0) return at === text.length - 1;
    }
  }
  return false;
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
    for (const [selector, predicate] of Object.entries(row.rows ?? {})) {
      // Pass 2, F8: the pgTAP helpers run the predicate as SQL text, so it is one expression, never two.
      if (predicate.includes(';')) {
        findings.push(
          `rls-matrix.yaml ${table} rows.${selector}: a predicate is one boolean expression, with no ";"`,
        );
      }
    }
    for (const [selector, list] of Object.entries(row.empty ?? {})) {
      const where = `rls-matrix.yaml ${table} empty.${selector}`;
      const allowed = row.select?.[selector];
      if (!Array.isArray(allowed)) {
        findings.push(`${where}: no such selector`);
        continue;
      }
      const may = expand(allowed, codes);
      for (const name of list) {
        if (!may.includes(name))
          findings.push(`${where}: ${name} is not allowed under select.${selector}`);
      }
      // Pass 2 cross-check: selector_has_rows counts every persona's predicate, so with every allowed
      // persona under empty a denied persona's row would leave the allowed side vacuous.
      if (may.length > 0 && may.every((name) => list.includes(name))) {
        findings.push(
          `${where}: every persona select.${selector} allows is under empty, so its allowed reads are all "0 of 0"; at least one must own a fixture row`,
        );
      }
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

export function validateRpc(
  doc: RpcMatrix,
  codes: string[],
  errorCodes: string[] = loadErrorCodes(),
): string[] {
  const findings: string[] = [];
  // Pass 2, F7: a code goes into a regex and an SQL literal, so it is a design 03 §1.3 code or an SQLSTATE.
  const code = (where: string, value: string): void => {
    if (!SQLSTATE.test(value) && !errorCodes.includes(value))
      findings.push(`${where}: ${value} is neither a design 03 §1.3 code nor an SQLSTATE`);
  };
  const known = (name: string): boolean =>
    name === 'anon' ||
    name === 'svc' ||
    name === 'members' ||
    codes.includes(name) ||
    (name.endsWith(STALE_SSO) && codes.includes(name.slice(0, -STALE_SSO.length))) ||
    (name.endsWith(AAL1) &&
      STAFF_CODES.includes(name.slice(0, -AAL1.length)) &&
      codes.includes(name.slice(0, -AAL1.length)));
  for (const [name, row] of Object.entries(doc.rpcs)) {
    const where = `rpc-matrix.yaml ${name}`;
    if (!RPC_NAME.test(name))
      findings.push(`${where}: the name must be <function> or <schema>.<function>`);
    if (typeof row.call !== 'string') {
      findings.push(`${where}: no call`);
    } else {
      for (const code of placeholders(row.call)) {
        if (!codes.includes(code)) findings.push(`${where} call: unknown persona ${code}`);
      }
      // Pass 2 cross-check: the call is one call of the row's own function, so the generated line tests the
      // RPC it names; the generator puts it inside a fixed $$ quote, so it holds no $$ and no ";".
      if (RPC_NAME.test(name) && !isCallOf(row.call, name)) {
        findings.push(
          `${where} call: must be one call of ${qualified(name)}(…), with nothing before or after it`,
        );
      }
      if (row.call.includes(';') || row.call.includes('$$')) {
        findings.push(
          `${where} call: must hold no ";" and no "$$" (it is one call inside a dollar quote)`,
        );
      }
    }
    if (typeof row.others !== 'string' || row.others === '') {
      findings.push(`${where}: no others code (the code every persona the row does not list gets)`);
    } else {
      code(`${where} others`, row.others);
    }
    for (const persona of row.allow) {
      if (!known(persona)) findings.push(`${where} allow: unknown persona ${persona}`);
    }
    const allowed = expand(row.allow, codes);
    for (const [persona, value] of Object.entries(row.deny ?? {})) {
      if (!known(persona)) findings.push(`${where} deny: unknown persona ${persona}`);
      else if (allowed.includes(persona))
        findings.push(`${where}: ${persona} is both allowed and denied`);
      code(`${where} deny.${persona}`, value);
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
