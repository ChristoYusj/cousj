// The cloud merge path (land.yml; the student's fallback of Mon 14 Dec 2026): GitHub's GraphQL API, which
// `gh pr merge` needs, is refused from the cloud sessions, so the owner's comment `/land <head SHA>` asks this
// workflow to squash-merge the pull request. It runs main's copy of this script, never the pull request's code,
// and reads GitHub's REST API only. It lets the merge step go on only when every guard holds on that exact head
// commit: the pull request is open, ready and based on main, its head branch is in this repository and no bot
// opened it (a Dependabot PR, or one another account can push to, is merged by hand), and its head is still the
// commented SHA (the head the critique ran on); the newest pr-checks run of this pull request on that SHA has completed with ci-ok green,
// and no run on it is still going (S0-148); with the `e2e` label, the newest e2e-smoke check run of GitHub
// Actions is green for each check of that name (its own job, or each `e2e-smoke / <job>` of a called workflow); the newest labeler run
// on it has passed, so the labels read are final; with `ios-lane` (the Codemagic lane reports to no GitHub check), an owner comment line
// says `ios-lane: green` with the SHA; with `security-critical`, an owner comment line carries `Critique:` and
// the SHA (the review record). Otherwise it comments the reasons and nothing is merged. The ruleset on main still
// applies to the merge itself (ci-ok required, up to date, resolved threads), and the merge step passes
// --match-head-commit, so a push after these checks makes GitHub refuse it.
// Imports node: modules only: the land job installs nothing (as ci-ok's).
// Usage (the land job's env): COMMENT_BODY AUTHOR_ASSOCIATION PR_NUMBER GH_REPO RUN_URL GH_TOKEN GITHUB_OUTPUT
//   node tools/ci/land.ts
import { appendFileSync } from 'node:fs';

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
  };
  /** This pull request's pr-checks runs on the commented SHA. */
  runs: Run[];
  /** This pull request's labeler runs on the commented SHA: the labels count once the newest has passed. */
  labeler: Run[];
  /** The ci-ok job of the newest of those runs. */
  ciOk: { status: string; conclusion: string | null } | undefined;
  /** The e2e-smoke check runs of GitHub Actions on the commented SHA (`e2e-smoke / <job>` when it calls a workflow). */
  e2e: { id: number; name: string; status: string; conclusion: string | null }[];
  comments: { association: string; body: string }[];
}

/** The newest run, by creation time, then by id. */
export const newest = (runs: Run[]): Run | undefined =>
  [...runs].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id)[0];

/** True when an owner comment has one line holding both the marker and the SHA. */
const ownerRecord = (comments: Facts['comments'], marker: string, sha: string): boolean =>
  comments.some(
    (comment) =>
      comment.association === 'OWNER' &&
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
  if (pr.labels.includes('security-critical') && !ownerRecord(facts.comments, 'Critique:', sha)) {
    reasons.push(
      `the security-critical label needs an owner comment line with "Critique:" and ${sha}`,
    );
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
  user: { login: string; type: string };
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
    )) as { author_association: string; body: string | null }[];
    for (const item of batch) {
      comments.push({ association: item.author_association, body: item.body ?? '' });
    }
    if (batch.length < 100) break;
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
    },
    runs,
    labeler,
    ciOk,
    e2e,
    comments,
  };
}

export interface LandEnv {
  COMMENT_BODY?: string | undefined;
  AUTHOR_ASSOCIATION?: string | undefined;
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
  // The job's `if` already asks for the owner; this is the second lock, and it says nothing to others.
  if (env.AUTHOR_ASSOCIATION !== 'OWNER') {
    return { refused: ['only the repository owner can land a pull request'] };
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
