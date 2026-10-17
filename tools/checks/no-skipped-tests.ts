// The no-skipped-tests check (design 09 §3.2 C3, §4.11): no test is skipped, focused or left as a todo.
// It finds `.skip`, `.only`, `.todo`, `skipIf`, `runIf` and `fixme` on Vitest, Jest and Playwright, the
// x- and f- prefixed forms, and pgTAP's skip() and todo(). E2E flows are set aside only through
// e2e/maestro/quarantine.yaml (§4.11), which this check does not read.
// Usage: node tools/checks/no-skipped-tests.ts
import { read, walk } from './lib/repo.ts';

const TEST_FILE = /\.(?:test|spec)\.[cm]?[jt]sx?$/;
// The design sources and the docs hold no product tests.
const OUT_OF_SCOPE = /^(?:design|docs)\//;

export function isTestFile(path: string): boolean {
  if (OUT_OF_SCOPE.test(path)) return false;
  return TEST_FILE.test(path) || /^supabase\/tests\/.+\.sql$/.test(path);
}

const RUNNERS = 'describe|it|test|suite|bench|context';
const CHAIN = 'concurrent|sequential|serial|parallel|describe|step|each|fails|failing';
const MODIFIERS = 'skip|only|todo|skipIf|runIf|fixme';
const JS_PATTERNS = [
  // it.skip(…), test.describe.fixme(…), it.concurrent.only(…)
  new RegExp(`\\b(?:${RUNNERS})(?:\\s*\\.\\s*(?:${CHAIN}))*\\s*\\.\\s*(?:${MODIFIERS})\\b`),
  // xit(…), xdescribe(…), xtest(…), fit(…), fdescribe(…), ftest(…)
  /\b(?:x(?:it|describe|test|context)|f(?:it|describe|test|context))\s*\(/,
];
// pgTAP: skip(why, how_many), todo(why, how_many), todo_start(…)
const SQL_PATTERNS = [/\b(?:skip|todo|todo_start)\s*\(/i];

export function findSkips(file: string, text: string): string[] {
  const patterns = file.endsWith('.sql') ? SQL_PATTERNS : JS_PATTERNS;
  const findings: string[] = [];
  text.split(/\r?\n/).forEach((line, index) => {
    if (patterns.some((pattern) => pattern.test(line))) {
      findings.push(`${file}:${String(index + 1)}: ${line.trim()}`);
    }
  });
  return findings;
}

function main(): void {
  const files = walk('.').filter(isTestFile);
  const findings = files.flatMap((file) => findSkips(file, read(file)));
  if (findings.length > 0) {
    console.error('no-skipped-tests: failed (design 09 §3.2 C3: no test skipped, focused or todo)');
    for (const finding of findings) console.error(`  - ${finding}`);
    process.exit(1);
  }
  console.log(`no-skipped-tests: OK (${String(files.length)} test files)`);
}

if (import.meta.main) main();
