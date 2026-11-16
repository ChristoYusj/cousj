// The PR-title check (design 09 §2.8): the title becomes the squash subject on `main`, so it must itself be
// a valid Conventional Commit header with the CoUSJ types and scopes, at most 72 characters, counting the
// " (#N)" GitHub appends to the squash subject when the PR number is known. The footer rules stay with
// the commits. The workflow passes the live title in PR_TITLE (fetched with gh, so a
// re-run sees an edited title); the event payload is the fallback. No `${{ }}` reaches a shell.
// B02a local-ci: with --local (pnpm verify), the same rule runs before gh pr create. The number is not known
// yet, so it counts " (#999)", or as many nines as the widest number on main's history; PR_NUMBER gives the
// real one. It also checks every commit of the branch with the commit-msg hook's rules.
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
  return {
    local: argv.includes('--local'),
    title: given === undefined || given === '' ? undefined : given,
    prNumber: Number.isInteger(number) && number > 0 ? number : undefined,
  };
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

/* v8 ignore next -- @preserve */
function main(): void {
  const git = (args: string[]): string =>
    execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8' });
  const localFindings = (title: string, prNumber: number | undefined): string[] => {
    const base = ['origin/main', 'main']
      .map((ref) => {
        try {
          return git(['merge-base', 'HEAD', ref]).trim();
        } catch {
          return '';
        }
      })
      .find((sha) => sha !== '');
    if (base === undefined) return ['no main or origin/main to compare the branch with'];
    const subjects = git(['log', '--format=%s', base]).split(/\r?\n/);
    const log = git(['log', '--no-merges', '--format=%H%x1f%B%x1e', `${base}..HEAD`]);
    if (prNumber === undefined) {
      console.log(
        `pr-title: no PR number yet, so the squash subject counts " (#${String(assumedPrNumber(subjects))})" (PR_NUMBER gives the real one)`,
      );
    }
    return [...checkLocalTitle(title, subjects, prNumber), ...checkCommits(parseLog(log))];
  };
  const { local, title: given, prNumber } = parseArgs(process.argv.slice(2), process.env);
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
