import { describe, expect, it } from 'vitest';
import {
  decide,
  editOnly,
  MISSING_LIMIT_MS,
  POLL_MS,
  RUNNING_LIMIT_MS,
  settle,
  type PriorJob,
} from './ci-ok.ts';

const green = {
  static: { result: 'success' },
  unit: { result: 'success' },
  db: { result: 'success' },
};
const skipped = {
  static: { result: 'skipped' },
  unit: { result: 'skipped' },
  db: { result: 'skipped' },
};

const job = (
  name: string,
  conclusion: string | null,
  startedAt: string,
  status = conclusion === null ? 'in_progress' : 'completed',
): PriorJob => ({ name, status, conclusion, startedAt });

const allGreen = (startedAt = '2026-12-09T10:00:00Z'): PriorJob[] => [
  job('static', 'success', startedAt),
  job('unit', 'success', startedAt),
  job('db', 'success', startedAt),
];

describe('editOnly (CI minutes, Wed 9 Dec 2026)', () => {
  it('is true for an edit of the title or the description only', () => {
    expect(editOnly('edited', false)).toBe(true);
  });

  it('is false when the edit changed the base branch: the heavy jobs read it', () => {
    expect(editOnly('edited', true)).toBe(false);
  });

  it('is false for every code event', () => {
    for (const action of ['opened', 'synchronize', 'reopened', 'ready_for_review']) {
      expect(editOnly(action, false)).toBe(false);
    }
  });
});

describe('decide, a code event (design 09 §5.2)', () => {
  const code = {
    event: 'pull_request',
    draft: false,
    action: 'synchronize',
    baseChanged: false,
    prior: [],
  };

  it('passes when every job it needs succeeded', () => {
    expect(decide({ ...code, needs: green })).toEqual([]);
  });

  it('fails on a failed, cancelled or skipped job: a skipped required job is not a pass', () => {
    for (const result of ['failure', 'cancelled', 'skipped']) {
      expect(decide({ ...code, needs: { ...green, db: { result } } })).toEqual([
        `db: ${result} in this run`,
      ]);
    }
  });

  it('ignores earlier runs: a code event proves itself', () => {
    expect(decide({ ...code, needs: skipped, prior: allGreen() })).toHaveLength(3);
  });

  it('fails on a draft, whatever ran', () => {
    expect(decide({ ...code, draft: true, needs: green })).toEqual([
      'the pull request is a draft: no check counts until it is ready for review',
    ]);
  });

  it('fails when it needs no job at all', () => {
    expect(decide({ ...code, needs: {} })).toEqual(['ci-ok needs no job: nothing was checked']);
  });
});

describe('decide, an edit of the title or description only', () => {
  const edit = { event: 'pull_request', draft: false, action: 'edited', baseChanged: false };

  it('passes when the same head already passed every heavy job in an earlier run', () => {
    expect(decide({ ...edit, needs: skipped, prior: allGreen() })).toEqual([]);
  });

  it('fails when the head has no earlier run of a heavy job', () => {
    expect(
      decide({ ...edit, needs: skipped, prior: allGreen().filter((j) => j.name !== 'db') }),
    ).toEqual(['db: no earlier run on this head commit']);
  });

  it("reads each job's newest run that was not skipped: a later failure wins over an older success", () => {
    const prior = [
      ...allGreen('2026-12-09T10:00:00Z'),
      job('unit', 'failure', '2026-12-09T11:00:00Z'),
    ];
    expect(decide({ ...edit, needs: skipped, prior })).toEqual([
      'unit: failure in the newest earlier run on this head commit',
    ]);
  });

  it('skips the skipped runs of earlier edits, so an edit after an edit still finds the green run', () => {
    const prior = [
      ...allGreen('2026-12-09T10:00:00Z'),
      job('static', 'skipped', '2026-12-09T11:00:00Z'),
      job('unit', 'skipped', '2026-12-09T11:00:00Z'),
      job('db', 'skipped', '2026-12-09T11:00:00Z'),
    ];
    expect(decide({ ...edit, needs: skipped, prior })).toEqual([]);
  });

  it('fails while the newest earlier run is still running: that run settles ci-ok itself', () => {
    const prior = [...allGreen('2026-12-09T10:00:00Z'), job('db', null, '2026-12-09T11:00:00Z')];
    expect(decide({ ...edit, needs: skipped, prior })).toEqual([
      'db: still in_progress in the newest earlier run on this head commit',
    ]);
  });

  it('fails when a heavy job of this run failed instead of being skipped', () => {
    expect(
      decide({ ...edit, needs: { ...skipped, unit: { result: 'failure' } }, prior: allGreen() }),
    ).toEqual(['unit: failure in this run']);
  });

  it('fails on a draft', () => {
    expect(decide({ ...edit, draft: true, needs: skipped, prior: allGreen() })).toEqual([
      'the pull request is a draft: no check counts until it is ready for review',
    ]);
  });

  it('checks every job ci-ok needs, so a job added to the workflow is covered without a list here', () => {
    const needs = { ...skipped, e2e: { result: 'skipped' } };
    expect(decide({ ...edit, needs, prior: allGreen() })).toEqual([
      'e2e: no earlier run on this head commit',
    ]);
  });
});

describe('decide, an edit that changed the base branch', () => {
  it('is a code event: the earlier runs do not count', () => {
    expect(
      decide({
        event: 'pull_request',
        draft: false,
        action: 'edited',
        baseChanged: true,
        needs: skipped,
        prior: allGreen(),
      }),
    ).toHaveLength(3);
  });
});

// The merge queue (Wed 16 Dec 2026): the queue runs pr-checks.yml on its merge group commit (the PR on top of
// main and of every PR ahead of it). That commit is new, so no earlier run can stand for it: every job ci-ok needs
// must succeed in this run, whatever the action or the draft flag says.
describe('decide, a merge group (the merge queue)', () => {
  const group = {
    event: 'merge_group',
    draft: false,
    action: 'checks_requested',
    baseChanged: false,
    prior: [],
  };

  it('passes when every job it needs succeeded in this run', () => {
    expect(decide({ ...group, needs: green })).toEqual([]);
  });

  it('fails on a failed, cancelled or skipped job', () => {
    for (const result of ['failure', 'cancelled', 'skipped']) {
      expect(decide({ ...group, needs: { ...green, unit: { result } } })).toEqual([
        `unit: ${result} in this run`,
      ]);
    }
  });

  it('never reads earlier runs, even for an action named edited', () => {
    expect(decide({ ...group, action: 'edited', needs: skipped, prior: allGreen() })).toHaveLength(
      3,
    );
  });

  it('fails when it needs no job at all', () => {
    expect(decide({ ...group, needs: {} })).toEqual(['ci-ok needs no job: nothing was checked']);
  });
});

describe('decide, any other event', () => {
  it('fails closed: ci-ok decides pull requests and merge groups only', () => {
    for (const event of ['push', 'workflow_dispatch', 'schedule', 'pull_request_target', '']) {
      expect(
        decide({
          event,
          draft: false,
          action: 'synchronize',
          baseChanged: false,
          needs: green,
          prior: allGreen(),
        }),
      ).toEqual([`ci-ok decides pull_request and merge_group events only, not "${event}"`]);
    }
  });
});

// Wed 16 Dec 2026 (#300): a title or description edit made while the code run on the same head was still going
// started an edit-only run whose ci-ok failed at once ("still in_progress"). Its check suite was the newest on the
// head, so GitHub read that red ci-ok and the queue waited, though the code run's own ci-ok went green 6 minutes
// later. settle() makes the edit-only run wait for that code run and then decide on its result: still no pass
// without a green run of every job on this head commit.
describe('settle, an edit while the code run on the same head is still going (#300)', () => {
  const edit = {
    event: 'pull_request',
    draft: false,
    action: 'edited',
    baseChanged: false,
    needs: skipped,
  };
  // #300's own first read (run 49842111563, job 153578252279): static queued, unit and db in progress.
  const going: PriorJob[] = [
    job('static', null, '2026-12-16T16:09:21Z', 'queued'),
    job('unit', null, '2026-12-16T16:09:01Z'),
    job('db', null, '2026-12-16T16:09:01Z'),
  ];

  /** A fake clock: sleep() moves now(); reads hand out the snapshots in turn, the last one for ever. */
  function harness(snapshots: PriorJob[][]) {
    let clock = 0;
    let reads = 0;
    const slept: number[] = [];
    const lines: string[] = [];
    return {
      readPrior: () => {
        const snapshot = snapshots[Math.min(reads, snapshots.length - 1)] ?? [];
        reads += 1;
        return Promise.resolve(snapshot);
      },
      wait: {
        now: () => clock,
        sleep: (ms: number) => {
          slept.push(ms);
          clock += ms;
          return Promise.resolve();
        },
        log: (line: string) => {
          lines.push(line);
        },
      },
      reads: () => reads,
      slept,
      lines,
    };
  }

  it('waits for the running code run and passes once every job of it succeeded', async () => {
    const h = harness([going, going, allGreen('2026-12-16T16:09:01Z')]);
    expect(await settle(edit, h.readPrior, h.wait)).toEqual([]);
    expect(h.slept).toEqual([POLL_MS, POLL_MS]);
    expect(h.lines[0]).toContain('static, unit, db');
  });

  it('fails when the code run it waited for failed: the wait never turns a red run green', async () => {
    const done = [...allGreen('2026-12-16T16:09:01Z')].map((j) =>
      j.name === 'unit' ? job('unit', 'failure', j.startedAt) : j,
    );
    const h = harness([going, done]);
    expect(await settle(edit, h.readPrior, h.wait)).toEqual([
      'unit: failure in the newest earlier run on this head commit',
    ]);
  });

  it('fails when the code run it waited for was cancelled', async () => {
    const done = [...allGreen('2026-12-16T16:09:01Z')].map((j) =>
      j.name === 'db' ? job('db', 'cancelled', j.startedAt) : j,
    );
    const h = harness([going, done]);
    expect(await settle(edit, h.readPrior, h.wait)).toEqual([
      'db: cancelled in the newest earlier run on this head commit',
    ]);
  });

  it('fails closed at the time limit while the code run is still going', async () => {
    const h = harness([going]);
    expect(await settle(edit, h.readPrior, h.wait)).toEqual([
      'static: still queued in the newest earlier run on this head commit',
      'unit: still in_progress in the newest earlier run on this head commit',
      'db: still in_progress in the newest earlier run on this head commit',
    ]);
    expect(h.slept.reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(RUNNING_LIMIT_MS);
    expect(h.slept.reduce((a, b) => a + b, 0)).toBeLessThan(RUNNING_LIMIT_MS + POLL_MS);
  });

  // #276 (run 49786188510): the edit's run started a second before the push's run, and read no job at all.
  it('waits a short while for a code run that is not visible yet, then decides on it', async () => {
    const h = harness([[], going, allGreen('2026-12-16T11:29:40Z')]);
    expect(await settle(edit, h.readPrior, h.wait)).toEqual([]);
  });

  it('fails after the short limit when no code run of this head ever shows', async () => {
    const h = harness([[]]);
    expect(await settle(edit, h.readPrior, h.wait)).toEqual([
      'static: no earlier run on this head commit',
      'unit: no earlier run on this head commit',
      'db: no earlier run on this head commit',
    ]);
    const waited = h.slept.reduce((a, b) => a + b, 0);
    expect(waited).toBeGreaterThanOrEqual(MISSING_LIMIT_MS);
    expect(waited).toBeLessThan(MISSING_LIMIT_MS + POLL_MS);
    expect(MISSING_LIMIT_MS).toBeLessThan(RUNNING_LIMIT_MS);
  });

  it('does not wait when the head already has its green run (an edit after the code run ended)', async () => {
    const h = harness([allGreen()]);
    expect(await settle(edit, h.readPrior, h.wait)).toEqual([]);
    expect(h.slept).toEqual([]);
    expect(h.reads()).toBe(1);
  });

  it('does not wait when the newest earlier run already failed', async () => {
    const h = harness([[...allGreen(), job('db', 'failure', '2026-12-09T11:00:00Z')]]);
    expect(await settle(edit, h.readPrior, h.wait)).toEqual([
      'db: failure in the newest earlier run on this head commit',
    ]);
    expect(h.slept).toEqual([]);
  });

  it('does not wait when a job of this run failed instead of being skipped', async () => {
    const h = harness([going]);
    expect(
      await settle(
        { ...edit, needs: { ...skipped, unit: { result: 'failure' } } },
        h.readPrior,
        h.wait,
      ),
    ).toContain('unit: failure in this run');
    expect(h.slept).toEqual([]);
  });

  // Review round 1: a failed read of the earlier runs (a GitHub API 5xx) is read again, not a red ci-ok at once.
  it('reads again after a failed read, and decides on the next read that works', async () => {
    const h = harness([going, allGreen('2026-12-16T16:09:01Z')]);
    let calls = 0;
    const flaky = () => {
      calls += 1;
      return calls === 2 ? Promise.reject(new Error('GitHub API /repos: 502')) : h.readPrior();
    };
    expect(await settle(edit, flaky, h.wait)).toEqual([]);
    expect(h.lines.some((line) => line.includes('GitHub API /repos: 502'))).toBe(true);
  });

  it('fails when the reads keep failing past the limit', async () => {
    const h = harness([]);
    const broken = () => Promise.reject(new Error('GitHub API /repos: 503'));
    await expect(settle(edit, broken, h.wait)).rejects.toThrow('GitHub API /repos: 503');
    const waited = h.slept.reduce((a, b) => a + b, 0);
    expect(waited).toBeGreaterThanOrEqual(MISSING_LIMIT_MS);
    expect(waited).toBeLessThan(MISSING_LIMIT_MS + POLL_MS);
  });

  it('never reads earlier runs or waits on a code event, a merge group or a draft', async () => {
    for (const input of [
      { ...edit, action: 'synchronize', needs: green },
      { ...edit, baseChanged: true, needs: skipped },
      { ...edit, event: 'merge_group', action: 'checks_requested', needs: green },
      { ...edit, draft: true },
    ]) {
      const h = harness([going]);
      const expected = decide({ ...input, prior: [] });
      expect(await settle(input, h.readPrior, h.wait)).toEqual(expected);
      expect(h.reads()).toBe(0);
      expect(h.slept).toEqual([]);
    }
  });
});
