// pnpm db:ready (design 09 §6.2; B02a, part 1 of 3): the "ready to land" helper of a database pull request. Database PRs go dirty
// or red in the merge queue for four reasons: the generated pgTAP of the matrices (supabase/tests/rls and rpc, with
// the plan counts of the private helpers), the generated database types, the ERD, and a migration version that is
// not above main's newest (or above another open PR's). This helper, in order:
//   1. fetches origin/main and reads its newest migration version;
//   2. renames this branch's added migrations to the next free versions above it (`git mv`);
//   3. prints the exact commands that regenerate the generated files, and says CI will refuse the PR until they
//      run and their output is committed.
// Later parts of this step add the other open PRs' versions (read-only `gh api`), the run of the commands when the
// local stack is up, and a summary of what is left to commit.
// It is advisory. It never commits, pushes, merges or posts, never writes through gh, and never edits a migration's
// content, only its name. It does not change what migrations-order, rls:gen --check, db:types --check or the ERD
// check refuse: it agrees with migrations-order (a new file is after the newest version on the base) and goes
// further by nothing yet.
// Usage: node tools/db/ready-to-land.ts [--dry-run]
import { execFileSync } from 'node:child_process';
import { readdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { repoRoot } from '../checks/lib/repo.ts';
import { DEFAULT_BASE, MIGRATIONS } from '../checks/migrations-immutable.ts';

const NAME = /^(\d{14})_([a-z0-9]+_[a-z0-9_]+)\.sql$/;

/** One command of the regeneration, in the order they run. The commands are constants: nothing is interpolated. */
export interface Step {
  /** What it refreshes. */
  label: string;
  command: string;
}

export const GENERATED_STEPS: Step[] = [
  { label: 'the local database from the migrations', command: 'pnpm db:reset' },
  { label: 'the generated pgTAP of the matrices', command: 'pnpm rls:gen' },
  { label: 'the generated database types', command: 'pnpm db:types' },
  { label: 'the ERD', command: 'node tools/docs/erd.ts' },
  {
    // The hand-written plan count of 10-private-helpers is checked here, never edited by this helper.
    label: 'the private-helpers tests (their plan counts are checked, not edited)',
    command:
      'supabase test db supabase/tests/database/10-private-helpers.test.sql supabase/tests/rpc/private-helpers.test.sql',
  },
];

export interface Rename {
  from: string;
  to: string;
}

/** Everything the helper touches, so a test can replace it. */
export interface Deps {
  root: string;
  log: (line: string) => void;
  /** Runs git in the root; throws when it fails. */
  git: (args: string[]) => string;
  /** File names (not paths) of a folder. */
  listDir: (path: string) => string[];
  rename: (from: string, to: string) => void;
}

const versionOf = (path: string): string | undefined =>
  NAME.exec(path.slice(path.lastIndexOf('/') + 1))?.[1];

const newest = (versions: string[]): string | undefined => [...versions].sort().at(-1);

/** A 14-digit UTC timestamp as a Date, or null when it is not a real one (a month 13, a day 00, a year below 100). */
function parseVersion(version: string): Date | null {
  const match = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(version);
  if (match === null) return null;
  const [year, month, day, hour, minute, second] = match.slice(1).map(Number) as [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  return formatVersion(date) === version ? date : null;
}

function formatVersion(date: Date): string {
  const two = (value: number): string => String(value).padStart(2, '0');
  return (
    String(date.getUTCFullYear()).padStart(4, '0') +
    two(date.getUTCMonth() + 1) +
    two(date.getUTCDate()) +
    two(date.getUTCHours()) +
    two(date.getUTCMinutes()) +
    two(date.getUTCSeconds())
  );
}

/** One second later, as a real 14-digit UTC timestamp. Throws for a version that is not one, or that runs out. */
export function nextVersion(version: string): string {
  const date = parseVersion(version);
  const next = date === null ? null : formatVersion(new Date(date.getTime() + 1000));
  if (next === null || parseVersion(next) === null) {
    throw new Error(`${version} is not a real 14-digit version`);
  }
  return next;
}

/**
 * The renames that put the branch's added migrations after `baseVersions`. The files keep
 * their order. A file already above everything (and above the files before it) keeps its version. A version that
 * another of the branch's files still holds is never handed out.
 */
export function planRenames(added: string[], baseVersions: string[]): Rename[] {
  const files = added
    .filter((path) => versionOf(path) !== undefined)
    .sort((a, b) => (versionOf(a) ?? '').localeCompare(versionOf(b) ?? '') || a.localeCompare(b));
  // Any file that starts with a version holds it, whatever its extension's case (a .SQL file is refused, but it is there).
  const used = new Set(
    added.flatMap((path) => /^(\d{14})_/.exec(path.slice(path.lastIndexOf('/') + 1))?.[1] ?? []),
  );
  let cursor = newest(baseVersions);
  const renames: Rename[] = [];
  for (const path of files) {
    const version = versionOf(path) ?? '';
    if (cursor === undefined || version > cursor) {
      cursor = version;
      continue;
    }
    let candidate = nextVersion(cursor);
    while (used.has(candidate)) candidate = nextVersion(candidate);
    used.add(candidate);
    cursor = candidate;
    const folder = path.slice(0, path.lastIndexOf('/') + 1);
    const rest = NAME.exec(path.slice(folder.length))?.[2] ?? '';
    renames.push({ from: path, to: `${folder}${candidate}_${rest}.sql` });
  }
  return renames;
}

const listed = (output: string): string[] => output.split('\0').filter((name) => name !== '');

/** The helper. Returns the exit status: 0 when it ran through, 1 when the input or origin/main could not be read. */
export function run(argv: string[], deps: Deps): number {
  const dryRun = argv.includes('--dry-run');
  const unknown = argv.find((arg) => arg !== '--dry-run');
  if (unknown !== undefined) {
    deps.log(`db:ready: unknown option ${unknown} (usage: db:ready [--dry-run])`);
    return 1;
  }
  const { log, git } = deps;

  // 1. main.
  let baseFiles: string[];
  try {
    git(['fetch', 'origin', 'main']);
    baseFiles = listed(
      git([
        'ls-tree',
        '-r',
        '-z',
        '--name-only',
        '--end-of-options',
        DEFAULT_BASE,
        '--',
        MIGRATIONS,
      ]),
    );
  } catch {
    log(
      'db:ready: cannot fetch origin main (check the network and the remote), nothing was changed',
    );
    return 1;
  }
  const baseVersions = baseFiles
    .map(versionOf)
    .filter((version): version is string => version !== undefined);
  const known = new Set(baseFiles);
  const onDisk = deps.listDir(MIGRATIONS).map((name) => `${MIGRATIONS}/${name}`);
  const added = onDisk.filter((path) => path.toLowerCase().endsWith('.sql') && !known.has(path));
  const refused = added.filter((path) => versionOf(path) === undefined);

  // 2. The renames.
  let renames: Rename[];
  try {
    renames = planRenames(added, baseVersions);
  } catch (error) {
    log(
      `db:ready: cannot plan the renames (${error instanceof Error ? error.message : 'failed'}), nothing was changed`,
    );
    return 1;
  }
  log('db:ready');
  log(`  main's newest migration: ${newest(baseVersions) ?? 'none'}`);
  for (const path of refused) {
    log(
      `  ${path}: not named <YYYYMMDDHHMMSS>_<step>_<slug>.sql, left alone (migrations-order refuses it)`,
    );
  }
  if (renames.length === 0) log('  migrations: no rename needed');
  if (dryRun) {
    for (const rename of renames) log(`  would rename ${rename.from} -> ${rename.to}`);
  }
  // The last file first: a rename that fails partway then leaves the branch's own files in their order.
  for (const rename of dryRun ? [] : [...renames].reverse()) {
    try {
      let tracked = true;
      try {
        git(['ls-files', '--error-unmatch', '--', rename.from]);
      } catch {
        tracked = false;
      }
      if (tracked) git(['mv', '--', rename.from, rename.to]);
      else deps.rename(rename.from, rename.to);
    } catch (error) {
      log(
        `  could not rename ${rename.from} -> ${rename.to} (${error instanceof Error ? error.message : 'failed'}); the renames still to do were not tried`,
      );
      return 1;
    }
    log(`  renamed ${rename.from} -> ${rename.to}`);
  }

  // 3. The regeneration, by hand until part 2.
  log('  regenerate the generated files with the local stack up (pnpm dev:up), then commit them:');
  for (const step of GENERATED_STEPS) log(`    ${step.command}    # ${step.label}`);
  log('  CI will refuse the PR until they run and their output is committed.');
  return 0;
}

/* v8 ignore next -- @preserve */
function main(): void {
  const git = (args: string[]): string =>
    execFileSync('git', args, {
      cwd: repoRoot,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  const deps: Deps = {
    root: repoRoot,
    log: (line) => {
      console.log(line);
    },
    git,
    listDir: (path) => readdirSync(join(repoRoot, path)),
    rename: (from, to) => {
      renameSync(join(repoRoot, from), join(repoRoot, to));
    },
  };
  process.exitCode = run(process.argv.slice(2), deps);
}

/* v8 ignore next -- @preserve */
if (import.meta.main) main();
