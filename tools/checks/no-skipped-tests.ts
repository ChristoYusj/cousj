// The no-skipped-tests check (design 09 §3.2 C3, §4.11): no test is skipped, focused or left as a todo.
// It finds `.skip`, `.only`, `.todo`, `skipIf`, `runIf`, `fixme`, `ignore` and the expected-failure markers
// (`fails`, `failing`, `fail`) on Vitest, Jest, Playwright and Deno, through imported aliases and across
// line breaks; the x- and f- prefixed forms; a skip at run time (`ctx.skip()`, `testInfo.skip()`, a `skip`
// taken from the test context); `only` or `ignore` in a Deno options object; and pgTAP's skip() and todo().
// Comments are ignored. CI also fails on any skipped case in the JUnit reports (tools/ci/junit-skips.ts).
// E2E flows are set aside only through e2e/maestro/quarantine.yaml (§4.11), which this check does not read.
// Usage: node tools/checks/no-skipped-tests.ts
import { read, walk } from './lib/repo.ts';

const TEST_FILE = /\.(?:test|spec)\.[cm]?[jt]sx?$/;
// Jest also runs every file under a __tests__ folder.
const JEST_FOLDER = /(?:^|\/)__tests__\/.+\.[cm]?[jt]sx?$/;
// The design sources and the docs hold no product tests.
const OUT_OF_SCOPE = /^(?:design|docs)\//;

export function isTestFile(path: string): boolean {
  if (OUT_OF_SCOPE.test(path)) return false;
  return TEST_FILE.test(path) || JEST_FOLDER.test(path) || /^supabase\/tests\/.+\.sql$/.test(path);
}

// Not Mocha's `context`: in Vitest that name is the test context, whose skip() RUNTIME finds, and
// `context.todo` is as likely to be a field.
const RUNNERS = ['describe', 'it', 'test', 'suite', 'bench'];
const CHAIN = 'concurrent|sequential|serial|parallel|shuffle|describe|step|each|fails|failing';
const MODIFIERS = 'skip|only|todo|skipIf|runIf|fixme|ignore|fails|failing|fail';
// xit(…), xdescribe(…), xtest(…), fit(…), fdescribe(…), ftest(…)
// (not after a dot: camera.fit(…) is a method)
const PREFIXED = /(?<![.\w$])(?:x(?:it|describe|test)|f(?:it|describe|test))\s*\(/g;
// ctx.skip(), testInfo.skip(), test.info().fixme(): a skip at run time, on any receiver
const RUNTIME = /\.\s*(?:skip|fixme)\s*\(/g;
// ({ skip }) => …: the skip function taken from the test context
const CONTEXT_SKIP = /\(\s*\{[^}]*\bskip\b[^}]*\}[^)]*\)\s*=>/g;
// Deno.test({ …, ignore: true }) or only: true
const OPTION = /\b(?:ignore|only)\s*:(?!\s*false\b)/g;
// pgTAP: skip(why, how_many), todo(why, how_many), todo_start(…)
const SQL = /\b(?:skip|todo|todo_start)\s*\(/gi;

// Comments are blanked, line breaks kept, so a marker in a comment is no finding and line numbers hold.
const blank = (match: string): string => match.replace(/[^\n]/g, ' ');
const withoutComments = (text: string, sql: boolean): string =>
  sql
    ? text.replace(/--[^\n]*/g, blank)
    : text.replace(/\/\*[^]*?\*\//g, blank).replace(/\/\/[^\n]*/g, blank);

/** The runner names in a file, with the aliases it imports (`import { it as check } from 'vitest'`). */
function runnerNames(text: string): string[] {
  const names = new Set(RUNNERS);
  for (const match of text.matchAll(
    /\b(?:describe|it|test|suite|bench)\s+as\s+([A-Za-z_$][\w$]*)/g,
  )) {
    if (match[1] !== undefined) names.add(match[1]);
  }
  return [...names];
}

const escape = (name: string): string => name.replace(/\$/g, '\\$');

export function findSkips(file: string, text: string): string[] {
  const source = text.replace(/\r\n/g, '\n');
  const sql = file.endsWith('.sql');
  const code = withoutComments(source, sql);
  const runners = runnerNames(code).map(escape).join('|');
  const patterns = sql
    ? [SQL]
    : [
        // it.skip(…), test.describe.fixme(…), it.concurrent.only(…), also across a line break; the
        // match ends at the modifier, so the finding names the modifier's line.
        new RegExp(
          `\\b(?:${runners})(?:\\s*\\.\\s*(?:${CHAIN}))*\\s*\\.\\s*(?:${MODIFIERS})\\b`,
          'g',
        ),
        // it['skip'](…), test["only"](…)
        new RegExp(`\\b(?:${runners})\\s*\\[\\s*['"\`](?:${MODIFIERS})['"\`]\\s*\\]`, 'g'),
        PREFIXED,
        RUNTIME,
        CONTEXT_SKIP,
        OPTION,
      ];
  const lines = source.split('\n');
  const found = new Set<number>();
  for (const pattern of patterns) {
    for (const match of code.matchAll(pattern)) {
      const end = match.index + match[0].length;
      found.add(code.slice(0, end).split('\n').length - 1);
    }
  }
  return [...found]
    .sort((a, b) => a - b)
    .map((index) => `${file}:${String(index + 1)}: ${(lines[index] ?? '').trim()}`);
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
