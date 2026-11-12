// The RPC coverage check (design 09 §4.3, §6 Database row; B10): every public and svc function the migrations
// leave has a pgTAP file under supabase/tests that declares `-- covers: <schema>.<function>`. The generated
// RPC files (security/rls-gen.ts) declare theirs. A scan with no database: comments other than the
// `-- covers:` lines and routine bodies are set aside, so a name in a comment or in a body is no function.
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

export function repoFindings(): string[] {
  const migrations = readdirSync(join(repoRoot, 'supabase/migrations'))
    .filter((name) => name.endsWith('.sql'))
    .sort()
    .map((name) => ({ path: name, text: read(`supabase/migrations/${name}`) }));
  const tests = walk('supabase/tests')
    .filter((path) => path.endsWith('.sql'))
    .map((path) => ({ path, text: read(path) }));
  return rpcCoverageFindings(definedFunctions(migrations), coveredFunctions(tests));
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
