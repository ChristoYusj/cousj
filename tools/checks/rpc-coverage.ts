// The RPC coverage check (design 09 §4.3, §6 Database row; B10): every public and svc function the migrations
// leave has a pgTAP file under supabase/tests that declares `-- covers: <schema>.<function>`. The generated
// RPC files (security/rls-gen.ts) declare theirs. A scan with no database: comments other than the
// `-- covers:` lines and routine bodies are set aside, so a name in a comment or in a body is no function.
// A covers line names a function, so each public and svc function has one argument list across the
// migrations: a second one (an overload) is refused, since the covering file tests one (pass 2, F4).
// Usage: node tools/checks/rpc-coverage.ts
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { read, repoRoot, walk } from './lib/repo.ts';

export interface SqlFile {
  path: string;
  text: string;
}

const PART = String.raw`(?:"([^"]+)"|(\w+))`;
const ROUTINE = new RegExp(
  String.raw`\b(create(?:\s+or\s+replace)?|drop)\s+function\s+(?:if\s+exists\s+)?${PART}\s*\.\s*${PART}`,
  'gi',
);

/** The SQL without comments and dollar-quoted bodies. */
function code(sql: string): string {
  return sql
    .replace(/--[^\n]*/g, '')
    .replace(/\/\*[^]*?\*\//g, '')
    .replace(/\$(\w*)\$[^]*?\$\1\$/g, '$$')
    .replace(/'(?:[^']|'')*'/g, "''");
}

export function definedFunctions(migrations: SqlFile[]): string[] {
  const defined = new Set<string>();
  for (const { text } of migrations) {
    for (const match of code(text).matchAll(ROUTINE)) {
      const schema = String(match[2] ?? match[3]).toLowerCase();
      const name = String(match[4] ?? match[5]).toLowerCase();
      if (schema !== 'public' && schema !== 'svc') continue;
      const verb = String(match[1]).toLowerCase();
      if (verb === 'drop') defined.delete(`${schema}.${name}`);
      else defined.add(`${schema}.${name}`);
    }
  }
  return [...defined].sort();
}

/** Words a type name can start with when it has more than one word (`double precision`, …). */
const TYPE_START = new Set([
  'double',
  'character',
  'timestamp',
  'time',
  'bit',
  'interval',
  'national',
]);

/** The argument types of a routine's argument list: no names, modes or defaults, no `public.`. */
function argumentTypes(list: string): string {
  const args: string[] = [];
  let depth = 0;
  let current = '';
  for (const char of list) {
    if (char === '(') depth += 1;
    if (char === ')') depth -= 1;
    if (char === ',' && depth === 0) {
      args.push(current);
      current = '';
    } else current += char;
  }
  args.push(current);
  return args
    .map((arg) => {
      const text = arg
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/\s*(?:\bdefault\b|=).*$/, '')
        .replace(/^(?:inout|in|variadic)\s+/, '')
        .replace(/"/g, '');
      const words = text.split(' ');
      if (words.length > 1 && !TYPE_START.has(String(words[0]))) words.shift();
      return words.join(' ').replace(/^public\./, '');
    })
    .filter((type) => type !== '')
    .join(',');
}

/** The text between the parenthesis at `open` and the one that closes it. */
function parenthesised(text: string, open: number): string {
  let depth = 0;
  for (let at = open; at < text.length; at += 1) {
    if (text[at] === '(') depth += 1;
    if (text[at] === ')') {
      depth -= 1;
      if (depth === 0) return text.slice(open + 1, at);
    }
  }
  return text.slice(open + 1);
}

/** Each public and svc function the migrations leave, with the argument lists it is left with. */
export function definedSignatures(migrations: SqlFile[]): Map<string, Set<string>> {
  const defined = new Map<string, Set<string>>();
  for (const { text } of migrations) {
    const sql = code(text);
    for (const match of sql.matchAll(ROUTINE)) {
      const schema = String(match[2] ?? match[3]).toLowerCase();
      const name = `${schema}.${String(match[4] ?? match[5]).toLowerCase()}`;
      if (schema !== 'public' && schema !== 'svc') continue;
      const after = match.index + match[0].length;
      const open = /^\s*\(/.exec(sql.slice(after));
      const types =
        open === null ? null : argumentTypes(parenthesised(sql, after + open[0].length - 1));
      const lists = defined.get(name) ?? new Set<string>();
      if (String(match[1]).toLowerCase() === 'drop') {
        if (types === null) lists.clear();
        else lists.delete(types);
      } else if (types !== null) lists.add(types);
      if (lists.size === 0) defined.delete(name);
      else defined.set(name, lists);
    }
  }
  return defined;
}

export function overloadFindings(migrations: SqlFile[]): string[] {
  return [...definedSignatures(migrations)]
    .filter(([, lists]) => lists.size > 1)
    .map(
      ([name, lists]) =>
        `${name} is defined with ${String(lists.size)} argument lists across the migrations (${[
          ...lists,
        ]
          .sort()
          .map((types) => `(${types})`)
          .join(', ')}): the generated test covers one, so drop the overload or rename it`,
    );
}

export function coveredFunctions(tests: SqlFile[]): string[] {
  const covered = new Set<string>();
  for (const { text } of tests) {
    for (const match of text.matchAll(/^--\s*covers:\s*([\w.]+)\s*$/gm))
      covered.add(String(match[1]));
  }
  return [...covered].sort();
}

export function rpcCoverageFindings(defined: string[], covered: string[]): string[] {
  return defined
    .filter((fn) => !covered.includes(fn))
    .map((fn) => `${fn} has no pgTAP file declaring "-- covers: ${fn}"`);
}

export function migrationFiles(): SqlFile[] {
  return readdirSync(join(repoRoot, 'supabase/migrations'))
    .filter((name) => name.endsWith('.sql'))
    .sort()
    .map((name) => ({ path: name, text: read(`supabase/migrations/${name}`) }));
}

export function repoFindings(): string[] {
  const migrations = migrationFiles();
  const tests = walk('supabase/tests')
    .filter((path) => path.endsWith('.sql'))
    .map((path) => ({ path, text: read(path) }));
  return [
    ...rpcCoverageFindings(definedFunctions(migrations), coveredFunctions(tests)),
    ...overloadFindings(migrations),
  ];
}

/* v8 ignore next -- @preserve */
if (import.meta.main) {
  const findings = repoFindings();
  if (findings.length > 0) {
    console.error(
      'rpc-coverage: refused (design 09 §4.3: every public and svc function has a pgTAP file)',
    );
    for (const finding of findings) console.error(`  - ${finding}`);
    process.exitCode = 1;
  } else {
    console.log('rpc-coverage: OK');
  }
}
