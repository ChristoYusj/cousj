// The JUnit skip gate (design 09 §3.2 C3): a runner exits 0 on skipped and todo tests, and a source scan
// cannot follow every alias or helper, so CI also reads the JUnit reports the runners wrote and fails on
// any skipped or todo case. Every workspace with a test script must write junit/<its folder>.xml, so a
// workspace whose runner writes no report cannot pass unchecked.
// Usage: node tools/ci/junit-skips.ts <folder with *.xml reports>
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { parse } from 'yaml';
import { read, repoRoot } from '../checks/lib/repo.ts';

const unescape = (value: string): string =>
  value
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

const attribute = (tag: string, name: string): string =>
  unescape(new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1] ?? '');

/** Every test case marked skipped (Vitest writes todo cases the same way), as "classname > name". */
export function skippedCases(xml: string): string[] {
  const cases: string[] = [];
  for (const match of xml.matchAll(/<testcase\b([^>]*?)(?:\/>|>([^]*?)<\/testcase>)/g)) {
    const [, open = '', body = ''] = match;
    if (/<skipped\b/.test(body)) {
      cases.push(`${attribute(open, 'classname')} > ${attribute(open, 'name')}`);
    }
  }
  return cases;
}

/** The report each workspace with a test script must write: junit/<its folder>.xml. */
export const expectedReports = (workspaces: { dir: string; hasTest: boolean }[]): string[] =>
  workspaces
    .filter((workspace) => workspace.hasTest)
    .map((workspace) => `${posix.basename(workspace.dir)}.xml`);

/** The workspaces of pnpm-workspace.yaml (folders, or 'folder/*' globs), with whether they have a test script. */
function workspaces(): { dir: string; hasTest: boolean }[] {
  const globs = (parse(read('pnpm-workspace.yaml')) as { packages?: string[] }).packages ?? [];
  const dirs = globs.flatMap((glob) => {
    if (!glob.endsWith('/*')) return [glob];
    const parent = glob.slice(0, -2);
    return existsSync(join(repoRoot, parent))
      ? readdirSync(join(repoRoot, parent)).map((name) => `${parent}/${name}`)
      : [];
  });
  return dirs
    .filter((dir) => existsSync(join(repoRoot, dir, 'package.json')))
    .map((dir) => {
      const scripts = (
        JSON.parse(read(`${dir}/package.json`)) as { scripts?: Record<string, unknown> }
      ).scripts;
      return { dir, hasTest: typeof scripts?.['test'] === 'string' };
    });
}

function main(): void {
  const folder = process.argv[2];
  if (folder === undefined) {
    console.error('usage: node tools/ci/junit-skips.ts <folder>');
    process.exit(2);
  }
  const reports = readdirSync(folder).filter((file) => file.endsWith('.xml'));
  const missing = expectedReports(workspaces()).filter((report) => !reports.includes(report));
  if (reports.length === 0 || missing.length > 0) {
    console.error(
      `junit-skips: missing JUnit reports in ${folder}: ${missing.join(', ') || 'all'}`,
    );
    process.exit(1);
  }
  const skipped = reports.flatMap((file) => skippedCases(readFileSync(join(folder, file), 'utf8')));
  if (skipped.length > 0) {
    console.error('junit-skips: failed (design 09 §3.2 C3: no test skipped or todo)');
    for (const name of skipped) console.error(`  - ${name}`);
    process.exit(1);
  }
  console.log(`junit-skips: OK (${String(reports.length)} reports, no skipped or todo case)`);
}

if (import.meta.main) main();

export function workspaceDirs(_globs: string[], _list: (dir: string) => string[]): string[] {
  return []; // stub until the tests are written
}
