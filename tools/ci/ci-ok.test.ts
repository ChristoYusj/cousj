import { describe, expect, it } from 'vitest';
import { decide, editOnly, type PriorJob } from './ci-ok.ts';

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
