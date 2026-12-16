// A merged migration file never changes (design 02 §13.1 rule 2; 09 §6.2; the audit of Mon 23 Nov 2026, M8).
// `supabase db push` applies a migration once, by its version, so an edit to one already merged would be skipped
// on staging silently: a fix is a new migration. This check refuses any change to a `.sql` file under
// supabase/migrations that exists at the merge base: its content, its mode or its type, a deletion or a rename
// (a rename is a deletion here, since renames are never paired: `--no-renames`). A file added on the branch may
// still change on the branch. Other files of the folder (its README) never reach a database and are not checked.
// Usage: node tools/checks/migrations-immutable.ts [base] [head]
//   (default: the merge base with refs/remotes/origin/main and HEAD; with no head, the working tree and the index,
//   so an edit counts staged or not, and staged then undone on the disk too). CI passes the base branch as fetched,
//   never the event's base.sha: an older base counts a migration merged after it as an addition. The base is named
//   by its full refname: git reads a short "origin/main" as a tag or a local branch of that name first. On a merge
//   group (the merge queue), CI passes merge_group.base_sha, the group's parent commit, which is never stale.
import { execFileSync } from 'node:child_process';
import { repoRoot } from './lib/repo.ts';

export const MIGRATIONS = 'supabase/migrations';

/** The base with no argument: the fetched main by its full refname, which no tag or local branch can shadow. */
export const DEFAULT_BASE = 'refs/remotes/origin/main';

export interface Result {
  /** The commit compared with: the merge base of the base and the head. */
  mergeBase: string;
  /** The migration files at the merge base. */
  merged: number;
  /** One line for each merged migration that changed, in path order. */
  violations: string[];
}

const isMigration = (path: string): boolean =>
  path.startsWith(`${MIGRATIONS}/`) && path.toLowerCase().endsWith('.sql');

const git = (root: string, args: string[]): string =>
  execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

/** What happened to one merged file, from a `git diff --raw` entry (`:old new oldSha newSha status`). */
function whatChanged(meta: string): string {
  const [oldMode = '', newMode = '', , , status = ''] = meta.replace(/^:/, '').split(' ');
  const modes = `mode ${oldMode} -> ${newMode}`;
  if (status === 'D') return 'deleted (a rename shows as this deletion and a new file)';
  if (status === 'T') return `type changed (${modes})`;
  // M, and anything else but an addition (an unresolved conflict shows as M in the working tree, U in the index).
  return oldMode === newMode ? 'modified' : `modified (${modes})`;
}

/**
 * What happened to each merged migration in one `git diff --raw`, by path. Plain `git diff` flags only:
 * `--no-renames` overrides `diff.renames`, and `-z` keeps every path unquoted.
 */
function changes(root: string, options: string[], revisions: string[]): Map<string, string> {
  const raw = git(root, [
    'diff',
    '--raw',
    '-z',
    '--no-renames',
    '--no-color',
    '--no-ext-diff',
    ...options,
    '--end-of-options',
    ...revisions,
    '--',
    MIGRATIONS,
  ]).split('\0');
  const found = new Map<string, string>();
  for (let index = 0; index + 1 < raw.length; index += 2) {
    const meta = raw[index] ?? '';
    const path = raw[index + 1] ?? '';
    if (isMigration(path) && !meta.endsWith(' A')) found.set(path, whatChanged(meta));
  }
  return found;
}

/**
 * The merged migrations that changed between the merge base of `base` and `head` (or HEAD) and `head`, or, when
 * `head` is omitted, the index (what a commit records) and the working tree; for a path in both, the working tree's.
 */
export function checkMigrations(root: string, base: string, head?: string): Result {
  const tip = head ?? 'HEAD';
  let mergeBase: string;
  try {
    // --end-of-options: a base or head that starts with "-" is a revision, never an option.
    mergeBase = git(root, ['merge-base', '--end-of-options', base, tip]).trim();
  } catch {
    throw new Error(
      `migrations-immutable: no merge base between ${base} and ${tip} (fetch the base, or pass it: [base] [head])`,
    );
  }
  const merged = git(root, ['ls-tree', '-r', '-z', '--name-only', mergeBase, '--', MIGRATIONS])
    .split('\0')
    .filter(isMigration).length;
  const found =
    head === undefined
      ? new Map([...changes(root, ['--cached'], [mergeBase]), ...changes(root, [], [mergeBase])])
      : changes(root, [], [mergeBase, head]);
  const violations = [...found].map(([path, what]) => `${path}: ${what}`);
  return { mergeBase, merged, violations: violations.sort() };
}

export function report(result: Result): string {
  const since = result.mergeBase.slice(0, 12);
  if (result.violations.length === 0) {
    return `migrations-immutable: ok, the ${String(result.merged)} merged migration files are unchanged since the merge base ${since}`;
  }
  return [
    'migrations-immutable: refused. A merged migration file never changes (design 02 §13.1 rule 2, 09 §6.2):',
    '`supabase db push` would skip the edit on staging; a fix is a new migration',
    `(${MIGRATIONS}/<YYYYMMDDHHMMSS>_<step>_<slug>.sql). Changed since the merge base ${since}:`,
    ...result.violations.map((line) => `  - ${line}`),
  ].join('\n');
}

/* v8 ignore next -- @preserve */
function main(): void {
  const [base, head] = process.argv.slice(2);
  try {
    const result = checkMigrations(repoRoot, base ?? DEFAULT_BASE, head);
    if (result.violations.length > 0) {
      console.error(report(result));
      process.exit(1);
    }
    console.log(report(result));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

/* v8 ignore next -- @preserve */
if (import.meta.main) main();
