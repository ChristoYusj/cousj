// The merge gate's decision (design 09 §5.2), run by the ci-ok job of pr-checks.yml, the only required check on
// main. A code event (opened, synchronize, reopened, ready_for_review, or an edit that changed the base branch)
// passes only when every job ci-ok needs succeeded in this run: GitHub counts a skipped required check as a
// success, so a skipped job fails here. CI minutes (Wed 9 Dec 2026): an edit of the title or the description
// alone skips the heavy jobs, so this run proves nothing about the code. It then passes only when the same head
// commit already passed each job in an earlier run of this workflow: for each job, the newest earlier run that
// did not skip it must have completed with success. A run still going settles ci-ok itself when it ends. A
// draft never passes. The title is checked before this script, by tools/ci/pr-title.ts, on every event.
// Imports node: modules only: the ci-ok job installs nothing (tools/ci/gate-wiring.test.ts).
// Usage (the ci-ok job's env): RESULTS ACTION BASE_CHANGED DRAFT HEAD_SHA RUN_ID GH_TOKEN GH_REPO
//   node tools/ci/ci-ok.ts

export interface PriorJob {
  name: string;
  status: string;
  conclusion: string | null;
  startedAt: string;
}

/** True for an edit of the title or the description that left the base branch as it was. */
export const editOnly = (action: string, baseChanged: boolean): boolean =>
  action === 'edited' && !baseChanged;

/** Why ci-ok fails, or nothing when it passes. */
export function decide(input: {
  draft: boolean;
  action: string;
  baseChanged: boolean;
  needs: Record<string, { result: string }>;
  prior: PriorJob[];
}): string[] {
  if (input.draft) {
    return ['the pull request is a draft: no check counts until it is ready for review'];
  }
  const names = Object.keys(input.needs);
  if (names.length === 0) return ['ci-ok needs no job: nothing was checked'];
  const edit = editOnly(input.action, input.baseChanged);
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
  names: string[],
): Promise<PriorJob[]> {
  // Newest run first (the API's order). It stops once every job ci-ok needs has a run that did not skip it, so
  // a head with many edits costs a few calls; a job not found in the 100 newest runs fails closed.
  const runs = await api<{ workflow_runs: { id: number }[] }>(
    `/repos/${repo}/actions/workflows/pr-checks.yml/runs?head_sha=${sha}&event=pull_request&per_page=100`,
    token,
  );
  const jobs: PriorJob[] = [];
  const found = new Set<string>();
  for (const run of runs.workflow_runs.filter((r) => String(r.id) !== runId)) {
    if (names.every((name) => found.has(name))) break;
    const list = await api<{ jobs: ApiJob[] }>(
      `/repos/${repo}/actions/runs/${String(run.id)}/jobs?per_page=100`,
      token,
    );
    for (const job of list.jobs) {
      if (job.started_at === null) continue;
      jobs.push({
        name: job.name,
        status: job.status,
        conclusion: job.conclusion,
        startedAt: job.started_at,
      });
      if (job.conclusion !== 'skipped') found.add(job.name);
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
  const action = env('ACTION');
  const baseChanged = env('BASE_CHANGED') === 'true';
  const draft = env('DRAFT') === 'true';
  for (const [name, need] of Object.entries(needs)) console.log(`${name}: ${need.result}`);
  const edit = editOnly(action, baseChanged);
  const sha = env('HEAD_SHA');
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error('ci-ok: HEAD_SHA is not a commit id');
  const repo = env('GH_REPO');
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('ci-ok: GH_REPO is not owner/name');
  const prior =
    edit && !draft
      ? await priorJobs(repo, sha, env('RUN_ID'), env('GH_TOKEN'), Object.keys(needs))
      : [];
  if (edit)
    console.log(`an edit only: reading ${String(prior.length)} jobs of earlier runs on ${sha}`);
  const problems = decide({ draft, action, baseChanged, needs, prior });
  if (problems.length > 0) {
    console.error(`ci-ok: refused (design 09 §5.2)\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    // exitCode, not exit(): exiting while fetch's sockets close aborts Node on Windows (a local run).
    process.exitCode = 1;
    return;
  }
  console.log('ci-ok: every required job succeeded on this head commit');
}

if (import.meta.main) await main();
