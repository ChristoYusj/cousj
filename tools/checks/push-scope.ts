// What a push needs checked locally (pre-push hook; CI stays the full gate and is not changed here).
//   docs     every changed file is documentation (*.md, or a picture under docs/): no lint or typecheck; the hook still
//            runs the tools and design-tokens tests, which read live .md files
//   affected only files inside workspace packages changed: lint and typecheck as ever, tests only for those
//            packages and what depends on them (pnpm --filter "...[<base>]")
//   full     anything else (root config, the lockfile, workflows, hooks, or the gate itself in tools/checks, tools/ci
//            and .githooks: the pushed copy must not pick its own scope): every test, as before
// Usage: node tools/checks/push-scope.ts <base>   (prints one word)
import { execFileSync } from 'node:child_process';
import { repoRoot } from './lib/repo.ts';

export type PushScope = 'docs' | 'affected' | 'full';

// Only prose and pictures count: data under docs/ (campuses.json, copy/*.json, *.yaml) is read by tests.
const DOC_FILE = /\.md$|^docs\/.*\.(?:svg|png|jpe?g|gif|webp)$/;
const isDoc = (file: string): boolean => DOC_FILE.test(file);
const GATE_FILE = /^(?:tools\/checks\/|tools\/ci\/|\.githooks\/)/;
const PACKAGE_DIR = /^(?:apps|packages|tests)\/[^/]+\/|^tools\//;

export function pushScope(files: string[]): PushScope {
  const changed = files.filter((file) => file !== '');
  if (changed.length === 0) return 'full';
  if (changed.some((file) => GATE_FILE.test(file))) return 'full';
  if (changed.every(isDoc)) return 'docs';
  return changed.every((file) => isDoc(file) || PACKAGE_DIR.test(file)) ? 'affected' : 'full';
}

// --no-renames: a rename lists both paths, so `git mv src/a.ts docs/a.md` is not taken for a documentation change.
export function changedFiles(base: string, cwd: string = repoRoot): string[] {
  const out = execFileSync('git', ['diff', '--name-only', '--no-renames', `${base}...HEAD`], {
    cwd,
    encoding: 'utf8',
  });
  return out.split('\n');
}

/* v8 ignore next -- @preserve */
function main(): void {
  const base = process.argv[2];
  if (base === undefined || base === '') {
    console.log('full');
    return;
  }
  console.log(pushScope(changedFiles(base)));
}

/* v8 ignore next -- @preserve */
if (import.meta.main) main();
