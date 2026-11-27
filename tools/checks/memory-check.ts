// The free-memory check (B02a; the audit of Thu 26 Nov 2026, T1): before a heavy local job starts, read the
// PC's free memory and say in one or two lines whether the job fits. On 26 Nov every local check hung or timed
// out with 0.5 GB free, and each failure took 15 to 40 minutes to show.
// It is advice with an override, not a gate on one number (the student, Fri 27 Nov 2026): `short` exits 1,
// and --force or COUSJ_MEMORY_CHECK=off turns that into a warning. A meter that cannot read exits 0.
// It starts nothing and closes nothing. A person runs it (pnpm mem, pnpm dev:up:checked, pnpm dev:doctor);
// no hook, no CI job and neither `pnpm verify` nor `pnpm verify:fast` does.
// Usage: pnpm mem -- [--for <stack|verify-fast|verify|emulator>] [--force]
import { execFileSync } from 'node:child_process';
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

/** Under this much left after the need, the verdict is `tight`. */
const ROOM_MB = 1024;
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
  /** What the job still needs, once what Docker's VM already holds is taken off. */
  needMb: number;
  /** The part of the need that Docker's VM already holds (a stack that is up, for example). */
  heldMb: number;
}

export function judge(job: Job, reading: Reading): Verdict {
  const { gb, inDockerGb } = JOBS[job];
  const vmMb = reading.holders
    .filter((holder) => DOCKER_VM.has(holder.name.toLowerCase()))
    .reduce((sum, holder) => sum + holder.mb, 0);
  const heldMb = Math.min(vmMb, inDockerGb * 1024);
  const needMb = gb * 1024 - heldMb;
  const level =
    reading.freeMb < needMb ? 'short' : reading.freeMb < needMb + ROOM_MB ? 'tight' : 'ok';
  return { level, needMb, heldMb };
}

const gb = (mb: number): string => `${(mb / 1024).toFixed(1)} GB`;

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
  'memory-check: usage: pnpm mem -- [--for <stack|verify-fast|verify|emulator>] [--force]';
const OVERRIDE = 'To go on anyway: --force, or COUSJ_MEMORY_CHECK=off.';

const isJob = (name: string | undefined): name is Job =>
  name !== undefined && Object.hasOwn(JOBS, name);

/** The job named by --for (undefined when none is), or 'usage' when the arguments cannot be read. */
function jobOf(argv: readonly string[]): Job | undefined | 'usage' {
  let job: Job | undefined;
  for (let index = 0; index < argv.length; index += 1) {
    // `pnpm mem -- --for verify` hands the `--` on.
    if (argv[index] === '--force' || argv[index] === '--') continue;
    const name = argv[index + 1];
    if (argv[index] !== '--for' || !isJob(name)) return 'usage';
    job = name;
    index += 1;
  }
  return job;
}

/** The whole check: the lines to print and the exit code (0 goes on, 1 is `short`, 2 is a usage error). */
export function memoryCheck(
  argv: readonly string[],
  env: Record<string, string | undefined>,
  probe: Probe = systemProbe,
): { lines: string[]; exit: number } {
  const job = jobOf(argv);
  if (job === 'usage') return { lines: [USAGE], exit: 2 };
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
      .map((name) => `${name}: ${judge(name, reading).level}`);
    return {
      lines: [
        `memory-check: ${numbers(reading)}. ${each.join(', ')}.`,
        ...(holders === '' ? [] : [`  Top holders: ${holders}.`]),
      ],
      exit: 0,
    };
  }

  const { level, heldMb } = judge(job, reading);
  const held = heldMb === 0 ? '' : ` (the Docker VM already holds ${gb(heldMb)} of it)`;
  const head = `memory-check: ${level} for ${job}. ${numbers(reading)}; it needs about ${String(JOBS[job].gb)} GB${held}`;
  if (level !== 'short') {
    const tail = level === 'tight' ? ', which leaves under 1 GB of room. Going on.' : '.';
    return {
      lines: [`${head}${tail}`, ...(holders === '' ? [] : [`  Top holders: ${holders}.`])],
      exit: 0,
    };
  }
  // The person's own override; no script and no hook sets it.
  const forced = argv.includes('--force')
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

/* v8 ignore next -- @preserve */
function main(): void {
  const { lines, exit } = memoryCheck(process.argv.slice(2), process.env);
  for (const line of lines) {
    if (exit === 0) console.log(line);
    else console.error(line);
  }
  process.exitCode = exit;
}

/* v8 ignore next -- @preserve */
if (import.meta.main) main();
