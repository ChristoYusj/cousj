// pnpm db:ready (design 09 §6.2; B02a, part 2 of 3): the "ready to land" helper of a database pull request. Database PRs go dirty
// or red in the merge queue for four reasons: the generated pgTAP of the matrices (supabase/tests/rls and rpc, with
// the plan counts of the private helpers), the generated database types, the ERD, and a migration version that is
// not above main's newest (or above another open PR's). This helper, in order:
//   1. fetches origin/main, and lists the versions of the other open PRs' migrations (`gh api`, read only; the list
//      is optional: without gh it says so and goes on);
//   2. renames this branch's added migrations to the next free versions above main's newest AND every open PR's
//      (`git mv`);
//   3. updates the Source cell of a note the branch added, which means every mention of the old name in it (a
//      landed note is never touched);
//   4. with the local stack up and the branch current with main, runs the regeneration commands in order and stops
//      at the first failure; otherwise prints them and says CI will refuse the PR until they run and their output
//      is committed;
//   5. lists the tracked files that still name an old migration name, and prints what is left to commit.
// It is advisory. It never commits, pushes, merges or posts, never writes through gh, and never edits a migration's
// content, only its name. It does not change what migrations-order, rls:gen --check, db:types --check or the ERD
// check refuse: it agrees with migrations-order (a new file is after the newest version on the base) and goes
// further only by also staying above the open PRs.
// Usage: node tools/db/ready-to-land.ts [--dry-run] [--no-gh]
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { repoRoot } from '../checks/lib/repo.ts';
import { DEFAULT_BASE, MIGRATIONS } from '../checks/migrations-immutable.ts';

const NOTES = 'docs/notes';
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

/** Paths a regeneration writes, for the summary. */
const GENERATED_PREFIXES = [
  'supabase/tests/rls/',
  'supabase/tests/rpc/',
  'packages/api-client/src/database.types.ts',
  'docs/generated/',
];

/** gh may take this long in all, and each call this long; a slow or hung gh must not hold the helper. */
export const GH_BUDGET_MS = 120_000;
export const GH_CALL_MS = 30_000;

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
  /** Runs `gh` in the root; throws when it fails or is missing. */
  gh: (args: string[]) => string;
  /** True when the (fixed) command succeeds, with its output hidden. */
  probe: (command: string) => boolean;
  /** Runs a fixed command with its output shown; returns its exit status. */
  sh: (command: string) => number;
  /** Milliseconds, for the gh budget. */
  now: () => number;
  /** File names (not paths) of a folder. */
  listDir: (path: string) => string[];
  readText: (path: string) => string;
  writeText: (path: string, text: string) => void;
  rename: (from: string, to: string) => void;
}

const versionOf = (path: string): string | undefined =>
  NAME.exec(path.slice(path.lastIndexOf('/') + 1))?.[1];

const stemOf = (path: string): string =>
  path.slice(path.lastIndexOf('/') + 1).replace(/\.sql$/, '');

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
 * The renames that put the branch's added migrations after `baseVersions` and `openPrVersions`. The files keep
 * their order. A file already above everything (and above the files before it) keeps its version. A version that
 * another of the branch's files still holds is never handed out.
 */
export function planRenames(
  added: string[],
  baseVersions: string[],
  openPrVersions: string[],
): Rename[] {
  const files = added
    .filter((path) => versionOf(path) !== undefined)
    .sort((a, b) => (versionOf(a) ?? '').localeCompare(versionOf(b) ?? '') || a.localeCompare(b));
  // Any file that starts with a version holds it, whatever its extension's case (a .SQL file is refused, but it is there).
  const used = new Set(
    added.flatMap((path) => /^(\d{14})_/.exec(path.slice(path.lastIndexOf('/') + 1))?.[1] ?? []),
  );
  let cursor = newest([...baseVersions, ...openPrVersions]);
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

/** `owner/name` of a GitHub remote URL, or null. */
export function repoFromRemote(url: string): string | null {
  const match = /(?:^|[/@])github\.com[/:]([\w.-]+)\/([\w.-]+?)(?:\.git)?\s*$/.exec(url.trim());
  return match === null ? null : `${match[1] ?? ''}/${match[2] ?? ''}`;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

function parseList(text: string, what: string): Record<string, unknown>[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = null;
  }
  if (!Array.isArray(parsed)) throw new Error(`gh: unexpected answer for ${what}`);
  return parsed.filter(isRecord);
}

/**
 * The migration versions the other open pull requests add or change. Read only: the `gh api` calls are GETs. A
 * name from the answer is data: only a name that matches the migration pattern in the migrations folder counts,
 * and only its version is kept.
 */
export function fetchOpenPrVersions(
  gh: (args: string[]) => string,
  repo: string,
  ownBranch: string,
  isOwnHead: (sha: string) => boolean = () => false,
): { versions: string[]; prs: number; notes: string[] } {
  const versions = new Set<string>();
  const notes: string[] = [];
  let prs = 0;
  let forks = 0;
  let unreal = 0;
  for (let page = 1; page <= 10; page += 1) {
    const list = parseList(
      gh(['api', `repos/${repo}/pulls?state=open&per_page=100&page=${String(page)}`]),
      'the open pull requests',
    );
    for (const pull of list) {
      const head = isRecord(pull['head']) ? pull['head'] : {};
      const number = pull['number'];
      if (typeof number !== 'number') continue;
      // Its own PR: by branch name, or (a detached HEAD, a branch pushed under another name, commits made since the
      // push) because the PR's head commit is in this branch's history.
      const sha = head['sha'];
      if (head['ref'] === ownBranch || (typeof sha === 'string' && isOwnHead(sha))) continue;
      // A fork's files are untrusted: anyone can open such a PR on a public repository.
      const from = isRecord(head['repo']) ? head['repo']['full_name'] : undefined;
      if (typeof from !== 'string' || from.toLowerCase() !== repo.toLowerCase()) {
        forks += 1;
        continue;
      }
      prs += 1;
      for (let filePage = 1; filePage <= 5; filePage += 1) {
        const files = parseList(
          gh([
            'api',
            `repos/${repo}/pulls/${String(number)}/files?per_page=100&page=${String(filePage)}`,
          ]),
          `the files of pull request ${String(number)}`,
        );
        for (const file of files) {
          const name = file['filename'];
          if (typeof name !== 'string' || file['status'] === 'removed') continue;
          if (!name.startsWith(`${MIGRATIONS}/`)) continue;
          const version = versionOf(name);
          if (version === undefined) continue;
          if (parseVersion(version) === null) unreal += 1;
          else versions.add(version);
        }
        if (files.length === 100 && filePage === 5) {
          notes.push(`pull request ${String(number)} has more than 500 files, only 500 were read`);
        }
        if (files.length < 100) break;
      }
    }
    if (list.length < 100) break;
  }
  if (forks > 0) notes.push(`${String(forks)} pull request(s) from a fork were ignored`);
  if (unreal > 0) {
    notes.push(`${String(unreal)} migration version(s) that are not real timestamps were ignored`);
  }
  return { versions: [...versions].sort(), prs, notes };
}

/** A gh that gives up once `budgetMs` has passed since it was wrapped (each call has its own timeout besides). */
export function limitGh(
  gh: (args: string[]) => string,
  budgetMs: number,
  now: () => number,
): (args: string[]) => string {
  const end = now() + budgetMs;
  return (args) => {
    if (now() > end) throw new Error(`gh took more than ${String(budgetMs / 1000)} s`);
    return gh(args);
  };
}

/** A note's text with every renamed migration's old name (with or without `.sql`) replaced by the new one. */
export function rewriteNoteSource(text: string, renames: Rename[]): string {
  if (renames.length === 0) return text;
  const to = new Map(renames.map((rename) => [stemOf(rename.from), stemOf(rename.to)]));
  // A stem is only [0-9a-z_] (the migration pattern), so it needs no escaping. One pass, and the name must end
  // there: `..._b40_a` is not the start of `..._b40_ab`.
  const names = [...to.keys()].join('|');
  return text.replace(new RegExp(`(?:${names})(?![a-z0-9_])`, 'g'), (hit) => to.get(hit) ?? hit);
}

/** The paths of `git status --porcelain=v1 -z`, with their two-letter state. A rename lists its new path. */
export function parseStatus(output: string): { state: string; path: string }[] {
  const parts = output.split('\0');
  const out: { state: string; path: string }[] = [];
  for (let index = 0; index < parts.length; index += 1) {
    const entry = parts[index] ?? '';
    if (entry.length < 4) continue;
    const state = entry.slice(0, 2);
    out.push({ state, path: entry.slice(3) });
    if (state.includes('R') || state.includes('C')) index += 1; // the old path follows
  }
  return out;
}

const listed = (output: string): string[] => output.split('\0').filter((name) => name !== '');

/** The helper. Returns the exit status: 0 when it ran through, 1 when the input or origin/main could not be read. */
export function run(argv: string[], deps: Deps): number {
  const dryRun = argv.includes('--dry-run');
  const noGh = argv.includes('--no-gh');
  const unknown = argv.find((arg) => arg !== '--dry-run' && arg !== '--no-gh');
  if (unknown !== undefined) {
    deps.log(`db:ready: unknown option ${unknown} (usage: db:ready [--dry-run] [--no-gh])`);
    return 1;
  }
  const { log, git } = deps;

  // 1. main, and the open PRs.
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

  let openVersions: string[] = [];
  let openNote: string;
  if (noGh) {
    openNote = 'open pull requests were not checked (--no-gh)';
  } else {
    try {
      const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']).trim();
      const repo = repoFromRemote(git(['remote', 'get-url', 'origin']));
      if (repo === null) throw new Error('no GitHub remote');
      // The answer is data: only a full commit id is handed to git.
      const isOwnHead = (sha: string): boolean => {
        if (!/^[0-9a-f]{40}$/.test(sha)) return false;
        try {
          git(['merge-base', '--is-ancestor', sha, 'HEAD']);
          return true;
        } catch {
          return false;
        }
      };
      const found = fetchOpenPrVersions(
        limitGh(deps.gh, GH_BUDGET_MS, deps.now),
        repo,
        branch,
        isOwnHead,
      );
      // A reserved version is a day or two ahead; one a year past main would raise the floor for good.
      const top = newest(baseVersions);
      const ceiling =
        top === undefined ? undefined : `${String(Number(top.slice(0, 4)) + 1)}${top.slice(4)}`;
      openVersions = found.versions.filter(
        (version) => ceiling === undefined || version <= ceiling,
      );
      const far = found.versions.length - openVersions.length;
      openNote = [
        `checked ${String(found.prs)} other open pull request(s): ${String(openVersions.length)} migration version(s)`,
        ...(far > 0
          ? [`${String(far)} open PR version(s) more than a year past main were ignored`]
          : []),
        ...found.notes,
      ].join('; ');
    } catch (error) {
      openNote = `open pull requests were not checked (${error instanceof Error ? error.message : 'gh failed'}); only main's versions count`;
    }
  }

  // 2. The renames.
  let renames: Rename[];
  try {
    renames = planRenames(added, baseVersions, openVersions);
  } catch (error) {
    log(
      `db:ready: cannot plan the renames (${error instanceof Error ? error.message : 'failed'}), nothing was changed`,
    );
    return 1;
  }
  log('db:ready');
  log(`  main's newest migration: ${newest(baseVersions) ?? 'none'}; ${openNote}`);
  for (const path of refused) {
    log(
      `  ${path}: not named <YYYYMMDDHHMMSS>_<step>_<slug>.sql, left alone (migrations-order refuses it)`,
    );
  }
  if (renames.length === 0) log('  migrations: no rename needed');
  if (dryRun) {
    for (const rename of renames) log(`  would rename ${rename.from} -> ${rename.to}`);
  }
  // The Source cell of a note the branch added (a landed note is never edited). Returns false when it failed.
  const updateNotes = (list: Rename[]): boolean => {
    if (list.length === 0) return true;
    try {
      const landed = new Set(
        listed(
          git([
            'ls-tree',
            '-r',
            '-z',
            '--name-only',
            '--end-of-options',
            DEFAULT_BASE,
            '--',
            NOTES,
          ]),
        ),
      );
      for (const name of deps.listDir(NOTES)) {
        const path = `${NOTES}/${name}`;
        if (!name.endsWith('.md') || name === 'README.md' || landed.has(path)) continue;
        const text = deps.readText(path);
        const out = rewriteNoteSource(text, list);
        if (out === text) continue;
        if (!dryRun) deps.writeText(path, out);
        log(`  ${dryRun ? 'would update' : 'updated'} the Source cell in ${path}`);
      }
      return true;
    } catch (error) {
      log(`  could not update the notes (${error instanceof Error ? error.message : 'failed'})`);
      return false;
    }
  };

  // The last file first: a rename that fails partway then leaves the branch's own files in their order.
  const done: Rename[] = [];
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
      // The files already moved keep their notes in step: the next run will not plan them again.
      updateNotes(done);
      return 1;
    }
    done.push(rename);
    log(`  renamed ${rename.from} -> ${rename.to}`);
  }

  // 3. The notes.
  if (!updateNotes(renames)) return 1;

  // 4. The regeneration: only on a branch that is current with main, with the stack up.
  let failed = 0;
  let regenerated = false;
  let upToDate = true;
  try {
    git(['merge-base', '--is-ancestor', DEFAULT_BASE, 'HEAD']);
  } catch {
    upToDate = false;
  }
  if (dryRun) {
    log('  regeneration: skipped (--dry-run). Commands:');
    for (const step of GENERATED_STEPS) log(`    ${step.command}`);
  } else if (!upToDate) {
    log(
      '  regeneration: skipped, this branch is behind origin/main: merge main into it first, then run db:ready again.',
    );
  } else if (!deps.probe('supabase status')) {
    log(
      '  the local stack is not running, so nothing was regenerated. Start it (pnpm dev:up), run these, then commit the result:',
    );
    for (const step of GENERATED_STEPS) log(`    ${step.command}    # ${step.label}`);
    log('  CI will refuse the PR until they run and their output is committed.');
  } else {
    regenerated = true;
    for (const step of GENERATED_STEPS) {
      log(`  running ${step.command} (${step.label})`);
      if (deps.sh(step.command) !== 0) {
        log(
          `  ${step.command} failed: the steps after it did not run. Fix it and run db:ready again.`,
        );
        failed = 1;
        regenerated = false;
        break;
      }
    }
  }

  // 5. Files that still name an old migration name (after the regeneration, which rewrites the generated ones).
  if (!dryRun && renames.length > 0) {
    const args = [
      'grep',
      '-l',
      '-z',
      '-F',
      ...renames.flatMap((r) => ['-e', stemOf(r.from)]),
      '--',
    ];
    try {
      for (const hit of listed(git(args))) {
        const mark = GENERATED_PREFIXES.some((prefix) => hit.startsWith(prefix))
          ? ' (generated: it is rewritten by the commands)'
          : '';
        log(`  still names an old migration name, check by hand: ${hit}${mark}`);
      }
    } catch (error) {
      // git grep exits 1 when nothing matches; any other status is a failed search, not a clean one.
      if ((error as { status?: number }).status !== 1) {
        log('  could not search for files that still name an old version, check by hand');
      }
    }
  }

  // 6. The summary.
  let status: { state: string; path: string }[] = [];
  try {
    status = parseStatus(git(['status', '--porcelain=v1', '-z']));
  } catch {
    log('  could not read git status');
  }
  if (regenerated)
    log(
      '  regenerated: ' +
        GENERATED_STEPS.map((step) => step.command.split(' ')[1] ?? '').join(', '),
    );
  if (status.length === 0) log('  left to commit: nothing');
  else {
    log('  left to commit (the helper never commits):');
    for (const { state, path } of status) {
      const mark = GENERATED_PREFIXES.some((prefix) => path.startsWith(prefix))
        ? ' (generated)'
        : '';
      log(`    ${state.trim() || '-'} ${path}${mark}`);
    }
  }
  return failed;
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
    gh: (args) =>
      execFileSync('gh', args, {
        cwd: repoRoot,
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: GH_CALL_MS,
        env: { ...process.env, GH_PROMPT_DISABLED: '1' },
      }),
    // The commands are the constants of GENERATED_STEPS (no user input), run through the shell so `pnpm` resolves on Windows.
    probe: (command) =>
      spawnSync(command, { cwd: repoRoot, shell: true, stdio: 'ignore', timeout: 60_000 })
        .status === 0,
    sh: (command) =>
      spawnSync(command, { cwd: repoRoot, shell: true, stdio: 'inherit', timeout: 20 * 60_000 })
        .status ?? 1,
    now: () => Date.now(),
    listDir: (path) => readdirSync(join(repoRoot, path)),
    readText: (path) => readFileSync(join(repoRoot, path), 'utf8'),
    writeText: (path, text) => {
      writeFileSync(join(repoRoot, path), text);
    },
    rename: (from, to) => {
      renameSync(join(repoRoot, from), join(repoRoot, to));
    },
  };
  process.exitCode = run(process.argv.slice(2), deps);
}

/* v8 ignore next -- @preserve */
if (import.meta.main) main();
