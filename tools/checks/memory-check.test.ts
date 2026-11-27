// B02a (the audit of Thu 26 Nov 2026, T1): the free-memory check before a heavy local job. Every reading
// below comes from an injected reader, so no process starts and no file of the machine is read. The numbers
// and the program names are fictitious.
import { describe, expect, it } from 'vitest';
import { read } from './lib/repo.ts';
import {
  JOBS,
  POWERSHELL_ARGS,
  RUNS,
  checkAndRun,
  type Probe,
  type Reading,
  judge,
  memoryCheck,
  parseMeminfo,
  parseWindows,
  readMemory,
  summary,
} from './memory-check.ts';

const GB = 1024;
const USAGE_LINE =
  'memory-check: usage: pnpm mem -- [--for <stack|verify-fast|verify|emulator>] [--force] (--run: stack only)';

// What the PowerShell line prints: the system line (free and total, in KB), then one line per program name
// (the name, how many processes, their working sets summed, in bytes).
const WINDOWS_SAMPLE = [
  'os|1048576|16462848',
  'p|chrome|24|3221225472',
  'p|node|14|2147483648',
  'p|qemu-system-x86_64|1|4294967296',
  'p|vmmemWSL|1|4080218931',
  'p|Code|9|1610612736',
  'p|explorer|1|209715200',
  'p|Idle|1|8192',
  '',
].join('\r\n');

const MEMINFO_SAMPLE = [
  'MemTotal:       16303428 kB',
  'MemFree:         1203456 kB',
  'MemAvailable:    9437184 kB',
  'Buffers:          204800 kB',
  '',
].join('\n');

/** A machine with this much free memory of 16 GB, and these holders. */
const reading = (freeMb: number, holders: Reading['holders'] = []): Reading => ({
  freeMb,
  totalMb: 16 * GB,
  holders,
});

/** A Windows machine whose PowerShell answers `text`; `asked` collects what was run. */
function windows(text: string, asked: { file: string; args: readonly string[] }[] = []): Probe {
  return {
    platform: 'win32',
    exec: (file, args) => {
      asked.push({ file, args });
      return text;
    },
    readText: () => {
      throw new Error('a Windows reading opens no file');
    },
  };
}

function linux(text: string): Probe {
  return {
    platform: 'linux',
    exec: () => {
      throw new Error('a Linux reading starts no process');
    },
    readText: (path) => {
      expect(path).toBe('/proc/meminfo');
      return text;
    },
  };
}

/** A Windows machine with `freeMb` free and the sample's holders. */
const windowsWith = (freeMb: number): Probe =>
  windows(WINDOWS_SAMPLE.replace('os|1048576|', `os|${String(freeMb * 1024)}|`));

describe('the Windows parser', () => {
  it('reads free and total memory in MB and the holders by program name, biggest first', () => {
    const parsed = parseWindows(WINDOWS_SAMPLE);
    expect(parsed?.freeMb).toBe(1024);
    expect(parsed?.totalMb).toBe(16077);
    expect(parsed?.holders.slice(0, 3)).toEqual([
      { name: 'qemu-system-x86_64', mb: 4096, count: 1 },
      { name: 'vmmemWSL', mb: 3891, count: 1 },
      { name: 'chrome', mb: 3072, count: 24 },
    ]);
    expect(parsed?.holders).toHaveLength(7);
  });

  it('gives nothing when the system line is missing or is not two numbers', () => {
    expect(parseWindows('')).toBeUndefined();
    expect(parseWindows('p|node|1|1048576\n')).toBeUndefined();
    expect(parseWindows('os|many|16462848\n')).toBeUndefined();
    expect(parseWindows('os|1048576|0\n')).toBeUndefined();
    expect(parseWindows('Get-CimInstance : Access denied\n')).toBeUndefined();
  });

  it('skips a holder line it cannot read and keeps the rest', () => {
    const parsed = parseWindows(
      'os|1048576|16462848\np|node|two|x\np||1|1048576\np|chrome|2|2097152\n',
    );
    expect(parsed?.holders).toEqual([{ name: 'chrome', mb: 2, count: 2 }]);
  });

  it('keeps only a program name: a folder in front of it is dropped', () => {
    const parsed = parseWindows(
      'os|1048576|16462848\np|C:\\Users\\student\\tools\\helper|1|1048576\np|/home/student/bin/worker|1|2097152\n',
    );
    expect(parsed?.holders.map((holder) => holder.name)).toEqual(['worker', 'helper']);
  });
});

describe('the Linux parser', () => {
  it('reads MemAvailable and MemTotal in MB, with no holders', () => {
    expect(parseMeminfo(MEMINFO_SAMPLE)).toEqual({ freeMb: 9216, totalMb: 15921, holders: [] });
  });

  it('gives nothing without MemAvailable or MemTotal', () => {
    expect(parseMeminfo('MemTotal:       16303428 kB\nMemFree: 1203456 kB\n')).toBeUndefined();
    expect(parseMeminfo('MemAvailable:    9437184 kB\n')).toBeUndefined();
    expect(parseMeminfo('')).toBeUndefined();
  });
});

describe('the reader', () => {
  it('asks PowerShell on Windows, with one fixed command line and no profile', () => {
    const asked: { file: string; args: readonly string[] }[] = [];
    expect(readMemory(windows(WINDOWS_SAMPLE, asked))?.freeMb).toBe(1024);
    expect(asked).toEqual([{ file: 'powershell', args: POWERSHELL_ARGS }]);
    expect(POWERSHELL_ARGS.slice(0, 3)).toEqual(['-NoProfile', '-NonInteractive', '-Command']);
    expect(POWERSHELL_ARGS[3]).toContain('Get-CimInstance Win32_OperatingSystem');
    expect(POWERSHELL_ARGS[3]).toContain('FreePhysicalMemory');
    expect(POWERSHELL_ARGS[3]).toContain('TotalVisibleMemorySize');
    expect(POWERSHELL_ARGS[3]).toContain('Get-Process');
    expect(POWERSHELL_ARGS[3]).toContain('WorkingSet64');
    // The check reads; it never closes a program.
    expect(POWERSHELL_ARGS[3]).not.toMatch(/Stop-Process|taskkill|\bkill\b/i);
  });

  it('reads /proc/meminfo on Linux and starts no process', () => {
    expect(readMemory(linux(MEMINFO_SAMPLE))).toEqual({
      freeMb: 9216,
      totalMb: 15921,
      holders: [],
    });
  });

  it('gives nothing when the command fails, the file is missing or the system is another one', () => {
    const failing: Probe = {
      platform: 'win32',
      exec: () => {
        throw new Error('spawnSync powershell ENOENT');
      },
      readText: () => '',
    };
    expect(readMemory(failing)).toBeUndefined();
    expect(
      readMemory({ ...failing, platform: 'linux', readText: () => 'nothing' }),
    ).toBeUndefined();
    expect(
      readMemory({
        ...failing,
        platform: 'linux',
        readText: () => {
          throw new Error('ENOENT');
        },
      }),
    ).toBeUndefined();
    expect(readMemory({ ...windows(WINDOWS_SAMPLE), platform: 'darwin' })).toBeUndefined();
  });
});

describe('the needs', () => {
  it('has one starting value in GB for each heavy job', () => {
    expect(Object.keys(JOBS)).toEqual(['stack', 'verify-fast', 'verify', 'emulator']);
    expect(JOBS.stack.gb).toBe(4);
    expect(JOBS['verify-fast'].gb).toBe(2);
    expect(JOBS.verify.gb).toBe(6);
    expect(JOBS.emulator.gb).toBe(4);
  });
});

// Review round 1: the verdict is judged on the figures that are printed, rounded to 0.1 GB, so a line never
// shows "4.0 GB is free; it needs about 4 GB" and calls that short. 52 MB under a whole GB prints as x.9.
describe.each(Object.entries(JOBS))('the verdict for %s', (name, { gb }) => {
  const job = name as keyof typeof JOBS;
  const need = gb * GB;
  const at = (freeMb: number): { lines: string[]; exit: number } =>
    memoryCheck(
      ['--for', job],
      {},
      linux(`MemTotal: 16777216 kB\nMemAvailable: ${String(freeMb * 1024)} kB\n`),
    );

  it('is short when the printed free figure is under the need', () => {
    expect(judge(job, reading(need - 52)).level).toBe('short');
    expect(judge(job, reading(0)).level).toBe('short');
  });

  it('is tight from the need, as printed, up to under the need plus 1 GB', () => {
    expect(judge(job, reading(need - 51)).level).toBe('tight');
    expect(judge(job, reading(need - 1)).level).toBe('tight');
    expect(judge(job, reading(need)).level).toBe('tight');
    expect(judge(job, reading(need + GB - 52)).level).toBe('tight');
  });

  it('is ok from the need plus 1 GB, as printed', () => {
    expect(judge(job, reading(need + GB - 51)).level).toBe('ok');
    expect(judge(job, reading(need + GB)).level).toBe('ok');
    expect(judge(job, reading(16 * GB)).level).toBe('ok');
  });

  it('exits 0 when ok or tight, and 1 when short', () => {
    expect(at(need + GB).exit).toBe(0);
    expect(at(need).exit).toBe(0);
    expect(at(need - 1).exit).toBe(0);
    expect(at(need - 52).exit).toBe(1);
  });

  it('never prints equal figures on a short line', () => {
    expect(at(need - 1).lines[0]).toBe(
      `memory-check: tight for ${job}. ${String(gb)}.0 GB of 16.0 GB is free; it needs about ${String(gb)} GB, which leaves under 1 GB of room. Going on.`,
    );
    expect(at(need - 52).lines[0]).toContain(
      `short for ${job}. ${String(gb - 1)}.9 GB of 16.0 GB is free; it needs about ${String(gb)} GB.`,
    );
  });
});

// The local stack and the stack part of `pnpm verify` live in Docker's VM (vmmem, vmmemWSL). What that VM
// holds is counted as the stack's, so a stack that is already up is not called short. It is an assumption
// (review round 1): the VM may hold another WSL distribution's memory. So with that credit, under 1 GB free
// is short whatever the VM holds, and the line says "if the stack is already up".
describe('the memory the Docker VM holds', () => {
  const vm = (mb: number, name = 'vmmemWSL'): Reading['holders'] => [{ name, mb, count: 1 }];

  it('counts toward the stack, up to the whole need', () => {
    expect(judge('stack', reading(1177, vm(3891)))).toEqual({
      level: 'tight',
      needMb: 205,
      heldMb: 3891,
    });
    expect(judge('stack', reading(1178, vm(3891))).level).toBe('ok');
    expect(judge('stack', reading(1024, vm(8192)))).toEqual({
      level: 'ok',
      needMb: 0,
      heldMb: 4096,
    });
    expect(judge('stack', reading(4044, vm(0))).level).toBe('short');
  });

  it('is short under 1 GB free, whatever the VM holds', () => {
    expect(judge('stack', reading(0, vm(8192)))).toEqual({
      level: 'short',
      needMb: 0,
      heldMb: 4096,
    });
    expect(judge('stack', reading(972, vm(8192))).level).toBe('short');
    expect(judge('stack', reading(972, vm(3891))).level).toBe('short');
    expect(judge('stack', reading(973, vm(3891))).level).toBe('tight');
    expect(judge('verify', reading(972, vm(8192))).level).toBe('short');
  });

  it('counts toward the part of pnpm verify that runs in it, and no further', () => {
    expect(judge('verify', reading(2 * GB, vm(8192)))).toEqual({
      level: 'tight',
      needMb: 2 * GB,
      heldMb: 4 * GB,
    });
    expect(judge('verify', reading(2 * GB - 52, vm(8192))).level).toBe('short');
  });

  it('counts for neither the quick check nor the emulator', () => {
    expect(judge('verify-fast', reading(GB, vm(8192)))).toEqual({
      level: 'short',
      needMb: 2 * GB,
      heldMb: 0,
    });
    expect(judge('emulator', reading(GB, vm(8192))).level).toBe('short');
  });

  it('knows the VM by both of its names, whatever the case', () => {
    expect(judge('stack', reading(GB, vm(4096, 'Vmmem'))).level).toBe('ok');
    expect(judge('stack', reading(GB, vm(4096, 'vmmemwsl'))).level).toBe('ok');
    expect(judge('stack', reading(GB, vm(4096, 'qemu-system-x86_64'))).level).toBe('short');
  });

  it('prints the credit as an assumption, on a tight line and on a short one', () => {
    const credit =
      "it needs about 4 GB (3.8 GB held by the Docker VM is counted as the stack's, if the stack is already up)";
    const tight = memoryCheck(['--for', 'stack'], {}, windowsWith(1 * GB));
    expect(tight.exit).toBe(0);
    expect(tight.lines[0]).toBe(
      `memory-check: tight for stack. 1.0 GB of 15.7 GB is free; ${credit}, which leaves under 1 GB of room. Going on.`,
    );
    const short = memoryCheck(['--for', 'stack'], {}, windowsWith(0));
    expect(short.exit).toBe(1);
    expect(short.lines[0]).toBe(
      `memory-check: short for stack. 0.0 GB of 15.7 GB is free; ${credit}. It will probably hang or time out, so nothing was started.`,
    );
    expect(tight.lines.concat(short.lines).join(' ')).not.toContain('already holds');
  });
});

// Review round 1: `pnpm dev:up:checked --force` never reached the check, since pnpm puts extra arguments at
// the end of the script line and the line ended with `&& pnpm dev:up`. With --run the check itself starts
// the job's one fixed command, so the override it prints is true for the way it was started.
describe('--run: the check starts the job itself', () => {
  const free = (gbFree: number): Probe =>
    linux(`MemTotal: 16777216 kB\nMemAvailable: ${String(gbFree * GB * 1024)} kB\n`);
  const start = (
    argv: string[],
    env: Record<string, string | undefined>,
    probe: Probe,
    code = 0,
  ): { exit: number; events: string[] } => {
    const events: string[] = [];
    const exit = checkAndRun(
      argv,
      env,
      probe,
      (commandLine) => {
        events.push(`start: ${commandLine}`);
        return code;
      },
      (line) => {
        events.push(line);
      },
    );
    return { exit, events };
  };
  const started = (events: string[]): string[] =>
    events.filter((event) => event.startsWith('start: '));

  it('has one fixed command, for the stack alone', () => {
    expect(RUNS).toEqual({ stack: 'pnpm dev:up' });
    expect(
      (JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts[
        'dev:up:checked'
      ],
    ).toBe('node tools/checks/memory-check.ts --for stack --run');
  });

  it('starts nothing and exits 1 when memory is short, and its advice is true', () => {
    const { exit, events } = start(['--for', 'stack', '--run'], {}, free(1));
    expect(exit).toBe(1);
    expect(started(events)).toEqual([]);
    expect(events.at(-1)).toContain('To go on anyway: --force, or COUSJ_MEMORY_CHECK=off.');
  });

  it('starts it when short with --force, as pnpm dev:up:checked --force gives it', () => {
    const { exit, events } = start(['--for', 'stack', '--run', '--force'], {}, free(1));
    expect(exit).toBe(0);
    expect(started(events)).toEqual(['start: pnpm dev:up']);
    // The verdict is printed before the job starts.
    expect(events[0]).toContain('short for stack');
    expect(events[0]).toContain('Going on anyway (--force)');
    expect(events.at(-1)).toBe('start: pnpm dev:up');
  });

  it('starts it when short with COUSJ_MEMORY_CHECK=off', () => {
    const { exit, events } = start(
      ['--for', 'stack', '--run'],
      { COUSJ_MEMORY_CHECK: 'off' },
      free(1),
    );
    expect(exit).toBe(0);
    expect(started(events)).toEqual(['start: pnpm dev:up']);
  });

  it('starts it when ok or tight, and when the meter fails', () => {
    for (const probe of [free(9), free(4), { ...free(9), platform: 'darwin' }]) {
      expect(started(start(['--for', 'stack', '--run'], {}, probe).events)).toEqual([
        'start: pnpm dev:up',
      ]);
    }
  });

  it("gives the job's own exit code back", () => {
    expect(start(['--for', 'stack', '--run'], {}, free(9), 7).exit).toBe(7);
  });

  it('ignores a bare -- anywhere', () => {
    for (const argv of [
      ['--', '--for', 'stack', '--run', '--force'],
      ['--for', 'stack', '--run', '--', '--force'],
      ['--for', 'stack', '--', '--run', '--force', '--'],
    ]) {
      const { exit, events } = start(argv, {}, free(1));
      expect(exit).toBe(0);
      expect(started(events)).toEqual(['start: pnpm dev:up']);
    }
  });

  it('starts nothing without --run', () => {
    expect(started(start(['--for', 'stack'], {}, free(9)).events)).toEqual([]);
    expect(started(start([], {}, free(9)).events)).toEqual([]);
  });

  it('can start nothing but the fixed command: any other word is a usage error', () => {
    for (const argv of [
      ['--for', 'stack', '--run', 'pnpm db:reset'],
      ['--for', 'stack', '--run=pnpm db:reset'],
      ['--for', 'stack', '--run', '--then', 'pnpm db:reset'],
      ['--for', 'emulator', '--run'],
      ['--for', 'verify', '--run', '--force'],
      ['--run'],
      ['--run', '--force'],
    ]) {
      const { exit, events } = start(argv, { COUSJ_MEMORY_CHECK: 'off' }, free(9));
      expect(exit).toBe(2);
      expect(events).toEqual([USAGE_LINE]);
    }
  });
});

describe('what the check prints', () => {
  it('says ok in one line with the numbers, and lists the top five holders in a second', () => {
    const result = memoryCheck(['--for', 'verify-fast'], {}, windowsWith(9 * GB));
    expect(result.exit).toBe(0);
    expect(result.lines).toEqual([
      'memory-check: ok for verify-fast. 9.0 GB of 15.7 GB is free; it needs about 2 GB.',
      '  Top holders: qemu-system-x86_64 4.0 GB (1), vmmemWSL 3.8 GB (1), chrome 3.0 GB (24), node 2.0 GB (14), Code 1.5 GB (9).',
    ]);
  });

  it('says tight, with what is left, and still exits 0', () => {
    const result = memoryCheck(['--for', 'emulator'], {}, windowsWith(4 * GB + 512));
    expect(result.exit).toBe(0);
    expect(result.lines[0]).toBe(
      'memory-check: tight for emulator. 4.5 GB of 15.7 GB is free; it needs about 4 GB, which leaves under 1 GB of room. Going on.',
    );
    expect(result.lines).toHaveLength(2);
  });

  it('says short, names what holds the memory and what could be closed, and exits 1', () => {
    const result = memoryCheck(['--for', 'emulator'], {}, windowsWith(1 * GB));
    expect(result.exit).toBe(1);
    expect(result.lines).toEqual([
      'memory-check: short for emulator. 1.0 GB of 15.7 GB is free; it needs about 4 GB. It will probably hang or time out, so nothing was started.',
      '  Holding the memory: qemu-system-x86_64 4.0 GB (1), vmmemWSL 3.8 GB (1), chrome 3.0 GB (24), node 2.0 GB (14), Code 1.5 GB (9). Closing some of these would free it. To go on anyway: --force, or COUSJ_MEMORY_CHECK=off.',
    ]);
  });

  it('never suggests ending a program', () => {
    for (const job of Object.keys(JOBS)) {
      for (const free of [0, 3 * GB, 12 * GB]) {
        const text = memoryCheck(['--for', job], {}, windowsWith(free)).lines.join('\n');
        expect(text).not.toMatch(/kill|terminate|end task|stop-process/i);
      }
    }
  });

  it('prints the short verdict without the holders line when there are none (Linux)', () => {
    const result = memoryCheck(
      ['--for', 'verify'],
      {},
      linux(MEMINFO_SAMPLE.replace('9437184', '1048576')),
    );
    expect(result.exit).toBe(1);
    expect(result.lines).toEqual([
      'memory-check: short for verify. 1.0 GB of 15.5 GB is free; it needs about 6 GB. It will probably hang or time out, so nothing was started.',
      '  Closing other programs would free memory. To go on anyway: --force, or COUSJ_MEMORY_CHECK=off.',
    ]);
    expect(memoryCheck(['--for', 'verify'], {}, linux(MEMINFO_SAMPLE)).lines).toHaveLength(1);
  });

  it('reports the reading for every job when none is named', () => {
    const result = memoryCheck([], {}, windowsWith(3 * GB));
    expect(result.exit).toBe(0);
    expect(result.lines[0]).toBe(
      'memory-check: 3.0 GB of 15.7 GB is free. stack: ok, verify-fast: ok, verify: tight, emulator: short.',
    );
    expect(result.lines[1]).toMatch(/^ {2}Top holders: /);
    expect(memoryCheck([], {}, windowsWith(0)).exit).toBe(0);
  });

  // Found by the first real run: `pnpm mem -- --for verify` hands the `--` on to the script.
  it('reads past the -- that pnpm hands on', () => {
    const plain = memoryCheck(['--for', 'emulator'], {}, windowsWith(1 * GB));
    expect(memoryCheck(['--', '--for', 'emulator'], {}, windowsWith(1 * GB))).toEqual(plain);
    expect(memoryCheck(['--', '--for', 'emulator', '--force'], {}, windowsWith(1 * GB)).exit).toBe(
      0,
    );
    expect(memoryCheck(['--'], {}, windowsWith(1 * GB)).exit).toBe(0);
  });

  it('refuses an unknown or a missing job name as a usage error, without reading anything', () => {
    const none: Probe = {
      platform: 'win32',
      exec: () => {
        throw new Error('nothing is read for a usage error');
      },
      readText: () => '',
    };
    for (const argv of [
      ['--for', 'everything'],
      ['--for'],
      ['--for', '--force'],
      ['--job', 'stack'],
    ]) {
      const result = memoryCheck(argv, {}, none);
      expect(result.exit).toBe(2);
      expect(result.lines).toEqual([USAGE_LINE]);
    }
  });
});

describe('the override: a person who knows better is never held back', () => {
  const shortOf = (argv: string[], env: Record<string, string | undefined>) =>
    memoryCheck(argv, env, windowsWith(1 * GB));

  it('--force turns short into a warning with exit 0', () => {
    const result = shortOf(['--for', 'emulator', '--force'], {});
    expect(result.exit).toBe(0);
    expect(result.lines).toEqual([
      'memory-check: short for emulator. 1.0 GB of 15.7 GB is free; it needs about 4 GB. It will probably hang or time out. Going on anyway (--force).',
      '  Holding the memory: qemu-system-x86_64 4.0 GB (1), vmmemWSL 3.8 GB (1), chrome 3.0 GB (24), node 2.0 GB (14), Code 1.5 GB (9). Closing some of these would free it.',
    ]);
    expect(shortOf(['--force', '--for', 'emulator'], {}).exit).toBe(0);
  });

  it('COUSJ_MEMORY_CHECK=off does the same, and no other value does', () => {
    const result = shortOf(['--for', 'emulator'], { COUSJ_MEMORY_CHECK: 'off' });
    expect(result.exit).toBe(0);
    expect(result.lines[0]).toBe(
      'memory-check: short for emulator. 1.0 GB of 15.7 GB is free; it needs about 4 GB. It will probably hang or time out. Going on anyway (COUSJ_MEMORY_CHECK is off).',
    );
    expect(shortOf(['--for', 'emulator'], { COUSJ_MEMORY_CHECK: 'on' }).exit).toBe(1);
    expect(shortOf(['--for', 'emulator'], { COUSJ_MEMORY_CHECK: '' }).exit).toBe(1);
    expect(shortOf(['--for', 'emulator'], { COUSJ_MEMORY_CHECK: undefined }).exit).toBe(1);
  });

  it('changes nothing when memory is not short', () => {
    const plain = memoryCheck(['--for', 'verify-fast'], {}, windowsWith(9 * GB));
    expect(memoryCheck(['--for', 'verify-fast', '--force'], {}, windowsWith(9 * GB))).toEqual(
      plain,
    );
    expect(
      memoryCheck(['--for', 'verify-fast'], { COUSJ_MEMORY_CHECK: 'off' }, windowsWith(9 * GB)),
    ).toEqual(plain);
  });
});

describe('a broken meter never blocks work', () => {
  const broken = (message: string): Probe => ({
    platform: 'win32',
    exec: () => {
      throw new Error(message);
    },
    readText: () => '',
  });

  it.each([
    ['PowerShell is missing', broken('spawnSync powershell ENOENT')],
    ['the time limit passed', broken('spawnSync powershell ETIMEDOUT')],
    ['the answer cannot be read', windows('Get-CimInstance : Access denied')],
    ['the system is neither Windows nor Linux', { ...windows(WINDOWS_SAMPLE), platform: 'darwin' }],
  ])('prints one line and exits 0 when %s', (_, probe) => {
    for (const argv of [['--for', 'verify'], []]) {
      expect(memoryCheck(argv, {}, probe)).toEqual({
        exit: 0,
        lines: [
          'memory-check: free memory could not be read (the meter failed, not the job). Going on.',
        ],
      });
    }
  });
});

describe('what the check never prints', () => {
  it('prints no path and no user name, whatever the reader answers', () => {
    const noisy = WINDOWS_SAMPLE.replace(
      'p|chrome|24|',
      'p|C:\\Users\\student\\AppData\\Local\\chrome|24|',
    );
    const outputs = [
      memoryCheck(['--for', 'verify'], {}, windows(noisy)),
      memoryCheck([], {}, windows(noisy)),
      memoryCheck(['--for', 'verify', '--force'], {}, windows(noisy)),
      memoryCheck(['--for', 'C:\\Users\\student'], {}, windows(noisy)),
      memoryCheck(
        ['--for', 'verify'],
        {},
        {
          platform: 'win32',
          exec: () => {
            throw new Error('Command failed: C:\\Users\\student\\bin\\powershell.exe');
          },
          readText: () => '',
        },
      ),
      memoryCheck(['--for', 'verify'], {}, linux(MEMINFO_SAMPLE)),
    ];
    for (const output of outputs) {
      const text = output.lines.join('\n');
      expect(text).not.toMatch(/[\\/]/);
      expect(text).not.toMatch(/student|Users|AppData|home/i);
    }
    expect(summary(parseWindows(noisy))).not.toMatch(/[\\/]|student/i);
  });
});

describe('the one-line summary (the doctor prints it)', () => {
  it('gives the numbers and the top five holders', () => {
    expect(summary(parseWindows(WINDOWS_SAMPLE))).toBe(
      '1.0 GB of 15.7 GB is free; top holders: qemu-system-x86_64 4.0 GB (1), vmmemWSL 3.8 GB (1), chrome 3.0 GB (24), node 2.0 GB (14), Code 1.5 GB (9)',
    );
    expect(summary(parseMeminfo(MEMINFO_SAMPLE))).toBe('9.0 GB of 15.5 GB is free');
  });

  it('says so when the reading failed', () => {
    expect(summary(undefined)).toBe('not read (the meter failed)');
  });
});
