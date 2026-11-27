// The free-memory check (B02a; the audit of Thu 26 Nov 2026, T1): before a heavy local job starts, read the
// PC's free memory and say in one or two lines whether the job fits. On 26 Nov every local check hung or timed
// out with 0.5 GB free, and each failure took 15 to 40 minutes to show.
// It is advice with an override, not a gate on one number (the student, Fri 27 Nov 2026): `short` exits 1,
// and --force or COUSJ_MEMORY_CHECK=off turns that into a warning. A meter that cannot read exits 0.
// It closes nothing. A person runs it (pnpm mem, pnpm dev:up:checked, pnpm dev:doctor); no hook, no CI job
// and neither `pnpm verify` nor `pnpm verify:fast` does. With --run it then starts the job's one fixed
// command (RUNS), so `pnpm dev:up:checked --force` reaches the check: pnpm puts extra arguments at the end
// of the script line (review round 1).
// Usage: pnpm mem -- [--for <stack|verify-fast|verify|emulator>] [--force]
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

/**
 * The free memory each job needs before it starts, in GB, and how much of that lives in Docker's VM.
 * Starting values: only the stack's was measured (the VM at 3.8 GB on 26 Nov, the audit's T7); the others
 * are to be corrected once each job's peak is measured on a free PC.
 */
export const JOBS = {
  // The local Supabase stack with Keycloak (pnpm dev:up).
  stack: { gb: 4, inDockerGb: 4 },
  'verify-fast': { gb: 2, inDockerGb: 0 },
  // pnpm verify: the stack, plus the builds and the test runners.
  verify: { gb: 6, inDockerGb: 4 },
  emulator: { gb: 4, inDockerGb: 0 },
} as const;
export type Job = keyof typeof JOBS;

/** The one command --run may start for a job: a fixed line, never built from an argument. */
export const RUNS: Partial<Record<Job, string>> = { stack: 'pnpm dev:up' };

/** Under this much left after the need (1 GB, in tenths of a GB), the verdict is `tight`. */
const ROOM = 10;
const TOP = 5;
/** Docker's VM, as Windows names it (the older and the newer WSL). */
const DOCKER_VM = new Set(['vmmem', 'vmmemwsl']);
const TIME_LIMIT_MS = 15_000;

export interface Holder {
  name: string;
  mb: number;
  count: number;
}

export interface Reading {
  /** Available physical memory: free, plus what the system can drop at once. */
  freeMb: number;
  totalMb: number;
  /** Every program name with its processes' memory summed, biggest first; empty where it is not read. */
  holders: Holder[];
}

/** How the machine is read; the tests give their own, so they start no process and open no file. */
export interface Probe {
  platform: string;
  exec: (file: string, args: readonly string[]) => string;
  readText: (path: string) => string;
}

// One fixed command line (no outside input): the system line in KB, then one line per program name with
// its process count and its working sets summed in bytes. Single quotes only, so no argument needs escaping.
export const POWERSHELL_ARGS: readonly string[] = [
  '-NoProfile',
  '-NonInteractive',
  '-Command',
  [
    '$os = Get-CimInstance Win32_OperatingSystem',
    "'os|' + $os.FreePhysicalMemory + '|' + $os.TotalVisibleMemorySize",
    "Get-Process | Group-Object ProcessName | ForEach-Object { 'p|' + $_.Name + '|' + $_.Count + '|' + [long]($_.Group | Measure-Object WorkingSet64 -Sum).Sum }",
  ].join('; '),
];

const systemProbe: Probe = {
  platform: process.platform,
  exec: (file, args) =>
    execFileSync(file, [...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: TIME_LIMIT_MS,
      windowsHide: true,
    }),
  readText: (path) => readFileSync(path, 'utf8'),
};

const wholeNumber = (text: string | undefined): number | undefined =>
  text !== undefined && /^\d+$/.test(text.trim()) ? Number(text.trim()) : undefined;

/** A program name only: any folder in front of it is dropped, and so is every unusual character. */
function programName(raw: string): string {
  return raw
    .replace(/^.*[\\/]/, '')
    .replace(/[^\w.+ -]/g, '')
    .trim()
    .slice(0, 40);
}

/** The answer of POWERSHELL_ARGS; undefined when its system line is missing or unreadable. */
export function parseWindows(text: string): Reading | undefined {
  let freeKb: number | undefined;
  let totalKb: number | undefined;
  const holders: Holder[] = [];
  for (const line of text.split(/\r?\n/)) {
    const [kind, first, second, third] = line.split('|');
    if (kind === 'os') {
      freeKb = wholeNumber(first);
      totalKb = wholeNumber(second);
    } else if (kind === 'p') {
      const name = programName(first ?? '');
      const count = wholeNumber(second);
      const bytes = wholeNumber(third);
      if (name !== '' && count !== undefined && bytes !== undefined) {
        holders.push({ name, mb: Math.round(bytes / 1_048_576), count });
      }
    }
  }
  if (freeKb === undefined || totalKb === undefined || totalKb === 0) return undefined;
  return {
    freeMb: Math.round(freeKb / 1024),
    totalMb: Math.round(totalKb / 1024),
    holders: holders.sort((a, b) => b.mb - a.mb),
  };
}

/** /proc/meminfo: MemAvailable and MemTotal, in kB. The holders are not read on Linux. */
export function parseMeminfo(text: string): Reading | undefined {
  const freeKb = wholeNumber(/^MemAvailable:\s+(\d+) kB$/m.exec(text)?.[1]);
  const totalKb = wholeNumber(/^MemTotal:\s+(\d+) kB$/m.exec(text)?.[1]);
  if (freeKb === undefined || totalKb === undefined) return undefined;
  return { freeMb: Math.round(freeKb / 1024), totalMb: Math.round(totalKb / 1024), holders: [] };
}

/** The machine's memory now; undefined when it cannot be read (no PowerShell, the time limit, another system). */
export function readMemory(probe: Probe = systemProbe): Reading | undefined {
  try {
    if (probe.platform === 'win32') return parseWindows(probe.exec('powershell', POWERSHELL_ARGS));
    if (probe.platform === 'linux') return parseMeminfo(probe.readText('/proc/meminfo'));
    return undefined;
  } catch {
    // The error is not printed: its message can carry a path.
    return undefined;
  }
}

export interface Verdict {
  level: 'ok' | 'tight' | 'short';
  /** What the job still needs, once what Docker's VM holds is counted as the stack's. */
  needMb: number;
  /** The part of the need counted as held by Docker's VM: an assumption, true if the stack is already up. */
  heldMb: number;
}

/** Tenths of a GB: the figure that is printed, and the one the verdict is judged on (review round 1). */
const tenths = (mb: number): number => Math.round((mb / 1024) * 10);

export function judge(job: Job, reading: Reading): Verdict {
  const { gb: needGb, inDockerGb } = JOBS[job];
  const vmMb = reading.holders
    .filter((holder) => DOCKER_VM.has(holder.name.toLowerCase()))
    .reduce((sum, holder) => sum + holder.mb, 0);
  const heldMb = Math.min(vmMb, inDockerGb * 1024);
  const needMb = needGb * 1024 - heldMb;
  const free = tenths(reading.freeMb);
  // The line prints the need and the credit apart, so the verdict is judged on those two figures.
  const need = needGb * 10 - tenths(heldMb);
  // The VM may hold something else than the stack (another WSL distribution), so the credit never makes
  // under 1 GB free anything but short.
  const level =
    free < need || (heldMb > 0 && free < ROOM) ? 'short' : free < need + ROOM ? 'tight' : 'ok';
  return { level, needMb, heldMb };
}

const gb = (mb: number): string => `${(tenths(mb) / 10).toFixed(1)} GB`;

const top = (reading: Reading): string =>
  reading.holders
    .slice(0, TOP)
    .map((holder) => `${holder.name} ${gb(holder.mb)} (${String(holder.count)})`)
    .join(', ');

const numbers = (reading: Reading): string =>
  `${gb(reading.freeMb)} of ${gb(reading.totalMb)} is free`;

/** The reading in one line, for `pnpm dev:doctor`. */
export function summary(reading: Reading | undefined): string {
  if (reading === undefined) return 'not read (the meter failed)';
  return reading.holders.length === 0
    ? numbers(reading)
    : `${numbers(reading)}; top holders: ${top(reading)}`;
}

const USAGE =
  'memory-check: usage: pnpm mem -- [--for <stack|verify-fast|verify|emulator>] [--force] (--run: stack only)';
const OVERRIDE = 'To go on anyway: --force, or COUSJ_MEMORY_CHECK=off.';

const isJob = (name: string | undefined): name is Job =>
  name !== undefined && Object.hasOwn(JOBS, name);

interface Args {
  job: Job | undefined;
  force: boolean;
  /** The fixed command to start after the verdict (--run), if any. */
  run: string | undefined;
}

/** The arguments, or undefined when they cannot be read: every word is a known flag or a job's name. */
function parse(argv: readonly string[]): Args | undefined {
  let job: Job | undefined;
  let force = false;
  let run = false;
  for (let index = 0; index < argv.length; index += 1) {
    const word = argv[index];
    // `pnpm mem -- --for verify` hands the `--` on.
    if (word === '--') continue;
    if (word === '--force') force = true;
    else if (word === '--run') run = true;
    else {
      const name = argv[index + 1];
      if (word !== '--for' || !isJob(name)) return undefined;
      job = name;
      index += 1;
    }
  }
  const command = job === undefined ? undefined : RUNS[job];
  if (run && command === undefined) return undefined;
  return { job, force, run: run ? command : undefined };
}

/** The whole check: the lines to print and the exit code (0 goes on, 1 is `short`, 2 is a usage error). */
export function memoryCheck(
  argv: readonly string[],
  env: Record<string, string | undefined>,
  probe: Probe = systemProbe,
): { lines: string[]; exit: number } {
  const args = parse(argv);
  if (args === undefined) return { lines: [USAGE], exit: 2 };
  const { job } = args;
  const reading = readMemory(probe);
  if (reading === undefined) {
    return {
      lines: [
        'memory-check: free memory could not be read (the meter failed, not the job). Going on.',
      ],
      exit: 0,
    };
  }
  const holders = top(reading);
  if (job === undefined) {
    const each = Object.keys(JOBS)
      .filter(isJob)
      .map((name) => {
        // The credit is an assumption: when it changes a verdict, the line gives both.
        const { level } = judge(name, reading);
        const without = judge(name, { ...reading, holders: [] }).level;
        return level === without
          ? `${name}: ${level}`
          : `${name}: ${level} if the stack is already up, else ${without}`;
      });
    return {
      lines: [
        `memory-check: ${numbers(reading)}. ${each.join('; ')}.`,
        ...(holders === '' ? [] : [`  Top holders: ${holders}.`]),
      ],
      exit: 0,
    };
  }

  const { level, heldMb } = judge(job, reading);
  const held =
    heldMb === 0
      ? ''
      : ` (${gb(heldMb)} held by the Docker VM is counted as the stack's, if the stack is already up)`;
  // Short by the 1 GB rule alone: the figures say the need is met, so the line names the rule.
  const byRule =
    level === 'short' && tenths(reading.freeMb) >= JOBS[job].gb * 10 - tenths(heldMb)
      ? '; under 1 GB free is short whatever the VM holds'
      : '';
  const head = `memory-check: ${level} for ${job}. ${numbers(reading)}; it needs about ${String(JOBS[job].gb)} GB${held}${byRule}`;
  if (level !== 'short') {
    const tail = level === 'tight' ? ', which leaves under 1 GB of room. Going on.' : '.';
    return {
      lines: [`${head}${tail}`, ...(holders === '' ? [] : [`  Top holders: ${holders}.`])],
      exit: 0,
    };
  }
  // The person's own override; no script and no hook sets it.
  const forced = args.force
    ? '--force'
    : env['COUSJ_MEMORY_CHECK'] === 'off'
      ? 'COUSJ_MEMORY_CHECK is off'
      : undefined;
  const what =
    holders === ''
      ? 'Closing other programs would free memory.'
      : `Holding the memory: ${holders}. Closing some of these would free it.`;
  if (forced !== undefined) {
    return {
      lines: [
        `${head}. It will probably hang or time out. Going on anyway (${forced}).`,
        `  ${what}`,
      ],
      exit: 0,
    };
  }
  return {
    lines: [
      `${head}. It will probably hang or time out, so nothing was started.`,
      `  ${what} ${OVERRIDE}`,
    ],
    exit: 1,
  };
}

/**
 * The check, then the job's fixed command when --run asks for it and the check goes on (ok, tight, an
 * override, or a meter that failed). `start` runs a command line and gives spawnSync's result.
 */
export function checkAndRun(
  argv: readonly string[],
  env: Record<string, string | undefined>,
  probe: Probe,
  start: (commandLine: string) => { status: number | null; error?: unknown },
  print: (line: string, exit: number) => void,
): number {
  const { lines, exit } = memoryCheck(argv, env, probe);
  for (const line of lines) print(line, exit);
  const command = parse(argv)?.run;
  if (exit !== 0 || command === undefined) return exit;
  const result = start(command);
  const { error } = result;
  if (error !== undefined) {
    // The error's code alone: its message can carry a path.
    const code: unknown =
      typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
    const reason = typeof code === 'string' && /^[A-Z0-9_]+$/.test(code) ? code : 'unknown error';
    print(`memory-check: ${command} could not be started (${reason}).`, 1);
    return 1;
  }
  return result.status ?? 1;
}

/* v8 ignore next -- @preserve */
function main(): void {
  process.exitCode = checkAndRun(
    process.argv.slice(2),
    process.env,
    systemProbe,
    // A line of RUNS only; through the shell, since pnpm is a .cmd file on Windows.
    (commandLine) => spawnSync(commandLine, { shell: true, stdio: 'inherit' }),
    (line, exit) => {
      if (exit === 0) console.log(line);
      else console.error(line);
    },
  );
}

/* v8 ignore next -- @preserve */
if (import.meta.main) main();
