import { EventEmitter } from 'node:events';
import { describe, expect, it } from 'vitest';
import {
  bounded,
  KILL_GRACE_MS,
  limitMessage,
  TIME_LIMIT_EXIT,
  type BoundedDeps,
} from './bounded.ts';

// Nothing real is started: the spawner, the tree-kill and the clock are all injected.
class FakeChild extends EventEmitter {
  pid: number | undefined = 4242;
  stdout = new EventEmitter();
  stderr = new EventEmitter();
}

interface Timer {
  run: () => void;
  at: number;
  cleared: boolean;
}

function harness(platform: string, overrides: Partial<BoundedDeps> = {}) {
  const child = new FakeChild();
  const spawned: { file: string; args: readonly string[]; detached: boolean }[] = [];
  const execs: { file: string; args: readonly string[] }[] = [];
  const groups: number[] = [];
  const timers: Timer[] = [];
  let now = 0;
  const deps: BoundedDeps = {
    platform,
    spawn: (file, args, options) => {
      spawned.push({ file, args, detached: options.detached });
      return child;
    },
    exec: (file, args) => void execs.push({ file, args }),
    killGroup: (pid) => void groups.push(pid),
    setTimer: (run, ms) => {
      const timer = { run, at: now + ms, cleared: false };
      timers.push(timer);
      return timer;
    },
    clearTimer: (timer) => {
      (timer as Timer).cleared = true;
    },
    ...overrides,
  };
  /** Moves the clock on and runs every timer that comes due on the way, each at its own time. */
  const advance = (ms: number): void => {
    const target = now + ms;
    for (;;) {
      const due = timers
        .filter((timer) => !timer.cleared && timer.at <= target)
        .sort((first, second) => first.at - second.at)[0];
      if (due === undefined) break;
      now = Math.max(now, due.at);
      due.cleared = true;
      due.run();
    }
    now = target;
  };
  const pending = (): number => timers.filter((timer) => !timer.cleared).length;
  return { child, spawned, execs, groups, deps, advance, pending };
}

const LIMIT = 15 * 60_000;
const options = { label: 'semgrep: the scan', limitMs: LIMIT };

describe('bounded: a command that ends in time', () => {
  it('passes the exit code and the output through unchanged, and kills nothing', async () => {
    const h = harness('win32');
    const run = bounded('docker', ['run', '--rm', 'image'], options, h.deps);
    h.child.stdout.emit('data', Buffer.from('1.179'));
    h.child.stdout.emit('data', Buffer.from('.0\n'));
    h.child.stderr.emit('data', Buffer.from('a warning\n'));
    h.child.emit('close', 7);
    expect(await run).toEqual({
      status: 7,
      stdout: '1.179.0\n',
      stderr: 'a warning\n',
      timedOut: false,
    });
    expect(h.spawned).toEqual([
      { file: 'docker', args: ['run', '--rm', 'image'], detached: false },
    ]);
    expect(h.execs).toEqual([]);
    expect(h.groups).toEqual([]);
    expect(h.pending()).toBe(0);
  });

  it('keeps a character whole when it arrives cut in two', async () => {
    const h = harness('linux');
    const run = bounded('docker', [], options, h.deps);
    const bytes = Buffer.from('é');
    h.child.stdout.emit('data', bytes.subarray(0, 1));
    h.child.stdout.emit('data', bytes.subarray(1));
    h.child.emit('close', 0);
    expect((await run).stdout).toBe('é');
  });

  it('does not fire the limit one millisecond before it', async () => {
    const h = harness('win32');
    const run = bounded('docker', [], options, h.deps);
    h.advance(LIMIT - 1);
    h.child.emit('close', 0);
    expect(await run).toMatchObject({ status: 0, timedOut: false });
    expect(h.execs).toEqual([]);
  });
});

describe('bounded: a command that passes its limit', () => {
  it('ends the whole tree with taskkill on Windows and never reports a pass', async () => {
    const h = harness('win32');
    const run = bounded('docker', ['run'], options, h.deps);
    h.advance(LIMIT);
    expect(h.execs).toEqual([{ file: 'taskkill', args: ['/pid', '4242', '/t', '/f'] }]);
    expect(h.groups).toEqual([]);
    // Even if the killed command then closes with 0, a run stopped for time is a failure.
    h.child.emit('close', 0);
    expect(await run).toEqual({ status: null, stdout: '', stderr: '', timedOut: true });
    expect(h.pending()).toBe(0);
  });

  it('ends the process group elsewhere, which the command got by starting detached', async () => {
    const h = harness('linux');
    const run = bounded('docker', ['run'], options, h.deps);
    expect(h.spawned[0]?.detached).toBe(true);
    h.advance(LIMIT);
    expect(h.groups).toEqual([4242]);
    expect(h.execs).toEqual([]);
    h.child.emit('close', null);
    expect(await run).toMatchObject({ status: null, timedOut: true });
  });

  it('runs the extra clean-up of the caller at the limit, and only then', async () => {
    const h = harness('win32');
    let cleaned = 0;
    const run = bounded('docker', [], { ...options, onLimit: () => (cleaned += 1) }, h.deps);
    h.advance(LIMIT - 1);
    expect(cleaned).toBe(0);
    h.advance(1);
    expect(cleaned).toBe(1);
    h.child.emit('close', 1);
    await run;
  });

  it.each(['win32', 'linux'])(
    'does not hang when the kill itself fails and nothing closes (%s)',
    async (platform) => {
      const failing = (): never => {
        throw new Error('the kill failed');
      };
      const h = harness(platform, { exec: failing, killGroup: failing });
      const run = bounded('docker', [], { ...options, onLimit: failing }, h.deps);
      h.child.stdout.emit('data', Buffer.from('half an answer'));
      h.advance(LIMIT);
      h.advance(KILL_GRACE_MS);
      expect(await run).toEqual({
        status: null,
        stdout: 'half an answer',
        stderr: '',
        timedOut: true,
      });
    },
  );

  it('kills nothing when the command never got a process id', async () => {
    const h = harness('win32');
    h.child.pid = undefined;
    const run = bounded('docker', [], options, h.deps);
    h.advance(LIMIT + KILL_GRACE_MS);
    expect(await run).toMatchObject({ status: null, timedOut: true });
    expect(h.execs).toEqual([]);
  });
});

describe('bounded: a command that cannot start', () => {
  it('reports the error the child gives, and clears the limit', async () => {
    const h = harness('win32');
    const run = bounded('docker', [], options, h.deps);
    const error = new Error('spawn docker ENOENT');
    h.child.emit('error', error);
    expect(await run).toEqual({ status: null, stdout: '', stderr: '', timedOut: false, error });
    expect(h.pending()).toBe(0);
  });

  it('reports the error when the spawner itself throws', async () => {
    const error = new Error('spawn EINVAL');
    const h = harness('win32', {
      spawn: () => {
        throw error;
      },
    });
    expect(await bounded('docker', [], options, h.deps)).toEqual({
      status: null,
      stdout: '',
      stderr: '',
      timedOut: false,
      error,
    });
    expect(h.pending()).toBe(0);
  });

  it('refuses a limit that is not a positive number, before it starts anything', async () => {
    const h = harness('win32');
    for (const limitMs of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      await expect(bounded('docker', [], { label: 'x', limitMs }, h.deps)).rejects.toThrow(
        'bounded: the limit must be a positive number of ms',
      );
    }
    expect(h.spawned).toEqual([]);
  });
});

describe('limitMessage', () => {
  it('is one fixed line: the name, the limit, and that it was stopped for running too long', () => {
    expect(limitMessage('semgrep: the scan', LIMIT)).toBe(
      'semgrep: the scan: stopped at its time limit of 15 min, because it ran too long. This is a failure with no result, not a finding of the check: the command hung or the PC is too busy. Free some memory, then run it again.',
    );
    expect(limitMessage('probe', 30_000)).toContain('time limit of 30 s,');
    expect(limitMessage('probe', 90_000)).toContain('time limit of 90 s,');
    expect(limitMessage('probe', 30_000)).not.toContain('\n');
  });

  it('exits with a code of its own, which is not zero', () => {
    expect(TIME_LIMIT_EXIT).toBe(3);
  });
});
