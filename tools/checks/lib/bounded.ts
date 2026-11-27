// Runs a command with a time limit (audit of 26 Nov 2026, T2). At the limit it ends the command and
// everything the command started, and the result says so: a run stopped for time is a failure, never a pass.
// It is asynchronous on purpose: a synchronous call blocks Node, and on Windows spawnSync's own timeout ends
// only the first process, so a child that lives on keeps the output pipe open and the call never returns.
// The spawner, the kill and the clock are injected, so the tests start nothing.
import { execFileSync, spawn } from 'node:child_process';

export interface BoundedOptions {
  /** The command's fixed name in the message. Never built from the command's output or the environment. */
  label: string;
  limitMs: number;
  cwd?: string;
  /** Extra clean-up at the limit, e.g. `docker rm -f <name>`: ending docker.exe does not stop a container. */
  onLimit?: () => void;
}

export interface BoundedResult {
  /** The exit code; null when the command was stopped (always null when `timedOut`) or never started. */
  status: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  error?: Error;
}

interface Output {
  on(event: 'data', listener: (chunk: Buffer) => void): unknown;
}

export interface BoundedChild {
  pid?: number | undefined;
  stdout: Output | null;
  stderr: Output | null;
  on(event: 'error', listener: (error: Error) => void): unknown;
  on(event: 'close', listener: (status: number | null) => void): unknown;
}

export interface SpawnOptions {
  cwd: string | undefined;
  /** True outside Windows: the command gets its own process group, so the group can be ended. */
  detached: boolean;
  stdio: ['ignore', 'pipe', 'pipe'];
  windowsHide: true;
}

export interface BoundedDeps {
  platform: string;
  spawn: (file: string, args: readonly string[], options: SpawnOptions) => BoundedChild;
  /** Runs taskkill. */
  exec: (file: string, args: readonly string[]) => void;
  /** Ends a process group by its leader's id. */
  killGroup: (pid: number) => void;
  setTimer: (run: () => void, ms: number) => unknown;
  clearTimer: (timer: unknown) => void;
}

/** How long a killed command gets to close its pipes before the result is given anyway. */
export const KILL_GRACE_MS = 5000;

/** The exit code of a script whose command was stopped at its limit. */
export const TIME_LIMIT_EXIT = 3;

// The real spawner, kill and clock. The tests inject their own, so these few lines run only in a script.
const REAL: BoundedDeps = {
  platform: process.platform,
  spawn: (file, args, options) => spawn(file, [...args], options),
  exec: (file, args) =>
    void execFileSync(file, [...args], { stdio: 'ignore', timeout: 10_000, windowsHide: true }),
  killGroup: (pid) => void process.kill(-pid, 'SIGKILL'),
  setTimer: (run, ms) => setTimeout(run, ms),
  clearTimer: (timer) => {
    clearTimeout(timer as NodeJS.Timeout);
  },
};

/** Ends a process and everything it started: taskkill /t /f on Windows, the process group elsewhere. */
function killTree(pid: number | undefined, deps: BoundedDeps): void {
  if (pid === undefined) return;
  if (deps.platform === 'win32') deps.exec('taskkill', ['/pid', String(pid), '/t', '/f']);
  else deps.killGroup(pid);
}

/** Runs one step of the clean-up; a step that fails (the process is already gone) must not stop the rest. */
function attempt(step: () => void): void {
  try {
    step();
  } catch {
    /* the limit is reported whatever the clean-up did */
  }
}

export function bounded(
  file: string,
  args: readonly string[],
  options: BoundedOptions,
  deps: BoundedDeps = REAL,
): Promise<BoundedResult> {
  return new Promise((resolve, reject) => {
    if (!(options.limitMs > 0) || !Number.isFinite(options.limitMs)) {
      reject(new Error('bounded: the limit must be a positive number of ms'));
      return;
    }
    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];
    const timers: unknown[] = [];
    let timedOut = false;
    let done = false;
    const finish = (status: number | null, error?: Error): void => {
      if (done) return;
      done = true;
      for (const timer of timers) deps.clearTimer(timer);
      resolve({
        status: timedOut ? null : status,
        stdout: Buffer.concat(stdout).toString('utf8'),
        stderr: Buffer.concat(stderr).toString('utf8'),
        timedOut,
        ...(error === undefined ? {} : { error }),
      });
    };
    let child: BoundedChild;
    try {
      child = deps.spawn(file, args, {
        cwd: options.cwd,
        detached: deps.platform !== 'win32',
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
      });
    } catch (error) {
      finish(null, error as Error);
      return;
    }
    child.stdout?.on('data', (chunk) => stdout.push(chunk));
    child.stderr?.on('data', (chunk) => stderr.push(chunk));
    child.on('error', (error) => {
      finish(null, error);
    });
    child.on('close', (status) => {
      finish(status);
    });
    timers.push(
      deps.setTimer(() => {
        timedOut = true;
        attempt(() => {
          killTree(child.pid, deps);
        });
        attempt(() => options.onLimit?.());
        // A pipe that something still holds open must not keep the caller waiting.
        timers.push(
          deps.setTimer(() => {
            finish(null);
          }, KILL_GRACE_MS),
        );
      }, options.limitMs),
    );
  });
}

const limitText = (ms: number): string =>
  ms % 60_000 === 0 ? `${String(ms / 60_000)} min` : `${String(Math.round(ms / 1000))} s`;

/** The one line a script prints when its command was stopped at the limit. */
export const limitMessage = (label: string, limitMs: number): string =>
  `${label}: stopped at its time limit of ${limitText(limitMs)}, because it ran too long. ` +
  'This is a failure with no result, not a finding of the check: the command hung or the PC is too busy. ' +
  'Free some memory, then run it again.';
