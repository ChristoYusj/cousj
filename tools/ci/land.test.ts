// The cloud merge path (land.yml, tools/ci/land.ts; the student's fallback of Mon 14 Dec 2026): an owner's
// `/land <sha>` comment squash-merges a pull request only when every guard holds on that exact head commit.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { type Api, decide, type Facts, land, newest, parseCommand } from './land.ts';

const SHA = 'a'.repeat(40);
const OTHER = 'b'.repeat(40);

const facts = (over: Partial<Facts> = {}): Facts => ({
  number: 7,
  pr: {
    state: 'open',
    draft: false,
    merged: false,
    base: 'main',
    head: SHA,
    labels: [],
    sameRepo: true,
    bot: false,
  },
  runs: [{ id: 1, status: 'completed', conclusion: 'success', createdAt: '2026-12-15T10:00:00Z' }],
  ciOk: { status: 'completed', conclusion: 'success' },
  labeler: [
    { id: 2, status: 'completed', conclusion: 'success', createdAt: '2026-12-15T10:00:00Z' },
  ],
  e2e: [],
  comments: [],
  ...over,
});

describe('parseCommand', () => {
  it('takes exactly `/land` and a 40-character lower-case commit id', () => {
    expect(parseCommand(`/land ${SHA}`)).toBe(SHA);
  });

  it.each([
    ['nothing after /land', '/land'],
    ['a short SHA', `/land ${SHA.slice(0, 12)}`],
    ['an upper-case SHA', `/land ${SHA.toUpperCase()}`],
    ['a trailing newline', `/land ${SHA}\n`],
    ['a leading space', ` /land ${SHA}`],
    ['two spaces', `/land  ${SHA}`],
    ['more text', `/land ${SHA} now`],
    ['a second line', `/land ${SHA}\n/land ${OTHER}`],
    ['a shell expansion', `/land $(id)`],
  ])('refuses %s', (_name, body) => {
    expect(parseCommand(body)).toBeUndefined();
  });
});

describe('newest', () => {
  it('orders by creation time, then by run id', () => {
    const runs = [
      { id: 3, status: 'completed', conclusion: 'success', createdAt: '2026-12-15T09:00:00Z' },
      { id: 4, status: 'completed', conclusion: 'failure', createdAt: '2026-12-15T10:00:00Z' },
      { id: 5, status: 'completed', conclusion: 'success', createdAt: '2026-12-15T10:00:00Z' },
    ];
    expect(newest(runs)?.id).toBe(5);
    expect(newest([])).toBeUndefined();
  });
});

describe('decide: every guard on the commented head commit', () => {
  it('passes a ready pull request to main whose newest pr-checks run has ci-ok green', () => {
    expect(decide(SHA, facts())).toEqual([]);
  });

  it('refuses a closed, merged or draft pull request, or one not based on main', () => {
    expect(decide(SHA, facts({ pr: { ...facts().pr, state: 'closed' } }))).toEqual([
      'the pull request is not open',
    ]);
    expect(decide(SHA, facts({ pr: { ...facts().pr, merged: true } }))).toEqual([
      'the pull request is already merged',
    ]);
    expect(decide(SHA, facts({ pr: { ...facts().pr, draft: true } }))).toEqual([
      'the pull request is a draft',
    ]);
    expect(decide(SHA, facts({ pr: { ...facts().pr, base: 'release' } }))).toEqual([
      'the pull request is not based on main',
    ]);
  });

  it('refuses a pull request from another repository, or with no head repository left', () => {
    expect(decide(SHA, facts({ pr: { ...facts().pr, sameRepo: false } }))).toEqual([
      'the head branch is not in this repository: another account can push to it, merge it by hand',
    ]);
  });

  it('refuses a pull request opened by a bot (Dependabot and the like)', () => {
    expect(decide(SHA, facts({ pr: { ...facts().pr, bot: true } }))).toEqual([
      'a bot opened the pull request: merge it by hand',
    ]);
  });

  it('refuses when the head moved after the comment: the critique ran on another commit', () => {
    expect(decide(SHA, facts({ pr: { ...facts().pr, head: OTHER } }))).toEqual([
      `the head is now ${OTHER}, not ${SHA}: check and critique the new head, then land it`,
    ]);
  });

  it('refuses with no pr-checks run on the head, or with one still running', () => {
    expect(decide(SHA, facts({ runs: [], ciOk: undefined }))).toEqual([
      `no pr-checks run of this pull request on ${SHA}`,
    ]);
    const running = facts({
      runs: [
        ...facts().runs,
        { id: 0, status: 'in_progress', conclusion: null, createdAt: '2026-12-15T08:00:00Z' },
      ],
    });
    expect(decide(SHA, running)).toEqual([`a pr-checks run on ${SHA} is still in_progress`]);
  });

  it('refuses unless ci-ok succeeded in the newest pr-checks run', () => {
    expect(decide(SHA, facts({ ciOk: { status: 'completed', conclusion: 'failure' } }))).toEqual([
      `ci-ok is failure in the newest pr-checks run on ${SHA}`,
    ]);
    expect(decide(SHA, facts({ ciOk: { status: 'completed', conclusion: 'skipped' } }))).toEqual([
      `ci-ok is skipped in the newest pr-checks run on ${SHA}`,
    ]);
    expect(decide(SHA, facts({ ciOk: undefined }))).toEqual([
      `the newest pr-checks run on ${SHA} has no ci-ok job`,
    ]);
  });

  describe('the e2e lane', () => {
    const labelled = (e2e: Facts['e2e']): Facts =>
      facts({ pr: { ...facts().pr, labels: ['e2e'] }, e2e });

    const run = (
      id: number,
      name: string,
      status: string,
      conclusion: string | null,
    ): Facts['e2e'][number] => ({ id, name, status, conclusion });

    it('needs the newest run of each e2e-smoke check by GitHub Actions green on the head', () => {
      expect(decide(SHA, labelled([]))).toEqual([
        `the e2e label needs a green e2e-smoke check on ${SHA}, and none ran`,
      ]);
      expect(
        decide(
          SHA,
          labelled([
            run(2, 'e2e-smoke', 'completed', 'failure'),
            run(1, 'e2e-smoke', 'completed', 'success'),
          ]),
        ),
      ).toEqual([`e2e-smoke is failure in its newest run on ${SHA}`]);
      expect(
        decide(
          SHA,
          labelled([
            run(1, 'e2e-smoke', 'completed', 'success'),
            run(2, 'e2e-smoke', 'queued', null),
          ]),
        ),
      ).toEqual([`e2e-smoke is queued in its newest run on ${SHA}`]);
      expect(
        decide(
          SHA,
          labelled([
            run(1, 'e2e-smoke', 'completed', 'failure'),
            run(2, 'e2e-smoke', 'completed', 'success'),
          ]),
        ),
      ).toEqual([]);
    });

    it('needs every job of a called e2e-smoke workflow green, not only the newest one', () => {
      expect(
        decide(
          SHA,
          labelled([
            run(1, 'e2e-smoke / build', 'completed', 'failure'),
            run(2, 'e2e-smoke / run', 'completed', 'success'),
          ]),
        ),
      ).toEqual([`e2e-smoke / build is failure in its newest run on ${SHA}`]);
      expect(
        decide(
          SHA,
          labelled([
            run(1, 'e2e-smoke / build', 'completed', 'success'),
            run(2, 'e2e-smoke / run', 'completed', 'success'),
          ]),
        ),
      ).toEqual([]);
    });
  });

  describe('records by the owner: the iOS lane and the critique', () => {
    const owner = (body: string): Facts['comments'][number] => ({ association: 'OWNER', body });

    it('needs an owner comment saying `ios-lane: green` with the head for an ios-lane PR', () => {
      const ios = (comments: Facts['comments']): Facts =>
        facts({ pr: { ...facts().pr, labels: ['ios-lane'] }, comments });
      const missing = [
        `the ios-lane label needs an owner comment line with "ios-lane: green" and ${SHA}`,
      ];
      expect(decide(SHA, ios([]))).toEqual(missing);
      expect(decide(SHA, ios([owner(`ios-lane: green ${OTHER}`)]))).toEqual(missing);
      expect(decide(SHA, ios([owner(`ios-lane: green\n${SHA}`)]))).toEqual(missing);
      expect(
        decide(SHA, ios([{ association: 'CONTRIBUTOR', body: `ios-lane: green ${SHA}` }])),
      ).toEqual(missing);
      expect(
        decide(SHA, ios([owner(`Lane run:\nios-lane: green on ${SHA} https://x.test/1`)])),
      ).toEqual([]);
    });

    it('needs an owner comment line with `Critique:` and the head for a security-critical PR', () => {
      const critical = (comments: Facts['comments']): Facts =>
        facts({ pr: { ...facts().pr, labels: ['security-critical'] }, comments });
      const missing = [
        `the security-critical label needs an owner comment line with "Critique:" and ${SHA}`,
      ];
      expect(decide(SHA, critical([]))).toEqual(missing);
      expect(decide(SHA, critical([owner(`Critique: Sonnet, clean on ${OTHER}`)]))).toEqual(
        missing,
      );
      expect(decide(SHA, critical([owner(`Critique: Sonnet, clean\non ${SHA}`)]))).toEqual(missing);
      expect(
        decide(SHA, critical([{ association: 'MEMBER', body: `Critique: clean on ${SHA}` }])),
      ).toEqual(missing);
      expect(decide(SHA, critical([owner(`Critique: Sonnet 5.5, clean on ${SHA}`)]))).toEqual([]);
    });
  });

  it('refuses until the labeler has finished on the head: a label it adds must count', () => {
    expect(decide(SHA, facts({ labeler: [] }))).toEqual([
      `the labeler has not run on ${SHA}: its labels decide the guards`,
    ]);
    const running = facts({
      labeler: [{ id: 3, status: 'queued', conclusion: null, createdAt: '2026-12-15T11:00:00Z' }],
    });
    expect(decide(SHA, running)).toEqual([
      `the labeler is still queued on ${SHA}: its labels decide the guards`,
    ]);
    const failed = facts({
      labeler: [
        { id: 3, status: 'completed', conclusion: 'failure', createdAt: '2026-12-15T11:00:00Z' },
      ],
    });
    expect(decide(SHA, failed)).toEqual([
      `the labeler ended failure on ${SHA}: its labels decide the guards`,
    ]);
  });

  it('lists every failing guard at once', () => {
    const all = facts({
      pr: { ...facts().pr, draft: true, labels: ['security-critical', 'e2e'] },
      ciOk: { status: 'completed', conclusion: 'failure' },
    });
    expect(decide(SHA, all)).toHaveLength(4);
  });
});

/** A fake GitHub REST API: answers by path, records every write. */
function fakeApi(over: Record<string, unknown> = {}): { api: Api; writes: [string, unknown][] } {
  const writes: [string, unknown][] = [];
  const answers: Record<string, unknown> = {
    'GET /repos/o/r/pulls/7': {
      state: 'open',
      draft: false,
      merged: false,
      base: { ref: 'main', repo: { full_name: 'o/r' } },
      head: { sha: SHA, repo: { full_name: 'o/r' } },
      user: { login: 'someone', type: 'User' },
      labels: [{ name: 'security-critical' }],
    },
    [`GET /repos/o/r/actions/workflows/pr-checks.yml/runs?head_sha=${SHA}&event=pull_request&per_page=100`]:
      {
        workflow_runs: [
          {
            id: 11,
            status: 'completed',
            conclusion: 'success',
            created_at: '2026-12-15T10:00:00Z',
            pull_requests: [{ number: 7 }],
          },
          {
            id: 12,
            status: 'completed',
            conclusion: 'success',
            created_at: '2026-12-15T11:00:00Z',
            pull_requests: [{ number: 8 }],
          },
        ],
      },
    [`GET /repos/o/r/actions/workflows/labeler.yml/runs?head_sha=${SHA}&event=pull_request&per_page=100`]:
      {
        workflow_runs: [
          {
            id: 21,
            status: 'completed',
            conclusion: 'success',
            created_at: '2026-12-15T10:00:00Z',
            pull_requests: [{ number: 7 }],
          },
          {
            id: 22,
            status: 'in_progress',
            conclusion: null,
            created_at: '2026-12-15T11:00:00Z',
            pull_requests: [{ number: 8 }],
          },
        ],
      },
    'GET /repos/o/r/actions/runs/11/jobs?filter=latest&per_page=100': {
      jobs: [
        { name: 'static', status: 'completed', conclusion: 'success' },
        { name: 'ci-ok', status: 'completed', conclusion: 'success' },
      ],
    },
    'GET /repos/o/r/issues/7/comments?per_page=100&page=1': Array.from({ length: 100 }, () => ({
      author_association: 'OWNER',
      body: 'notes',
    })),
    'GET /repos/o/r/issues/7/comments?per_page=100&page=2': [
      { author_association: 'OWNER', body: `Critique: Sonnet, clean on ${SHA}` },
    ],
    ...over,
  };
  const api: Api = (method, path, body) => {
    if (method !== 'GET') {
      writes.push([`${method} ${path}`, body]);
      return Promise.resolve({});
    }
    const key = `${method} ${path}`;
    if (!(key in answers)) return Promise.reject(new Error(`unexpected ${key}`));
    return Promise.resolve(answers[key]);
  };
  return { api, writes };
}

const env = {
  COMMENT_BODY: `/land ${SHA}`,
  AUTHOR_ASSOCIATION: 'OWNER',
  PR_NUMBER: '7',
  GH_REPO: 'o/r',
  RUN_URL: 'https://github.com/o/r/actions/runs/99',
};

describe('land: gathers the facts from the REST API, then merges or explains', () => {
  it('passes the head to the merge step when every guard holds, and writes nothing', async () => {
    const { api, writes } = fakeApi();
    expect(await land(env, api)).toEqual({ sha: SHA });
    expect(writes).toEqual([]);
  });

  it.each([
    ['a fork', { head: { sha: SHA, repo: { full_name: 'x/r' } } }, 'not in this repository'],
    ['a deleted fork', { head: { sha: SHA, repo: null } }, 'not in this repository'],
    ['a bot type', { user: { login: 'helper', type: 'Bot' } }, 'a bot opened'],
    ['a [bot] login', { user: { login: 'dependabot[bot]', type: 'User' } }, 'a bot opened'],
  ])('reads %s from the pull request', async (_name, change, reason) => {
    const { api } = fakeApi();
    const pull = (await api('GET', '/repos/o/r/pulls/7')) as Record<string, unknown>;
    const { api: changed } = fakeApi({ 'GET /repos/o/r/pulls/7': { ...pull, ...change } });
    const result = await land(env, changed);
    expect('refused' in result && result.refused.some((r) => r.includes(reason))).toBe(true);
  });

  it('counts only the runs of this pull request', async () => {
    const { api, writes } = fakeApi({
      'GET /repos/o/r/actions/runs/11/jobs?filter=latest&per_page=100': {
        jobs: [{ name: 'ci-ok', status: 'completed', conclusion: 'failure' }],
      },
    });
    expect(await land(env, api)).toEqual({
      refused: [`ci-ok is failure in the newest pr-checks run on ${SHA}`],
    });
    expect(writes).toHaveLength(1);
  });

  it("reads the e2e-smoke check runs of GitHub Actions only, a called workflow's jobs included", async () => {
    const pr = {
      state: 'open',
      draft: false,
      merged: false,
      base: { ref: 'main', repo: { full_name: 'o/r' } },
      head: { sha: SHA, repo: { full_name: 'o/r' } },
      user: { login: 'someone', type: 'User' },
      labels: [{ name: 'e2e' }],
    };
    const { api } = fakeApi({
      'GET /repos/o/r/pulls/7': pr,
      [`GET /repos/o/r/commits/${SHA}/check-runs?filter=all&per_page=100&page=1`]: {
        check_runs: [
          {
            id: 31,
            name: 'e2e-smoke',
            status: 'completed',
            conclusion: 'success',
            app: { slug: 'someone-else' },
          },
          {
            id: 32,
            name: 'e2e-smoke-extra',
            status: 'completed',
            conclusion: 'failure',
            app: { slug: 'github-actions' },
          },
          {
            id: 30,
            name: 'e2e-smoke / android',
            status: 'completed',
            conclusion: 'failure',
            app: { slug: 'github-actions' },
          },
        ],
      },
    });
    expect(await land(env, api)).toEqual({
      refused: [`e2e-smoke / android is failure in its newest run on ${SHA}`],
    });
  });

  it('comments the reasons with the run link and merges nothing when a guard fails', async () => {
    const { api, writes } = fakeApi({
      'GET /repos/o/r/issues/7/comments?per_page=100&page=2': [],
    });
    const result = await land(env, api);
    expect(result).toEqual({
      refused: [
        `the security-critical label needs an owner comment line with "Critique:" and ${SHA}`,
      ],
    });
    expect(writes).toEqual([
      [
        'POST /repos/o/r/issues/7/comments',
        {
          body: [
            '`/land` refused, nothing was merged:',
            `- the security-critical label needs an owner comment line with "Critique:" and ${SHA}`,
            '',
            'Run: https://github.com/o/r/actions/runs/99',
          ].join('\n'),
        },
      ],
    ]);
  });

  it('refuses a malformed command with a comment that does not repeat it', async () => {
    const { api, writes } = fakeApi();
    const result = await land({ ...env, COMMENT_BODY: '/land `rm -rf /`' }, api);
    expect(result).toEqual({
      refused: ['the command must be exactly /land, one space and the 40-character head SHA'],
    });
    expect(JSON.stringify(writes)).not.toContain('rm -rf');
  });

  it('does nothing at all for a commenter who is not the owner', async () => {
    const { api, writes } = fakeApi();
    expect(await land({ ...env, AUTHOR_ASSOCIATION: 'COLLABORATOR' }, api)).toEqual({
      refused: ['only the repository owner can land a pull request'],
    });
    expect(writes).toEqual([]);
  });

  it('refuses a malformed pull request number or repository before any call', async () => {
    const { api, writes } = fakeApi();
    await expect(land({ ...env, PR_NUMBER: '7; id' }, api)).rejects.toThrow('PR_NUMBER');
    await expect(land({ ...env, GH_REPO: 'o/r/../x' }, api)).rejects.toThrow('GH_REPO');
    await expect(land({ ...env, RUN_URL: '' }, api)).rejects.toThrow('RUN_URL');
    await expect(land({}, api)).rejects.toThrow('PR_NUMBER');
    await expect(land({ PR_NUMBER: '7' }, api)).rejects.toThrow('GH_REPO');
    await expect(land({ PR_NUMBER: '7', GH_REPO: 'o/r' }, api)).rejects.toThrow('RUN_URL');
    expect(writes).toEqual([]);
  });

  it('treats a missing comment body as a malformed command', async () => {
    const { api } = fakeApi();
    expect(await land({ ...env, COMMENT_BODY: undefined }, api)).toEqual({
      refused: ['the command must be exactly /land, one space and the 40-character head SHA'],
    });
  });

  it('reads an empty comment body as nothing and skips a check run with no app', async () => {
    const { api } = fakeApi({
      'GET /repos/o/r/pulls/7': {
        state: 'open',
        draft: false,
        merged: false,
        base: { ref: 'main', repo: { full_name: 'o/r' } },
        head: { sha: SHA, repo: { full_name: 'o/r' } },
        user: { login: 'someone', type: 'User' },
        labels: [{ name: 'e2e' }, { name: 'security-critical' }],
      },
      [`GET /repos/o/r/commits/${SHA}/check-runs?filter=all&per_page=100&page=1`]: {
        check_runs: [
          { id: 41, name: 'e2e-smoke', status: 'completed', conclusion: 'failure', app: null },
          {
            id: 40,
            name: 'e2e-smoke',
            status: 'completed',
            conclusion: 'success',
            app: { slug: 'github-actions' },
          },
        ],
      },
      'GET /repos/o/r/issues/7/comments?per_page=100&page=2': [
        { author_association: 'OWNER', body: null },
      ],
    });
    expect(await land(env, api)).toEqual({
      refused: [
        `the security-critical label needs an owner comment line with "Critique:" and ${SHA}`,
      ],
    });
  });
});

describe('land.yml wiring', () => {
  interface Step {
    id?: string;
    if?: string;
    uses?: string;
    run?: string;
    with?: Record<string, unknown>;
    env?: Record<string, string>;
    'working-directory'?: string;
  }
  interface Workflow {
    on: Record<string, { types?: string[] }>;
    permissions: Record<string, string>;
    concurrency?: unknown;
    jobs: Record<
      string,
      {
        if: string;
        concurrency: { group: string; 'cancel-in-progress': boolean };
        permissions: Record<string, string>;
        steps: Step[];
      }
    >;
  }
  const text = readFileSync(
    fileURLToPath(new URL('../../.github/workflows/land.yml', import.meta.url)),
    'utf8',
  );
  const workflow = parse(text) as Workflow;
  const job = workflow.jobs['land'];
  const steps = job?.steps ?? [];

  it('runs only on a new comment: never on pull_request_target, a push or an edited comment', () => {
    expect(workflow.on).toEqual({ issue_comment: { types: ['created'] } });
  });

  it('starts only for an owner `/land` comment on a pull request', () => {
    expect(Object.keys(workflow.jobs)).toEqual(['land']);
    expect(job?.if).toContain('github.event.issue.pull_request');
    expect(job?.if).toContain("github.event.comment.author_association == 'OWNER'");
    expect(job?.if).toContain("startsWith(github.event.comment.body, '/land ')");
  });

  it('grants nothing at the top and only what the merge needs on the job', () => {
    expect(workflow.permissions).toEqual({});
    expect(job?.permissions).toEqual({
      contents: 'write',
      'pull-requests': 'write',
      actions: 'read',
      checks: 'read',
    });
  });

  it('queues landings per pull request on the job, so a skipped comment run never cancels one', () => {
    expect(workflow.concurrency).toBeUndefined();
    expect(job?.concurrency).toEqual({
      group: 'land-${{ github.event.issue.number }}',
      'cancel-in-progress': false,
    });
  });

  it("checks out the default branch's code only, without the token, and no PR ref", () => {
    const checkout = steps.find((step) => step.uses?.startsWith('actions/checkout@'));
    expect(checkout?.with).toEqual({ 'persist-credentials': false });
    expect(text).not.toMatch(/head_ref|head\.ref|head\.sha|refs\/pull/);
  });

  it('pins every action by a full commit SHA', () => {
    for (const step of steps.filter((s) => s.uses !== undefined)) {
      expect(step.uses).toMatch(/^[\w.-]+\/[\w.-]+@[0-9a-f]{40}$/);
    }
  });

  it('puts no expression inside a run script: event text reaches the shell through env only', () => {
    for (const step of steps) expect(step.run ?? '').not.toContain('${{');
  });

  it('runs the guards, then merges exactly the head they checked, squash only', () => {
    const guards = steps.find((step) => step.id === 'guards');
    const merge = steps.find((step) => step.id === 'merge');
    expect(guards?.run).toBe('node tools/ci/land.ts');
    expect(guards?.env?.['COMMENT_BODY']).toBe('${{ github.event.comment.body }}');
    expect(merge?.if).toBeUndefined();
    expect(merge?.env?.['HEAD_SHA']).toBe('${{ steps.guards.outputs.sha }}');
    expect(merge?.run).toBe('gh pr merge "$PR_NUMBER" --squash --match-head-commit "$HEAD_SHA"');
    expect(steps.indexOf(guards as Step)).toBeLessThan(steps.indexOf(merge as Step));
  });

  // B16b (ADR 0019): a merge made with this job's token starts no push workflow, but a repository_dispatch it
  // sends does start one. The dispatch carries no commit: deploy-staging deploys main's head.
  it('starts deploy-staging after a merge, with no new permission and no payload', () => {
    const merge = steps.find((step) => step.id === 'merge');
    const dispatch = steps.find((step) => step.id === 'deploy');
    expect(dispatch?.if).toBeUndefined();
    expect(dispatch?.run).toBe('gh api "repos/$GH_REPO/dispatches" -f event_type=deploy-staging');
    expect(dispatch?.env).toEqual({
      GH_REPO: '${{ github.repository }}',
      GH_TOKEN: '${{ github.token }}',
    });
    expect(steps.indexOf(merge as Step)).toBeLessThan(steps.indexOf(dispatch as Step));
  });

  // Review round 1: a failed dispatch leaves a merged PR and a red run; the comment says the merge happened.
  it('says on the PR when the merge went in but the deploy did not start', () => {
    const said = steps.find((step) => step.if === "failure() && steps.deploy.outcome == 'failure'");
    expect(said?.run).toContain('merged, but the staging deploy did not start');
    expect(said?.run).toContain('deploy-staging');
    expect(said?.run).not.toContain('${{');
  });

  it('never merges through the REST merge endpoint', () => {
    expect(text).not.toMatch(/\/merge\b|gh api[^\n]*-X\s*PUT/);
  });
});
