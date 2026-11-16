// The PR-title check (design 09 §2.8): the title becomes the squash subject on `main`, so it must itself be
// a valid Conventional Commit header with the CoUSJ types and scopes, at most 72 characters, counting the
// " (#N)" GitHub appends to the squash subject when the PR number is known. The footer rules stay with
// the commits. The workflow passes the live title in PR_TITLE (fetched with gh, so a
// re-run sees an edited title); the event payload is the fallback. No `${{ }}` reaches a shell.
// B02a local-ci: with --local (pnpm verify), the same rule runs before gh pr create. The number is not known
// yet, so it counts " (#999)", or as many nines as the widest number on main's history; PR_NUMBER gives the
// real one. It also checks every commit of the branch with the commit-msg hook's rules, as a warning only
// (CI has no commit check). It prints where the title and the number came from.
// Usage: PR_TITLE="…" PR_NUMBER=n node tools/ci/pr-title.ts
//        node tools/ci/pr-title.ts --local "<title>"   (or PR_TITLE set; PowerShell: $env:PR_TITLE = '…')
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { checkCommitMessage, checkHeader } from '../checks/commit-msg.ts';
import { repoRoot } from '../checks/lib/repo.ts';

const MAX_SUBJECT = 72;

export function checkPrTitle(title: string, prNumber?: number): string[] {
  const findings = checkHeader(title, 'title');
  if (prNumber !== undefined && title.length <= MAX_SUBJECT) {
    const subject = `${title} (#${String(prNumber)})`;
    if (subject.length > MAX_SUBJECT) {
      findings.push(
        `the squash subject "<title> (#${String(prNumber)})" is ${String(subject.length)} characters; the limit is ${String(MAX_SUBJECT)}`,
      );
    }
  }
  return findings;
}

/** The pull request's title in a GitHub event payload, or undefined for any other event. */
export function titleFromEvent(json: string): string | undefined {
  const title = (JSON.parse(json) as { pull_request?: { title?: unknown } }).pull_request?.title;
  return typeof title === 'string' ? title : undefined;
}

/** --local, the title (the first other argument, else PR_TITLE) and the number (PR_NUMBER). */
export function parseArgs(
  argv: string[],
  env: Record<string, string | undefined>,
): { local: boolean; title: string | undefined; prNumber: number | undefined } {
  const given = argv.find((arg) => !arg.startsWith('--')) ?? env['PR_TITLE'];
  const number = Number(env['PR_NUMBER']);
  const local = argv.includes('--local');
  return {
    local,
    // In CI an empty PR_TITLE is checked (and refused), never replaced by the event's older title.
    title: local && given === '' ? undefined : given,
    prNumber: Number.isInteger(number) && number > 0 ? number : undefined,
  };
}

/** The first ref that has a base, asked one at a time (so a missing later ref is never asked). */
export function findBase(
  refs: string[],
  lookup: (ref: string) => string | undefined,
): string | undefined {
  for (const ref of refs) {
    const base = lookup(ref);
    if (base !== undefined) return base;
  }
  return undefined;
}

/** What --local counted and where it came from, so a PR_TITLE or PR_NUMBER left in the shell shows. */
export function localNotes(
  argv: string[],
  env: Record<string, string | undefined>,
  assumed: number,
): string[] {
  const { prNumber } = parseArgs(argv, env);
  const fromArgument = argv.some((arg) => !arg.startsWith('--'));
  const notes =
    !fromArgument && env['PR_TITLE']
      ? [
          "pr-title: the title comes from PR_TITLE (unset it if it is not this pull request's title)",
        ]
      : [];
  notes.push(
    prNumber === undefined
      ? `pr-title: no PR number yet, so the squash subject counts " (#${String(assumed)})" (PR_NUMBER gives the real one)`
      : `pr-title: the squash subject counts " (#${String(prNumber)})", from PR_NUMBER (unset it if it is not this pull request's number)`,
  );
  return notes;
}

/** A number as wide as the widest " (#N)" in these subjects, and at least three digits: 999, 9999, … */
export function assumedPrNumber(subjects: string[]): number {
  const widest = Math.max(
    3,
    ...subjects.map((subject) => /\(#(\d+)\)$/.exec(subject)?.[1]?.length ?? 0),
  );
  return Number('9'.repeat(widest));
}

/** The title rule before the PR exists: the real number when it is given, else the assumed one. */
export const checkLocalTitle = (title: string, subjects: string[], prNumber?: number): string[] =>
  checkPrTitle(title, prNumber ?? assumedPrNumber(subjects));

/** `git log --format=%H%x1f%B%x1e` records. */
export function parseLog(text: string): { sha: string; message: string }[] {
  return text
    .split('\x1e')
    .map((record) => record.replace(/^\r?\n/, ''))
    .filter((record) => record.includes('\x1f'))
    .map((record) => {
      const at = record.indexOf('\x1f');
      return { sha: record.slice(0, at), message: record.slice(at + 1) };
    });
}

export const checkCommits = (commits: { sha: string; message: string }[]): string[] =>
  commits.flatMap(({ sha, message }) =>
    checkCommitMessage(message).map((finding) => `commit ${sha.slice(0, 8)}: ${finding}`),
  );

/**
 * The local check: the title rule refuses, as in CI. CI has no commit check, so a branch commit that breaks
 * the commit-msg hook's rules (one made on GitHub, or by Dependabot) is only a warning here.
 */
export const checkLocal = (
  title: string,
  subjects: string[],
  commits: { sha: string; message: string }[],
  prNumber?: number,
): { refused: string[]; warnings: string[] } => ({
  refused: checkLocalTitle(title, subjects, prNumber),
  warnings: checkCommits(commits),
});

/* v8 ignore next -- @preserve */
function main(): void {
  const argv = process.argv.slice(2);
  const git = (args: string[]): string =>
    execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8' });
  const localFindings = (title: string, prNumber: number | undefined): string[] => {
    const base = findBase(['origin/main', 'main'], (ref) => {
      try {
        // git's "Not a valid object name" for a missing ref is not shown: the next ref is tried.
        return execFileSync('git', ['merge-base', 'HEAD', ref], {
          cwd: repoRoot,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'ignore'],
        }).trim();
      } catch {
        return undefined;
      }
    });
    if (base === undefined) return ['no main or origin/main to compare the branch with'];
    const subjects = git(['log', '--format=%s', base]).split(/\r?\n/);
    const log = git(['log', '--no-merges', '--format=%H%x1f%B%x1e', `${base}..HEAD`]);
    for (const note of localNotes(argv, process.env, assumedPrNumber(subjects))) console.log(note);
    const { refused, warnings } = checkLocal(title, subjects, parseLog(log), prNumber);
    if (warnings.length > 0) {
      console.log(
        'pr-title: warning, not refused (CI has no commit check; the squash commit takes the title):',
      );
      for (const warning of warnings) console.log(`  - ${warning}`);
    }
    return refused;
  };
  const { local, title: given, prNumber } = parseArgs(argv, process.env);
  const eventPath = process.env['GITHUB_EVENT_PATH'];
  const title =
    given ??
    (local || eventPath === undefined
      ? undefined
      : titleFromEvent(readFileSync(eventPath, 'utf8')));
  if (title === undefined) {
    console.error(
      local
        ? `pr-title: no title. Give the pull request's title before gh pr create: node tools/ci/pr-title.ts --local "<title>", or set PR_TITLE for pnpm verify (PowerShell: $env:PR_TITLE = '<title>')`
        : 'pr-title: no title (set PR_TITLE, or run on a pull_request event)',
    );
    process.exit(2);
  }
  const findings = local ? localFindings(title, prNumber) : checkPrTitle(title, prNumber);
  if (findings.length > 0) {
    console.error('pr-title: refused (design 09 §2.8: the PR title is the squash subject)');
    for (const finding of findings) console.error(`  - ${finding}`);
    process.exit(1);
  }
  console.log(`pr-title: OK (${title})`);
}

/* v8 ignore next -- @preserve */
if (import.meta.main) main();
