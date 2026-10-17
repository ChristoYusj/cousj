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

/**
 * The folders of pnpm-workspace.yaml's patterns: a folder, or 'folder/*'. Any other pattern ('**', a
 * negation, a wildcard elsewhere) is refused rather than dropped, so no workspace escapes the report check.
 */
export function workspaceDirs(globs: string[], list: (dir: string) => string[]): string[] {
  return globs.flatMap((glob) => {
    const parent = glob.endsWith('/*') ? glob.slice(0, -2) : glob;
    if (!/^[\w.-]+(?:\/[\w.-]+)*$/.test(parent)) {
      throw new Error(`unsupported workspace pattern ${glob}`);
    }
    return glob.endsWith('/*') ? list(parent).map((name) => `${parent}/${name}`) : [glob];
  });
}

/** The workspaces with a package.json, and whether each has a test script. */
function workspaces(): { dir: string; hasTest: boolean }[] {
  const globs = (parse(read('pnpm-workspace.yaml')) as { packages?: string[] }).packages ?? [];
  const dirs = workspaceDirs(globs, (parent) =>
    existsSync(join(repoRoot, parent)) ? readdirSync(join(repoRoot, parent)) : [],
  );
  return dirs
    .filter((dir) => existsSync(join(repoRoot, dir, 'package.json')))
    .map((dir) => {
      const scripts = (
        JSON.parse(read(`${dir}/package.json`)) as { scripts?: Record<string, unknown> }
      ).scripts;
      return { dir, hasTest: typeof scripts?.['test'] === 'string' };
    });
}

/* v8 ignore next -- @preserve */
function main(): void {
  const folder = process.argv[2];
  if (folder === undefined) {
    console.error('usage: node tools/ci/junit-skips.ts <folder>');
    process.exit(2);
  }
  const reports = readdirSync(folder).filter((file) => file.endsWith('.xml'));
  let expected: string[];
  try {
    expected = expectedReports(workspaces());
  } catch (error) {
    console.error(`junit-skips: ${(error as Error).message}`);
    process.exit(1);
  }
  const missing = expected.filter((report) => !reports.includes(report));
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

/* v8 ignore next -- @preserve */
if (import.meta.main) main();
