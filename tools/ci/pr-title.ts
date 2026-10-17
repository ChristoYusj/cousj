// The PR-title check (design 09 §2.8): the title becomes the squash subject on `main`, so it must itself be
// a valid Conventional Commit header with the CoUSJ types and scopes, at most 72 characters, counting the
// " (#N)" GitHub appends to the squash subject when the PR number is known. The footer rules stay with
// the commits. The workflow passes the live title in PR_TITLE (fetched with gh, so a
// re-run sees an edited title); the event payload is the fallback. No `${{ }}` reaches a shell.
// Usage: PR_TITLE="…" PR_NUMBER=n node tools/ci/pr-title.ts
import { readFileSync } from 'node:fs';
import { checkHeader } from '../checks/commit-msg.ts';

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

/* v8 ignore next -- @preserve */
function main(): void {
  const eventPath = process.env['GITHUB_EVENT_PATH'];
  const title =
    process.env['PR_TITLE'] ??
    (eventPath === undefined ? undefined : titleFromEvent(readFileSync(eventPath, 'utf8')));
  if (title === undefined) {
    console.error('pr-title: no title (set PR_TITLE, or run on a pull_request event)');
    process.exit(2);
  }
  const number = Number(process.env['PR_NUMBER']);
  const findings = checkPrTitle(title, Number.isInteger(number) && number > 0 ? number : undefined);
  if (findings.length > 0) {
    console.error('pr-title: refused (design 09 §2.8: the PR title is the squash subject)');
    for (const finding of findings) console.error(`  - ${finding}`);
    process.exit(1);
  }
  console.log(`pr-title: OK (${title})`);
}

/* v8 ignore next -- @preserve */
if (import.meta.main) main();
