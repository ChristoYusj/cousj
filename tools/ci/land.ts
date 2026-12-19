// The cloud merge path (land.yml; the student's fallback of Mon 14 Dec 2026): GitHub's GraphQL API, which
// `gh pr merge` needs, is refused from the cloud sessions, so the lander's comment `/land <head SHA>` asks this
// workflow to squash-merge the pull request (or, with a merge queue on main, to enqueue it). The lander is the
// student's account only (LANDER): OWNER on the personal repository, MEMBER on an organisation's; "owner" below
// means that account. It runs main's copy of this script, never the pull request's code,
// and reads GitHub's REST API only. It lets the merge step go on only when every guard holds on that exact head
// commit: the pull request is open, ready and based on main, its head branch is in this repository and no bot
// opened it (a Dependabot PR, or one another account can push to, is merged by hand), and its head is still the
// commented SHA (the head the critique ran on); the newest pr-checks run of this pull request on that SHA has completed with ci-ok green,
// and no run on it is still going (S0-148); with the `e2e` label, the newest e2e-smoke check run of GitHub
// Actions is green for each check of that name (its own job, or each `e2e-smoke / <job>` of a called workflow); the newest labeler run
// on it has passed, so the labels read are final; with `ios-lane` (the Codemagic lane reports to no GitHub check), an owner comment line
// says `ios-lane: green` with the SHA. On every pull request (CLAUDE.md, Landing a pull request): an `Author:` line, in
// the owner's description or an owner comment, names the one model that wrote it (Opus, Sonnet or Haiku: its first model
// name), and an owner comment line `Critique: <the other model>, clean, on head <the exact 40-character SHA>` records
// the clean critique of that head (the FIRST SHA of the line is the head it reviewed; a line that tells of a carry-over
// does not count). A critique of an older head counts only through its own owner comment line `carry-over: <merge of
// main | rename | comment-only> diff since <the reviewed SHA>` (kinds joinable with " + "), and only when this script
// has checked that diff with GitHub's compare API (`verifyCarryOver`); any other change since the reviewed head needs a new critique. An owner Critique line on that head that does not say clean refuses it. With
// `security-critical`, the description or an owner comment also has a `Round 2` line and a `/security-review` line
// (the review record). Text inside <!-- --> (the template's guidance) is never a record. Otherwise it comments the
// reasons and nothing is merged. The ruleset on main still
// applies to the merge itself (ci-ok required, up to date, resolved threads), and the merge step passes
// --match-head-commit, so a push after these checks makes GitHub refuse it.
// Imports node: modules only: the land job installs nothing (as ci-ok's).
// Usage (the land job's env): COMMENT_BODY AUTHOR_ASSOCIATION COMMENT_LOGIN COMMENT_USER_ID PR_NUMBER GH_REPO RUN_URL GH_TOKEN GITHUB_OUTPUT
//   node tools/ci/land.ts
import { appendFileSync } from 'node:fs';

/**
 * The one account that may land, and whose records count: the student's (the student, Wed 16 Dec 2026). GitHub
 * calls it OWNER on the personal repository and MEMBER on an organisation's, so both count, but only with this
 * login and this account id: a login can be renamed and taken by someone else, the id never passes to another
 * account. Every other member, collaborator or contributor counts for nothing. land.yml's `if` repeats both.
 */
export const LANDER = { login: 'ChristoYusj', id: 232510318 } as const;

/** Who wrote a comment or opened a pull request: the allowlisted lander, as OWNER or MEMBER, or not. */
export const isLander = (who: { association: string; login: string; userId: number }): boolean =>
  (who.association === 'OWNER' || who.association === 'MEMBER') &&
  who.login === LANDER.login &&
  who.userId === LANDER.id;

// The first line exactly, then a line break or the end: the cloud's GitHub tooling appends a footer to every
// comment it posts, so what follows the first line is ignored (no `m` flag: `^` is the start of the comment).
const COMMAND = /^\/land ([0-9a-f]{40})(?:\r?\n|$)/;

/** The head SHA of a comment whose first line is exactly `/land <40-hex SHA>`, or nothing. */
export const parseCommand = (body: string): string | undefined => COMMAND.exec(body)?.[1];

export interface Run {
  id: number;
  status: string;
  conclusion: string | null;
  createdAt: string;
}

export interface Facts {
  number: number;
  pr: {
    state: string;
    draft: boolean;
    merged: boolean;
    base: string;
    head: string;
    labels: string[];
    /** The head branch lives in this repository (not a fork, which another account can push to). */
    sameRepo: boolean;
    /** A bot opened it (Dependabot and the like): never landed this way (CLAUDE.md's merge rule). */
    bot: boolean;
    /** Who opened it (association, login, account id): its description counts as a record only for the lander. */
    association: string;
    login: string;
    userId: number;
    /** The description ('' when it has none). */
    body: string;
  };
  /** This pull request's pr-checks runs on the commented SHA. */
  runs: Run[];
  /** This pull request's labeler runs on the commented SHA: the labels count once the newest has passed. */
  labeler: Run[];
  /** The ci-ok job of the newest of those runs. */
  ciOk: { status: string; conclusion: string | null } | undefined;
  /** The e2e-smoke check runs of GitHub Actions on the commented SHA (`e2e-smoke / <job>` when it calls a workflow). */
  e2e: { id: number; name: string; status: string; conclusion: string | null }[];
  /** What the lander found when it checked each carry-over line of its comments against the landed head. */
  carryOvers: CarryCheck[];
  /** The comments, with their author: only the lander's count as records. */
  comments: { association: string; login: string; userId: number; body: string }[];
}

/** The newest run, by creation time, then by id. */
export const newest = (runs: Run[]): Run | undefined =>
  [...runs].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id)[0];

/** The text without its HTML comments; an unclosed one runs to the end. No regex literal: Semgrep's TypeScript
 * parser reads `<!--` in one as an HTML-like comment and refuses the file. */
function withoutComments(text: string): string {
  let out = '';
  let from = 0;
  for (;;) {
    const start = text.indexOf('<!--', from);
    if (start < 0) return out + text.slice(from);
    out += text.slice(from, start);
    const end = text.indexOf('-->', start + 4);
    if (end < 0) return out;
    from = end + 3;
  }
}

/** The lines of a record, without the HTML comments (the template's guidance is no record). */
const recordLines = (text: string): string[] => withoutComments(text).split(/\r?\n/);

/** The lines of the lander's description and comments ("owner" below); with `commentsOnly`, the comments' alone. */
function ownerLines(facts: Facts, commentsOnly = false): string[] {
  const texts = facts.comments.filter(isLander).map((comment) => comment.body);
  if (!commentsOnly && isLander(facts.pr)) texts.unshift(facts.pr.body);
  return texts.flatMap(recordLines);
}

/** The rest of a `Label:` line (`- Label (note):`, `**Label:**` and `**Label**:` too), or nothing. */
const labelled = (line: string, label: string): string | undefined =>
  new RegExp(
    `^\\s*(?:[-*+]\\s+)?(?:\\*\\*|__)?${label}(?:\\s*\\([^)]*\\))?(?:\\*\\*|__)?\\s*:(?:\\*\\*|__)?\\s*(.*)$`,
    'i',
  ).exec(line)?.[1];

/** What a carry-over line may say changed between the reviewed head and the landed one. */
export const CARRY_KINDS = ['comment-only', 'merge of main', 'rename'] as const;
export type CarryKind = (typeof CARRY_KINDS)[number];

/** A carry-over line and what the lander found when it checked its diff (`verifyCarryOver`). */
export interface CarryCheck {
  since: string;
  kinds: string[];
  ok: boolean;
  why?: string;
}

const KIND = 'comment-only|merge of main|rename';
// The whole line, exactly: `carry-over: <kind>[ + <kind>] diff since <40-hex SHA>`, an optional bullet or bold label
// and an optional full stop. Nothing else on the line: the landed head is the one the lander is asked to land.
const CARRY_LINE = new RegExp(
  `^\\s*(?:[-*+]\\s+)?(?:\\*\\*|__)?[Cc]arry-over(?:\\*\\*|__)?\\s*:(?:\\*\\*|__)?\\s+((?:${KIND})(?: \\+ (?:${KIND}))*) diff since ([0-9a-f]{40})\\s*\\.?\\s*$`,
);

/** The kinds, sorted, as one key. */
export const carryKey = (since: string, kinds: readonly string[]): string =>
  `${since}|${[...kinds].sort().join('+')}`;

/** The carry-over lines of a record, once each. */
export function parseCarryOvers(lines: string[]): { since: string; kinds: CarryKind[] }[] {
  const seen = new Map<string, { since: string; kinds: CarryKind[] }>();
  for (const line of lines) {
    const match = CARRY_LINE.exec(line);
    if (match === null) continue;
    const kinds = [...new Set((match[1] ?? '').split(' + '))].sort() as CarryKind[];
    const since = match[2] ?? '';
    seen.set(carryKey(since, kinds), { since, kinds });
  }
  return [...seen.values()];
}

/**
 * Every commit id a text names, in order: a full SHA (40 to 64 hex characters, either case) or a short one (7 to 39 hex
 * characters holding a digit, so a word such as "defaced" is none). The first is the head a Critique line reviewed, and
 * only a full lower-case one equal to the landed head counts as that: a short or upper-case id before it is the head
 * the critic really looked at (#367).
 */
const shasOf = (text: string): string[] =>
  text.match(
    /(?<![0-9A-Za-z_])(?:[0-9a-f]{40,64}|(?=[0-9a-f]*\d)[0-9a-f]{7,39})(?![0-9A-Za-z_])/gi,
  ) ?? [];

/** A Critique line that tells of a carry-over: that is a line of its own, never part of a Critique line. */
const CARRY_WORDS = /carry[\s-]*over|carried[\s-]+over/i;

/**
 * The first model a text names, lower case, or nothing. Opus, Sonnet and Haiku may write (the student allowed Haiku
 * for mechanical work, Thu 17 Dec 2026); only Opus and Sonnet may critique (CRITICS), and never the author's own work.
 */
const modelOf = (text: string): string | undefined =>
  /\b(opus|sonnet|haiku)\b/i.exec(text)?.[1]?.toLowerCase();

/**
 * The writers an Author line names: every model it names, once ("Author: Sonnet draft, rebuilt by Opus" has two
 * writers). Each writer's commits need a clean critique by another model (`critiqueReasons`); a Haiku writer named
 * with another model stays refused outright.
 */
const writersOf = (text: string): string[] => [
  ...new Set([...text.toLowerCase().matchAll(/\b(opus|sonnet|haiku)\b/g)].map((m) => m[1] ?? '')),
];

/** The models whose critique counts: Haiku writes mechanical work but never critiques anything. */
const CRITICS: readonly string[] = ['opus', 'sonnet'];

/** The record guards of every pull request: the Author line, and the other model's clean critique of the head. */
function critiqueReasons(sha: string, facts: Facts): string[] {
  const reasons: string[] = [];
  const authorLines = ownerLines(facts)
    .map((line) => labelled(line, 'Author'))
    .map((rest) => (rest === undefined ? [] : writersOf(rest)))
    .filter((writers) => writers.length > 0);
  const authors = new Set(authorLines.flat());
  // Refused as before (only the student may loosen it): a Haiku author with another model, and separate Author lines
  // that name different models. Several models count as a rebuild only inside ONE Author line, never Haiku with another.
  const haikuMixed = authors.size > 1 && (authors.has('haiku') || authorLines.length > 1);
  if (authors.size === 0) {
    reasons.push(
      'no Author line names the model that wrote the change: add an owner comment line "Author: Opus", "Author: Sonnet" or "Author: Haiku"',
    );
  } else if (haikuMixed) {
    reasons.push(
      `the Author lines name more than one writer (${[...authors].sort().join(', ')}): name the one model that wrote the change`,
    );
  }

  // A Critique line is about the FIRST SHA it names: the head it reviewed (#367 landed on a critique of an older head
  // because the landed head's SHA stood later in the same line). It counts for the landed head when that SHA is the
  // landed head, with no carry-over told in it; or through its own verified `carry-over:` line (see `verifyCarryOver`).
  const critiques = ownerLines(facts, true)
    .map((line) => labelled(line, 'Critique'))
    .filter((rest): rest is string => rest !== undefined)
    .map((rest) => ({ rest, shas: shasOf(rest) }))
    .filter((line) => line.shas.length > 0);
  const onHead = critiques.filter((line) => line.shas[0] === sha);
  const misplaced = critiques.filter((line) => line.shas[0] !== sha && line.shas.includes(sha));
  // The verdict is a comma- or semicolon-separated field that starts with "clean"; a field that negates "clean" (not,
  // no longer, never, n't, "clean: no") or hedges it (clean but, except, unless, however, not) makes the line not
  // clean (rounds 1 and 2). Fields are read up to 500 characters, so a long owner line stays linear.
  const fields = (rest: string): string[] =>
    rest.split(/[,;]/).map((field) => field.trim().slice(0, 500));
  const negated =
    /\b(?:not|never|no\s+longer|\w+n['’]t)\b[\s\w-]*\bclean\b|\bclean\s*[:?]\s*no\s*$/i;
  const hedged = /^clean\b.*\b(?:not|but|except|unless|however)\b/i;
  const clean = (rest: string): boolean =>
    fields(rest).some((field) => /^clean\b/i.test(field)) &&
    !fields(rest).some((field) => negated.test(field) || hedged.test(field));
  // Any line that names the landed head, first or later (a targeted check written as a range), must say clean.
  // A short or upper-case id of the head names it too: a not-clean line that does so refuses the head.
  const names = (line: { shas: string[] }, head: string): boolean =>
    line.shas.some((id) => id.length <= 40 && head.startsWith(id.toLowerCase()));
  if (
    critiques.some((line) => (line.shas.includes(sha) || names(line, sha)) && !clean(line.rest))
  ) {
    reasons.push(
      `an owner Critique line on ${sha} does not say clean: land only a head with no open high or medium finding`,
    );
  }
  const plain = onHead.filter((line) => !CARRY_WORDS.test(line.rest));
  // A carry-over line the lander verified: the critiques of its reviewed head count for this one.
  const carries = parseCarryOvers(ownerLines(facts, true)).map((carry) => ({
    ...carry,
    check: facts.carryOvers.find(
      (found) => carryKey(found.since, found.kinds) === carryKey(carry.since, carry.kinds),
    ),
  }));
  const carried = critiques.filter((line) =>
    carries.some((carry) => carry.check?.ok === true && carry.since === line.shas[0]),
  );
  // The carried head is held to the same verdict as the landed one: any line that names it (first or later, short or
  // upper-case id) and is not clean refuses the carry-over.
  for (const since of new Set(carried.map((line) => line.shas[0]))) {
    if (
      since !== undefined &&
      critiques.some(
        (line) => (line.shas.includes(since) || names(line, since)) && !clean(line.rest),
      )
    ) {
      reasons.push(
        `an owner Critique line on ${since} (carried over) does not say clean: land only a head with no open high or medium finding`,
      );
    }
  }
  // The critics that say clean on this head; a writer is covered by any of them but itself.
  const critics = new Set(
    [...plain, ...carried]
      .filter((line) => clean(line.rest))
      .map((line) => modelOf(line.rest))
      .filter((critic): critic is string => critic !== undefined && CRITICS.includes(critic)),
  );
  const covered = (writer: string): boolean => [...critics].some((critic) => critic !== writer);
  const coverageStart = reasons.length;
  const writers = [...authors].sort();
  const [only] = writers;
  if (only !== undefined && writers.length === 1) {
    if (!covered(only)) {
      reasons.push(
        `no owner comment line "Critique: <model>, clean, on head ${sha}" by a model other than the author (${only})`,
      );
    }
  } else if (writers.length === 0 || haikuMixed) {
    reasons.push(
      `no owner comment line "Critique: <model>, clean, on head ${sha}" by a model other than the author`,
    );
  } else {
    for (const writer of writers.filter((w) => !covered(w))) {
      const name = `${writer.charAt(0).toUpperCase()}${writer.slice(1)}`;
      reasons.push(`no clean critique of ${name}'s commits by another model on ${sha}`);
    }
  }
  if (reasons.length > coverageStart) {
    // Why a line that looked like a record did not count (said only when the head is not covered without it).
    const form = '"carry-over: <merge of main | rename | comment-only> diff since <reviewed SHA>"';
    if (misplaced.length > 0) {
      reasons.push(
        `an owner Critique line names ${sha} but not as the head it reviewed (the first SHA in the line): record a carry-over as its own line, ${form}`,
      );
    }
    if (onHead.some((line) => CARRY_WORDS.test(line.rest))) {
      reasons.push(
        `an owner Critique line on ${sha} also describes a carry-over: a Critique line names the head it reviewed, and a carry-over is its own line, ${form}`,
      );
    }
    for (const carry of carries) {
      if (carry.check?.ok === true) continue;
      if (!critiques.some((line) => clean(line.rest) && line.shas[0] === carry.since)) continue;
      reasons.push(
        `the carry-over since ${carry.since} does not hold: ${carry.check?.why ?? 'it was not checked'}`,
      );
    }
  }
  return reasons;
}

/** True when a comment of the lander has one line holding both the marker and the SHA. */
const ownerRecord = (comments: Facts['comments'], marker: string, sha: string): boolean =>
  comments.some(
    (comment) =>
      isLander(comment) &&
      comment.body.split(/\r?\n/).some((line) => line.includes(marker) && line.includes(sha)),
  );

/** Why the pull request must not be landed on this SHA, or nothing when every guard holds. */
export function decide(sha: string, facts: Facts): string[] {
  const reasons: string[] = [];
  const { pr } = facts;
  if (pr.merged) reasons.push('the pull request is already merged');
  else if (pr.state !== 'open') reasons.push('the pull request is not open');
  if (pr.draft) reasons.push('the pull request is a draft');
  if (pr.base !== 'main') reasons.push('the pull request is not based on main');
  if (!pr.sameRepo) {
    reasons.push(
      'the head branch is not in this repository: another account can push to it, merge it by hand',
    );
  }
  if (pr.bot) reasons.push('a bot opened the pull request: merge it by hand');
  if (pr.head !== sha) {
    reasons.push(
      `the head is now ${pr.head}, not ${sha}: check and critique the new head, then land it`,
    );
  }

  const running = facts.runs.find((run) => run.status !== 'completed');
  if (facts.runs.length === 0) {
    reasons.push(`no pr-checks run of this pull request on ${sha}`);
  } else if (running !== undefined) {
    reasons.push(`a pr-checks run on ${sha} is still ${running.status}`);
  } else if (facts.ciOk === undefined) {
    reasons.push(`the newest pr-checks run on ${sha} has no ci-ok job`);
  } else if (facts.ciOk.status !== 'completed' || facts.ciOk.conclusion !== 'success') {
    reasons.push(
      `ci-ok is ${facts.ciOk.conclusion ?? facts.ciOk.status} in the newest pr-checks run on ${sha}`,
    );
  }

  const labeler = newest(facts.labeler);
  const why = ': its labels decide the guards';
  if (labeler === undefined) {
    reasons.push(`the labeler has not run on ${sha}${why}`);
  } else if (labeler.status !== 'completed') {
    reasons.push(`the labeler is still ${labeler.status} on ${sha}${why}`);
  } else if (labeler.conclusion !== 'success') {
    reasons.push(`the labeler ended ${labeler.conclusion ?? 'with no conclusion'} on ${sha}${why}`);
  }

  if (pr.labels.includes('e2e')) {
    // Each check by name (a called workflow reports one per job), its newest run by id: every one green.
    const latest = new Map<string, Facts['e2e'][number]>();
    for (const run of facts.e2e) {
      if ((latest.get(run.name)?.id ?? -1) < run.id) latest.set(run.name, run);
    }
    if (latest.size === 0) {
      reasons.push(`the e2e label needs a green e2e-smoke check on ${sha}, and none ran`);
    }
    for (const [name, run] of [...latest].sort(([a], [b]) => a.localeCompare(b))) {
      if (run.status !== 'completed' || run.conclusion !== 'success') {
        reasons.push(`${name} is ${run.conclusion ?? run.status} in its newest run on ${sha}`);
      }
    }
  }
  if (pr.labels.includes('ios-lane') && !ownerRecord(facts.comments, 'ios-lane: green', sha)) {
    reasons.push(
      `the ios-lane label needs an owner comment line with "ios-lane: green" and ${sha}`,
    );
  }
  reasons.push(...critiqueReasons(sha, facts));
  if (pr.labels.includes('security-critical')) {
    const lines = ownerLines(facts);
    const marker = /^\s*(?:[-*+]\s+)?(?:\*\*|__)?(?:round[\s-]*2|rounds\s+1\s*(?:and|&|,)\s*2)\b/i;
    if (!lines.some((line) => marker.test(line))) {
      reasons.push(
        'the security-critical label needs a "Round 2" line in the description or an owner comment (the second review round)',
      );
    }
    if (!lines.some((line) => line.includes('/security-review'))) {
      reasons.push(
        'the security-critical label needs a "/security-review" line in the description or an owner comment',
      );
    }
  }
  return reasons;
}

/** One GitHub REST call: GET returns the parsed body; a write sends `body` as JSON. */
export type Api = (method: string, path: string, body?: unknown) => Promise<unknown>;

interface ApiPull {
  state: string;
  draft: boolean;
  merged: boolean;
  base: { ref: string; repo: { full_name: string } };
  head: { sha: string; repo: { full_name: string } | null };
  labels: { name: string }[];
  user: { login: string; id: number; type: string };
  author_association: string;
  body: string | null;
}

interface ApiRun {
  id: number;
  status: string;
  conclusion: string | null;
  created_at: string;
  pull_requests: { number: number }[];
}

interface ApiCheckRun {
  id: number;
  name: string;
  status: string;
  conclusion: string | null;
  app: { slug: string } | null;
}

interface ApiFile {
  filename: string;
  previous_filename?: string;
  status: string;
  additions: number;
  deletions: number;
  changes: number;
  patch?: string;
}

interface Comparison {
  status: string;
  commits: { sha: string; parents: { sha: string }[] }[];
  files: ApiFile[];
  /** More than the pages hold (GitHub lists at most 300 files and 250 commits): nothing can be said of the range. */
  truncated: boolean;
}

/**
 * The commits and files from `base` to `head` (GitHub's compare API, up to four pages of 100). GitHub lists at most
 * 300 files for a comparison and may repeat the file list on every page, so files are read once by name, a page that
 * adds nothing ends the read, and 300 files or fewer commits than `total_commits` count as truncated.
 */
async function compare(api: Api, repo: string, base: string, head: string): Promise<Comparison> {
  const commits = new Map<string, Comparison['commits'][number]>();
  const files = new Map<string, ApiFile>();
  let status = '';
  let total = 0;
  for (let page = 1; page <= 4; page += 1) {
    const got = (await api(
      'GET',
      `/repos/${repo}/compare/${base}...${head}?per_page=100&page=${String(page)}`,
    )) as { status: string; total_commits: number } & Partial<
      Pick<Comparison, 'commits' | 'files'>
    >;
    // An answer without the file list or the commit count is not a diff we can read: it must not pass as an empty one.
    if (
      typeof got.total_commits !== 'number' ||
      (page === 1 && got.status !== 'identical' && !Array.isArray(got.files))
    ) {
      throw new Error('GitHub answered a comparison without its files or its commit count');
    }
    status = got.status;
    total = got.total_commits;
    const before = commits.size + files.size;
    for (const commit of got.commits ?? []) commits.set(commit.sha, commit);
    for (const file of got.files ?? []) files.set(file.filename, file);
    const full = (got.commits ?? []).length >= 100 || (got.files ?? []).length >= 100;
    if (!full || commits.size + files.size === before || files.size >= 300) break;
  }
  return {
    status,
    commits: [...commits.values()],
    files: [...files.values()],
    truncated: files.size >= 300 || commits.size < total,
  };
}

/** A file name as the refusal comment may repeat it: no markup, no line break. */
const plainName = (name: string): string => `\`${name.replace(/[^\w./-]/g, '?').slice(0, 120)}\``;

// A rule file or a place that changes what a check or a hook does is always critical: never carried over.
const RULE_PATHS = [
  /^CLAUDE\.md$/i,
  /^CONTRIBUTING\.md$/i,
  /^docs\/(?:design|concept|presentation|runbooks)\//i,
  /^\.(?:github|claude|githooks|husky)\//i,
];
// The Markdown of design 09's "small" review tier: the root README and CHANGELOG, `evidence/` and `docs/`. A README in
// a security-critical folder, SECURITY.md, the demo script (the student's acceptance spec) and the runbooks (commands
// run on the staging host) are not in it.
const SMALL_DOCS = /^(?:README\.md|CHANGELOG\.md|evidence\/.+\.md|docs\/.+\.md)$/;

/**
 * Whether a changed file is a Markdown file that is not a rule file: its text changes nothing a check or the app reads
 * (any change of a rule file, a workflow or a hook is critical whatever it says). Comment lines of code (TypeScript,
 * JavaScript, SQL) are NOT read as comment-only: whether a whole-line comment is one depends on the whole file (a
 * template literal, a block comment, JSX text, an escaped string, a dollar-quoted body), and four review rounds found
 * a way past each reading short of a real parser. A change of code comments gets its own critique, a small one.
 */
function commentOnly(file: ApiFile): boolean {
  if (file.status !== 'modified') return false;
  if (RULE_PATHS.some((rule) => rule.test(file.filename))) return false;
  return SMALL_DOCS.test(file.filename);
}

const MIGRATION = /^supabase\/migrations\/\d{14}_([\w.-]+\.sql)$/;

/**
 * The migrations of a commit in the order `supabase` runs them, each as its name without the version and its blob id:
 * two migrations of one slug can swap places, and a file Git treats as binary reports 0 changes whatever it says.
 */
async function migrationOrder(
  api: Api,
  repo: string,
  ref: string,
  skip: ReadonlySet<string>,
): Promise<string[] | undefined> {
  const listed = (await api('GET', `/repos/${repo}/contents/supabase/migrations?ref=${ref}`)) as {
    name: string;
    sha: string;
  }[];
  if (!Array.isArray(listed) || listed.length >= 1000) return undefined;
  return listed
    .filter((entry) => /^\d{14}_.+\.sql$/.test(entry.name) && !skip.has(entry.name))
    .sort((a, b) => (a.name < b.name ? -1 : 1))
    .map((entry) => `${entry.name.slice(15)}:${entry.sha}`);
}

/** A migration renamed to another version with the file unchanged (git's 100% similarity). */
function migrationRename(file: ApiFile): boolean {
  if (file.status !== 'renamed' || file.previous_filename === undefined) return false;
  if (file.changes !== 0 || file.additions !== 0 || file.deletions !== 0) return false;
  const to = MIGRATION.exec(file.filename)?.[1];
  return to !== undefined && to === MIGRATION.exec(file.previous_filename)?.[1];
}

/**
 * Whether the diff from the head a critique reviewed (`since`) to the landed head is only what a carry-over line says
 * (`CARRY_KINDS`), by GitHub's compare API. Every changed file must be one of the listed kinds:
 * - comment-only: a Markdown file that is not a rule file (`commentOnly`);
 * - rename: a migration renamed to another version, file unchanged, the order the migrations run in unchanged;
 * - merge of main: the range holds merge commits that each merge main (their main commits on one line), every file main
 *   brought is in the range, and every file of the range is main's version of it (the branch's own work does not list
 *   it). A file both sides changed, a hand fix, a change of main's that the merge dropped, and a branch file that is
 *   main's again are all refused and get their own critique.
 * A range with a merge commit that is not a merge of main is refused.
 * A range it cannot read in full (over 300 files) or a reviewed head that is no ancestor is refused.
 */
export async function verifyCarryOver(
  api: Api,
  repo: string,
  since: string,
  head: string,
  kinds: readonly CarryKind[],
): Promise<{ ok: boolean; why?: string }> {
  const range = await compare(api, repo, since, head);
  if (range.status === 'identical') return { ok: true };
  if (range.status !== 'ahead') {
    return { ok: false, why: 'the reviewed head is not an ancestor of the landed head' };
  }
  if (range.truncated) return { ok: false, why: 'the diff is too large to check' };

  // A merge commit changes what lands without showing in the file list (`-s ours` keeps one side's tree): only the
  // kind `merge of main`, checked below, may carry one.
  if (
    !kinds.includes('merge of main') &&
    range.commits.some((commit) => commit.parents.length > 1)
  ) {
    return {
      ok: false,
      why: 'the range holds a merge commit: a carry-over of one says "merge of main"',
    };
  }
  // `merge of main`: why a file of the range is not just what main brought (nothing when it is).
  let notMains: ((file: ApiFile) => string | undefined) | undefined;
  let kept: string | undefined; // a file main brought that the head does not hold as main has it
  const broughtMigrations = new Set<string>(); // the migrations main brought: not the branch's, left out of the order check
  if (kinds.includes('merge of main')) {
    const merges = range.commits.filter((commit) => commit.parents.length >= 2);
    if (merges.length === 0) return { ok: false, why: 'the range holds no merge commit' };
    // Main's tip by its branch (a bare `main` in a compare can name a tag of that name: git prefers tags).
    const tip = (
      (await api('GET', `/repos/${repo}/branches/main`)) as { commit?: { sha?: string } }
    ).commit?.sha;
    if (tip === undefined || !/^[0-9a-f]{40}$/.test(tip)) {
      return { ok: false, why: "main's tip could not be read" };
    }
    for (const merge of merges) {
      const [, other] = merge.parents;
      if (merge.parents.length !== 2 || other === undefined) {
        return { ok: false, why: 'a merge commit in the range has more than two parents' };
      }
      const onMain = (await api(
        'GET',
        `/repos/${repo}/compare/${tip}...${other.sha}?per_page=1&page=1`,
      )) as { status: string };
      if (onMain.status !== 'behind' && onMain.status !== 'identical') {
        return { ok: false, why: 'a merge commit in the range does not merge main' };
      }
    }
    // The newest main commit any merge took: the list order says nothing (a later merge of an older main commit would
    // hide a change of the newest one that an earlier merge dropped), so every merged main commit must be on one line.
    let lastMain = merges[0]?.parents[1]?.sha ?? '';
    for (const merge of merges) {
      const next = merge.parents[1]?.sha ?? '';
      if (next === lastMain) continue;
      const order = (await api(
        'GET',
        `/repos/${repo}/compare/${lastMain}...${next}?per_page=1&page=1`,
      )) as { status: string };
      if (order.status === 'ahead') lastMain = next;
      else if (order.status !== 'behind' && order.status !== 'identical') {
        return {
          ok: false,
          why: 'the merge commits in the range merge main commits that are not in one line',
        };
      }
    }
    // What the landed head holds that main's last merged commit does not (the branch's own work), what the reviewed
    // head holds that it does not (work a later commit may have reverted), and what main brought since the branch left it.
    const [own, reviewed, brought] = [
      await compare(api, repo, lastMain, head),
      await compare(api, repo, lastMain, since),
      await compare(api, repo, since, lastMain),
    ];
    if (own.truncated || reviewed.truncated || brought.truncated) {
      return { ok: false, why: 'the diff is too large to check' };
    }
    const idsOf = (file: ApiFile): string[] => [
      file.filename,
      ...(file.previous_filename ? [file.previous_filename] : []),
    ];
    const [ownNames, reviewedNames] = [own, reviewed].map((c) => new Set(c.files.flatMap(idsOf)));
    // Every file main brought must be in the range (a merge that kept the branch's side of it, `-s ours`, drops it).
    const inRange = new Set(range.files.flatMap(idsOf));
    const dropped = brought.files.find((file) => !idsOf(file).some((id) => inRange.has(id)));
    if (dropped !== undefined) {
      return {
        ok: false,
        why: `${plainName(dropped.filename)} came from main and is not in the merge: a hand-fixed merge needs its own critique`,
      };
    }
    // The head must hold main's version at EVERY name of a file main brought (a renamed file dropped, or kept under its
    // old name too).
    const differing = brought.files.find((file) => idsOf(file).some((id) => ownNames?.has(id)));
    if (differing !== undefined) kept = plainName(differing.filename);
    for (const file of brought.files) {
      if (MIGRATION.test(file.filename))
        broughtMigrations.add(file.filename.split('/').pop() ?? '');
    }
    // A file both sides changed is a merge result neither side holds: it cannot be told from a hand fix here.
    notMains = (file) => {
      const ids = idsOf(file);
      if (ids.some((id) => ownNames?.has(id))) return 'holds changes main does not make';
      return ids.some((id) => reviewedNames?.has(id))
        ? "was changed on the branch and is main's again"
        : undefined;
    };
  }

  let renamed = false;
  for (const file of range.files) {
    if (kinds.includes('comment-only') && commentOnly(file)) continue;
    if (kinds.includes('rename') && migrationRename(file)) {
      renamed = true;
      continue;
    }
    const name = plainName(file.filename);
    const notMain = notMains?.(file);
    if (notMains !== undefined) {
      if (notMain === undefined) continue;
      return { ok: false, why: `${name} ${notMain}: a hand-fixed merge needs its own critique` };
    }
    const what = kinds.length === 1 && kinds[0] === 'comment-only' ? 'comments' : 'what it says';
    return { ok: false, why: `${name} changes more than ${what}` };
  }
  if (kept !== undefined) {
    return {
      ok: false,
      why: `${kept} came from main and the head does not hold it as main has it`,
    };
  }
  if (renamed) {
    // `supabase` runs migrations in version order: a rename that moves one past another changes what the database ends
    // up as, with every file unchanged. The order of the names must be the same before and after.
    const [before, after] = [
      await migrationOrder(api, repo, since, broughtMigrations),
      await migrationOrder(api, repo, head, broughtMigrations),
    ];
    if (before === undefined || after === undefined || before.join('\n') !== after.join('\n')) {
      return { ok: false, why: 'a migration rename changes the order the migrations run in' };
    }
  }
  return { ok: true };
}

/** Everything the guards read, from the REST API (GraphQL is refused from the cloud sessions). */
async function gather(api: Api, repo: string, number: number, sha: string): Promise<Facts> {
  // This pull request's runs of one workflow on the SHA (a fork's runs name no pull request: none count).
  const runsOf = async (workflow: string): Promise<Run[]> => {
    const listed = (await api(
      'GET',
      `/repos/${repo}/actions/workflows/${workflow}/runs?head_sha=${sha}&event=pull_request&per_page=100`,
    )) as { workflow_runs: ApiRun[] };
    return listed.workflow_runs
      .filter((run) => run.pull_requests.some((pr) => pr.number === number))
      .map((run) => ({
        id: run.id,
        status: run.status,
        conclusion: run.conclusion,
        createdAt: run.created_at,
      }));
  };
  // The labeler first, then the labels: a label it added before it finished is read.
  const labeler = await runsOf('labeler.yml');
  const pull = (await api('GET', `/repos/${repo}/pulls/${String(number)}`)) as ApiPull;
  const labels = pull.labels.map((label) => label.name);
  const runs = await runsOf('pr-checks.yml');
  const last = newest(runs);
  let ciOk: Facts['ciOk'];
  if (last !== undefined) {
    const { jobs } = (await api(
      'GET',
      `/repos/${repo}/actions/runs/${String(last.id)}/jobs?filter=latest&per_page=100`,
    )) as { jobs: { name: string; status: string; conclusion: string | null }[] };
    const job = jobs.find((item) => item.name === 'ci-ok');
    ciOk = job === undefined ? undefined : { status: job.status, conclusion: job.conclusion };
  }

  const e2e: Facts['e2e'] = [];
  for (let page = 1; labels.includes('e2e') && page <= 50; page += 1) {
    const { check_runs } = (await api(
      'GET',
      `/repos/${repo}/commits/${sha}/check-runs?filter=all&per_page=100&page=${String(page)}`,
    )) as { check_runs: ApiCheckRun[] };
    const smoke = check_runs
      .filter((run) => run.name === 'e2e-smoke' || run.name.startsWith('e2e-smoke / '))
      .filter((run) => run.app?.slug === 'github-actions')
      .map((run) => ({
        id: run.id,
        name: run.name,
        status: run.status,
        conclusion: run.conclusion,
      }));
    e2e.push(...smoke);
    if (check_runs.length < 100) break;
  }

  // Pages of 100 until a short page (--paginate can stop after the first page).
  const comments: Facts['comments'] = [];
  for (let page = 1; page <= 50; page += 1) {
    const batch = (await api(
      'GET',
      `/repos/${repo}/issues/${String(number)}/comments?per_page=100&page=${String(page)}`,
    )) as {
      author_association: string;
      user: { login: string; id: number } | null;
      body: string | null;
    }[];
    for (const item of batch) {
      // A deleted account's comment has no user: it is nobody's record.
      comments.push({
        association: item.author_association,
        login: item.user?.login ?? '',
        userId: item.user?.id ?? 0,
        body: item.body ?? '',
      });
    }
    if (batch.length < 100) break;
  }

  // Each carry-over line of the lander's comments, checked against the landed head (a few at most).
  const carryOvers: CarryCheck[] = [];
  const lines = comments.filter(isLander).flatMap((comment) => recordLines(comment.body));
  for (const carry of parseCarryOvers(lines)
    .filter((item) => item.since !== sha)
    .slice(-4)) {
    // A commit GitHub does not know (a typo, a force-pushed head) refuses that carry-over, not the whole run.
    const checked = await verifyCarryOver(api, repo, carry.since, sha, carry.kinds).catch(() => ({
      ok: false,
      why: 'GitHub could not compare the two heads',
    }));
    carryOvers.push({ since: carry.since, kinds: carry.kinds, ...checked });
  }

  return {
    number,
    pr: {
      state: pull.state,
      draft: pull.draft,
      merged: pull.merged,
      base: pull.base.ref,
      head: pull.head.sha,
      labels,
      sameRepo: pull.head.repo?.full_name === pull.base.repo.full_name,
      bot: pull.user.type === 'Bot' || pull.user.login.endsWith('[bot]'),
      association: pull.author_association,
      login: pull.user.login,
      userId: pull.user.id,
      body: pull.body ?? '',
    },
    runs,
    labeler,
    ciOk,
    e2e,
    carryOvers,
    comments,
  };
}

export interface LandEnv {
  COMMENT_BODY?: string | undefined;
  AUTHOR_ASSOCIATION?: string | undefined;
  COMMENT_LOGIN?: string | undefined;
  COMMENT_USER_ID?: string | undefined;
  PR_NUMBER?: string | undefined;
  GH_REPO?: string | undefined;
  RUN_URL?: string | undefined;
}

/** Checks the command and the guards; on a refusal, comments why. The caller merges on `{ sha }`. */
export async function land(
  env: LandEnv,
  api: Api,
): Promise<{ sha: string } | { refused: string[] }> {
  const number = env.PR_NUMBER ?? '';
  if (!/^[1-9]\d{0,9}$/.test(number)) throw new Error('land: PR_NUMBER is not a number');
  const repo = env.GH_REPO ?? '';
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || repo.includes('..')) {
    throw new Error('land: GH_REPO is not owner/name');
  }
  const runUrl = env.RUN_URL ?? '';
  if (!/^https:\/\/[\w./-]+$/.test(runUrl)) throw new Error('land: RUN_URL is not a run link');
  // The job's `if` already asks for the lander; this is the second lock, and it says nothing to others. The id
  // must be exactly its decimal digits, so no padded or spaced form of it passes.
  const commenter = {
    association: env.AUTHOR_ASSOCIATION ?? '',
    login: env.COMMENT_LOGIN ?? '',
    userId: env.COMMENT_USER_ID === String(LANDER.id) ? LANDER.id : 0,
  };
  if (!isLander(commenter)) {
    return {
      refused: [
        'only the allowlisted lander (the student, as repository owner or organisation member) can land a pull request',
      ],
    };
  }

  const sha = parseCommand(env.COMMENT_BODY ?? '');
  const reasons =
    sha === undefined
      ? ['the command must be exactly /land, one space and the 40-character head SHA']
      : decide(sha, await gather(api, repo, Number(number), sha));
  if (sha !== undefined && reasons.length === 0) return { sha };

  // The reasons are this script's own text; the comment never repeats what the commenter typed.
  await api('POST', `/repos/${repo}/issues/${number}/comments`, {
    body: [
      '`/land` refused, nothing was merged:',
      ...reasons.map((reason) => `- ${reason}`),
      '',
      `Run: ${runUrl}`,
    ].join('\n'),
  });
  return { refused: reasons };
}

/* v8 ignore next -- @preserve */
async function main(): Promise<void> {
  const token = process.env['GH_TOKEN'] ?? '';
  if (token === '') throw new Error('land: GH_TOKEN is not set');
  const api: Api = async (method, path, body) => {
    const response = await fetch(`https://api.github.com${path}`, {
      method,
      headers: {
        accept: 'application/vnd.github+json',
        authorization: `Bearer ${token}`,
        'x-github-api-version': '2022-11-28',
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (!response.ok) {
      throw new Error(
        `GitHub API ${method} ${path.split('?')[0] ?? ''}: ${String(response.status)}`,
      );
    }
    return (await response.json()) as unknown;
  };
  const result = await land(process.env, api);
  if ('refused' in result) {
    console.error(`land: refused\n${result.refused.map((r) => `  - ${r}`).join('\n')}`);
    // exitCode, not exit(): exiting while fetch's sockets close aborts Node on Windows (a local run).
    process.exitCode = 1;
    return;
  }
  const output = process.env['GITHUB_OUTPUT'] ?? '';
  if (output === '') throw new Error('land: GITHUB_OUTPUT is not set');
  appendFileSync(output, `sha=${result.sha}\n`);
  console.log(`land: every guard holds on ${result.sha}`);
}

/* v8 ignore next -- @preserve */
if (import.meta.main) await main();
