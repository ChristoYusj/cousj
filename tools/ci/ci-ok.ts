// The merge gate's decision (design 09 §5.2), run by the ci-ok job of pr-checks.yml, the only required check on
// main. A code event (opened, synchronize, reopened, ready_for_review, or an edit that changed the base branch)
// passes only when every job ci-ok needs succeeded in this run: GitHub counts a skipped required check as a
// success, so a skipped job fails here. CI minutes (Wed 9 Dec 2026): an edit of the title or the description
// alone skips the heavy jobs, so this run proves nothing about the code. It then passes only when the same head
// commit already passed each job in an earlier run of this workflow: for each job, the newest earlier run that
// did not skip it must have completed with success. A draft never passes.
// Wed 16 Dec 2026 (#300): an edit made while the code run on the same head is still going (or before GitHub lists
// it) no longer fails at once. Its run's check suite is the newest on the head, so GitHub reads its ci-ok, not the
// code run's: a red ci-ok there held #300 out of the queue after the code run went green. settle() now waits for
// that code run (POLL_MS apart, up to RUNNING_LIMIT_MS, or MISSING_LIMIT_MS while no run of the head shows) and
// then decides on it as above. The wait never passes anything decide() would refuse: at a limit it decides on what
// it read, which still fails while a job is unfinished or missing. The title is checked before this script, by tools/ci/pr-title.ts, on every pull request event.
// The merge queue (Wed 16 Dec 2026): on a merge group (event merge_group) the commit is new, built by the queue from
// main, the PRs ahead of it and this PR, so no earlier run can stand for it: every job ci-ok needs must succeed in
// this run, whatever the action or the draft flag. Any other event fails.
// Imports node: modules only: the ci-ok job installs nothing (tools/ci/gate-wiring.test.ts).
// Usage (the ci-ok job's env): RESULTS EVENT ACTION BASE_CHANGED DRAFT HEAD_SHA RUN_ID GH_TOKEN GH_REPO
//   (DRAFT, BASE_CHANGED, RUN_ID and GH_TOKEN are read on a pull request only) node tools/ci/ci-ok.ts

export interface PriorJob {
  name: string;
  status: string;
  conclusion: string | null;
  startedAt: string;
}

/** True for an edit of the title or the description that left the base branch as it was. */
export const editOnly = (action: string, baseChanged: boolean): boolean =>
  action === 'edited' && !baseChanged;

export interface DecideInput {
  event: string;
  draft: boolean;
  action: string;
  baseChanged: boolean;
  needs: Record<string, { result: string }>;
  prior: PriorJob[];
}

/** Why ci-ok fails, or nothing when it passes. */
export function decide(input: DecideInput): string[] {
  const group = input.event === 'merge_group';
  if (!group && input.event !== 'pull_request') {
    return [`ci-ok decides pull_request and merge_group events only, not "${input.event}"`];
  }
  if (!group && input.draft) {
    return ['the pull request is a draft: no check counts until it is ready for review'];
  }
  const names = Object.keys(input.needs);
  if (names.length === 0) return ['ci-ok needs no job: nothing was checked'];
  const edit = !group && editOnly(input.action, input.baseChanged);
  const problems: string[] = [];
  for (const name of names) {
    const result = input.needs[name]?.result ?? 'missing';
    if (result === 'success') continue;
    if (!edit || result !== 'skipped') {
      problems.push(`${name}: ${result} in this run`);
      continue;
    }
    const newest = input.prior
      .filter((job) => job.name === name && job.conclusion !== 'skipped')
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
    if (newest === undefined) {
      problems.push(`${name}: no earlier run on this head commit`);
    } else if (newest.status !== 'completed') {
      problems.push(
        `${name}: still ${newest.status} in the newest earlier run on this head commit`,
      );
    } else if (newest.conclusion !== 'success') {
      problems.push(
        `${name}: ${newest.conclusion ?? 'no conclusion'} in the newest earlier run on this head commit`,
      );
    }
  }
  return problems;
}

/** How long an edit-only run reads again, and how long it waits (#300). ci-ok's timeout-minutes is above both. */
export const POLL_MS = 30_000;
export const RUNNING_LIMIT_MS = 40 * 60_000;
export const MISSING_LIMIT_MS = 3 * 60_000;

export interface Waiting {
  now: () => number;
  sleep: (ms: number) => Promise<void>;
  log: (line: string) => void;
}

/** The skipped jobs of an edit-only run whose newest earlier run on the head is unfinished, or not seen yet. */
function unsettled(input: DecideInput): { running: string[]; missing: string[] } {
  const running: string[] = [];
  const missing: string[] = [];
  for (const [name, need] of Object.entries(input.needs)) {
    if (need.result !== 'skipped') continue;
    const newest = input.prior
      .filter((job) => job.name === name && job.conclusion !== 'skipped')
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
    if (newest === undefined) missing.push(name);
    else if (newest.status !== 'completed') running.push(name);
  }
  return { running, missing };
}

/**
 * decide(), after waiting for the code run of the same head when this run is an edit only (#300). Any other run,
 * a draft, or a job of this run that failed rather than skipped, is decided at once without reading earlier runs.
 */
export async function settle(
  input: Omit<DecideInput, 'prior'>,
  readPrior: () => Promise<PriorJob[]>,
  wait: Waiting,
): Promise<string[]> {
  const edit = input.event === 'pull_request' && editOnly(input.action, input.baseChanged);
  if (!edit || input.draft) return decide({ ...input, prior: [] });
  const results = Object.values(input.needs).map((need) => need.result);
  if (results.some((result) => result !== 'success' && result !== 'skipped')) {
    return decide({ ...input, prior: [] });
  }
  const start = wait.now();
  // A read that fails (a GitHub API 5xx or a network fault) is read again until the limit of the last read that
  // worked, then fails ci-ok as before (review round 1 of #300's fix: a 40-minute wait makes one more likely).
  let limit = MISSING_LIMIT_MS;
  for (;;) {
    let prior: PriorJob[];
    try {
      prior = await readPrior();
    } catch (error) {
      if (wait.now() - start >= limit) throw error;
      wait.log(`an edit only: reading the earlier runs failed (${String(error)}); reading again`);
      await wait.sleep(POLL_MS);
      continue;
    }
    const { running, missing } = unsettled({ ...input, prior });
    limit = running.length > 0 ? RUNNING_LIMIT_MS : MISSING_LIMIT_MS;
    if ((running.length === 0 && missing.length === 0) || wait.now() - start >= limit) {
      wait.log(
        `an edit only: read ${String(prior.length)} jobs of earlier runs on this head commit`,
      );
      return decide({ ...input, prior });
    }
    wait.log(
      `an edit only: waiting for ${[...running, ...missing].join(', ')} of the code run on this head commit`,
    );
    await wait.sleep(POLL_MS);
  }
}

interface ApiJob {
  name: string;
  status: string;
  conclusion: string | null;
  started_at: string | null;
}

async function api<T>(path: string, token: string): Promise<T> {
  const response = await fetch(`https://api.github.com${path}`, {
    headers: {
      accept: 'application/vnd.github+json',
      authorization: `Bearer ${token}`,
      'x-github-api-version': '2022-11-28',
    },
  });
  if (!response.ok)
    throw new Error(`GitHub API ${path.split('?')[0] ?? ''}: ${String(response.status)}`);
  return (await response.json()) as T;
}

/** The jobs of this workflow's other runs on the head commit (pr-checks.yml, pull_request events). */
async function priorJobs(
  repo: string,
  sha: string,
  runId: string,
  token: string,
): Promise<PriorJob[]> {
  const runs = await api<{ workflow_runs: { id: number; created_at: string }[] }>(
    `/repos/${repo}/actions/workflows/pr-checks.yml/runs?head_sha=${sha}&event=pull_request&per_page=100`,
    token,
  );
  const jobs: PriorJob[] = [];
  for (const run of runs.workflow_runs.filter((r) => String(r.id) !== runId)) {
    const list = await api<{ jobs: ApiJob[] }>(
      `/repos/${repo}/actions/runs/${String(run.id)}/jobs?per_page=100`,
      token,
    );
    // A job still waiting for a runner may have no start time yet (#300): it counts as unfinished, dated by its run.
    for (const job of list.jobs) {
      jobs.push({
        name: job.name,
        status: job.status,
        conclusion: job.conclusion,
        startedAt: job.started_at ?? run.created_at,
      });
    }
  }
  return jobs;
}

async function main(): Promise<void> {
  const env = (name: string): string => {
    const value = process.env[name];
    if (value === undefined || value === '') throw new Error(`ci-ok: ${name} is not set`);
    return value;
  };
  const needs = JSON.parse(env('RESULTS')) as Record<string, { result: string }>;
  const event = env('EVENT');
  const pullRequest = event === 'pull_request';
  const action = env('ACTION');
  // A merge group has no pull request, so no draft flag and no changed base: decide() reads neither there.
  const baseChanged = pullRequest && env('BASE_CHANGED') === 'true';
  const draft = pullRequest && env('DRAFT') === 'true';
  for (const [name, need] of Object.entries(needs)) console.log(`${name}: ${need.result}`);
  const sha = env('HEAD_SHA');
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error('ci-ok: HEAD_SHA is not a commit id');
  const repo = env('GH_REPO');
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('ci-ok: GH_REPO is not owner/name');
  console.log(`head commit ${sha}`);
  const problems = await settle(
    { event, draft, action, baseChanged, needs },
    () => priorJobs(repo, sha, env('RUN_ID'), env('GH_TOKEN')),
    {
      now: () => Date.now(),
      sleep: (ms) =>
        new Promise((resolve) => {
          setTimeout(resolve, ms);
        }),
      log: (line) => {
        console.log(line);
      },
    },
  );
  if (problems.length > 0) {
    console.error(`ci-ok: refused (design 09 §5.2)\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    // exitCode, not exit(): exiting while fetch's sockets close aborts Node on Windows (a local run).
    process.exitCode = 1;
    return;
  }
  console.log(
    `ci-ok: every required job succeeded on this ${pullRequest ? 'head' : 'merge group'} commit`,
  );
}

if (import.meta.main) await main();
