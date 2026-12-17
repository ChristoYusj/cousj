// The backup script of infra/scripts (design 01 §13; B17), run with bash against a scratch host folder and a
// stub Docker, so no database, restic repository, network or real host is touched. What it guards: backup.sh
// dumps, verifies, then pushes to restic and only then writes backup_ok, and no secret value is printed or put
// on a command line. (restore.sh and restore-drill.sh, with their tests, are part 2.)
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseEnvNames } from './env-check.ts';
import { read, repoRoot } from './lib/repo.ts';

const SCRIPTS = join(repoRoot, 'infra/scripts');
const PASSWORD = 'fictitious-restic-password-0123456789abcdef';
// Built at run time, so no key-shaped literal sits in the file (the shape the Azure key has: base64, = padding).
const KEY =
  Buffer.from('fictitious storage key for tests only >>>???')
    .toString('base64')
    .replace(/=+$/, '') + '+/==';
const SAS = [
  'sv=2022-11-02',
  'sp=racwdl',
  'se=2027-02-01T00%3A00%3A00Z',
  'spr=https',
  `sig=${Buffer.from('fictitious signature for tests only').toString('base64').replace(/\W|=/g, '')}`,
].join('&');
const VALUES = {
  APP_ENV: 'staging',
  RESTIC_REPOSITORY: 'azure:cousj-backups:/staging',
  RESTIC_PASSWORD: PASSWORD,
  AZURE_ACCOUNT_NAME: 'cousjtestbackups',
  AZURE_ACCOUNT_SAS: SAS,
};
const TOC = ['; fake table of contents', '5; 0 0 TABLE DATA public trips supabase_admin'].join(
  '\n',
);

// One stub for `docker` (fixtures/backup-docker-stub.sh): it logs every call, answers the Compose database
// calls by the text of the command, and plays restic (a repository exists once `init` ran).
const DOCKER = readFileSync(join(import.meta.dirname, 'fixtures/backup-docker-stub.sh'), 'utf8');
const DATE = readFileSync(join(import.meta.dirname, 'fixtures/backup-date-stub.sh'), 'utf8');

interface Host {
  root: string;
  calls: () => string;
  run: (
    script: string,
    args?: string[],
    input?: string,
    env?: Record<string, string>,
  ) => { status: number | null; out: string };
}

function host(overrides: Record<string, string | undefined> = {}): Host {
  const root = mkdtempSync(join(tmpdir(), 'cousj-backup-'));
  mkdirSync(join(root, 'bin'));
  mkdirSync(join(root, 'data/storage'), { recursive: true });
  const env: Record<string, string | undefined> = {
    COUSJ_DATA_DIR: join(root, 'data'),
    ...VALUES,
    ...overrides,
  };
  writeFileSync(
    join(root, '.env'),
    Object.entries(env)
      .filter(([, value]) => value !== undefined)
      .map(([name, value]) => `${name}=${value ?? ''}`)
      .join('\n'),
  );
  writeFileSync(join(root, 'toc'), TOC);
  writeFileSync(join(root, 'counts'), 'public.trips|10\nsvc.jobs|2\n');
  writeFileSync(join(root, 'bin/docker'), DOCKER);
  writeFileSync(join(root, 'bin/date'), DATE);
  chmodSync(join(root, 'bin/docker'), 0o755);
  chmodSync(join(root, 'bin/date'), 0o755);
  return {
    root,
    calls: () =>
      existsSync(join(root, 'calls.log')) ? readFileSync(join(root, 'calls.log'), 'utf8') : '',
    run: (script, args = [], input = '', extra = {}) => {
      const result = spawnSync('bash', [join(SCRIPTS, script), ...args], {
        encoding: 'utf8',
        input,
        env: {
          ...process.env,
          PATH: `${join(root, 'bin')}:${process.env['PATH'] ?? ''}`,
          COUSJ_ROOT: root,
          ...extra,
        },
      });
      return { status: result.status, out: `${result.stdout}${result.stderr}` };
    },
  };
}

const secretsIn = (text: string): string[] =>
  [PASSWORD, KEY, SAS, VALUES.AZURE_ACCOUNT_NAME].filter((value) => text.includes(value));

const stampOf = (h: Host): string | undefined => {
  const file = join(h.root, 'backups/backup_ok');
  return existsSync(file) ? readFileSync(file, 'utf8') : undefined;
};
const callLines = (h: Host): string[] => h.calls().split('\n');

describe('backup.sh (01 §13.2)', () => {
  it('dumps, verifies, takes the manifest, pushes to restic, applies retention, then writes backup_ok', () => {
    const h = host();
    const { status, out } = h.run('backup.sh');
    expect(status, out).toBe(0);
    const calls = callLines(h);
    const at = (needle: string): number => calls.findIndex((line) => line.includes(needle));
    expect(at('pg_dump ')).toBeGreaterThan(-1);
    expect(at('pg_dump ')).toBeLessThan(at('pg_restore --list'));
    expect(at('pg_restore --list')).toBeLessThan(at(' backup '));
    expect(at(' backup ')).toBeLessThan(at(' forget '));
    expect(calls[at(' forget ')]).toContain(
      '--keep-daily 7 --keep-weekly 4 --keep-monthly 3 --prune',
    );
    expect(calls[at(' backup ')]).toContain('/data/stage');
    expect(calls[at(' backup ')]).toContain('/data/storage:ro');
    expect(calls[at(' backup ')]).toContain('--hostname cousj-staging');
    expect(stampOf(h)).toMatch(/^\d{4}-\d\d-\d\dT/);
    expect(calls.some((line) => line.includes(' check '))).toBe(false); // a Monday
    const manifest = readFileSync(join(h.root, 'backups/staging/manifest.txt'), 'utf8');
    expect(manifest).toContain('migrations|3|20261201000000');
    expect(manifest).toContain('rows|public.trips|10|10');
  });

  it('records the range of a row count that changed while the dump ran, and a table seen on one side', () => {
    const h = host();
    writeFileSync(join(h.root, 'counts-after'), 'public.trips|14\nsvc.jobs|2\nsvc.late|3\n');
    expect(h.run('backup.sh').status).toBe(0);
    const manifest = readFileSync(join(h.root, 'backups/staging/manifest.txt'), 'utf8');
    expect(manifest).toContain('rows|public.trips|10|14');
    expect(manifest).toContain('rows|svc.jobs|2|2');
    expect(manifest).toContain('rows|svc.late|0|3');
  });

  it('prints no secret and puts none on a command line; restic gets only the credential it will use', () => {
    const h = host({ AZURE_ACCOUNT_KEY: KEY });
    const { out } = h.run('backup.sh');
    expect(secretsIn(out)).toEqual([]);
    expect(secretsIn(h.calls())).toEqual([]);
    const seen = readFileSync(join(h.root, 'env-seen.log'), 'utf8');
    for (const name of [
      'RESTIC_REPOSITORY',
      'RESTIC_PASSWORD',
      'AZURE_ACCOUNT_NAME',
      'AZURE_ACCOUNT_SAS',
    ])
      expect(seen).toContain(name);
    expect(seen).not.toContain('AZURE_ACCOUNT_KEY'); // the SAS wins: restic would prefer a key
    expect(h.calls()).toContain('-e RESTIC_PASSWORD ');
  });

  it('falls back to the account key, and refuses a file that holds neither, or a bad SAS', () => {
    const key = host({ AZURE_ACCOUNT_SAS: undefined, AZURE_ACCOUNT_KEY: KEY });
    expect(key.run('backup.sh').status).toBe(0);
    expect(readFileSync(join(key.root, 'env-seen.log'), 'utf8')).toContain('AZURE_ACCOUNT_KEY');
    expect(secretsIn(key.calls())).toEqual([]);
    const none = host({ AZURE_ACCOUNT_SAS: undefined });
    const refused = none.run('backup.sh');
    expect(refused.status).toBe(1);
    expect(refused.out).toContain('AZURE_ACCOUNT_SAS');
    expect(refused.out).toContain('AZURE_ACCOUNT_KEY');
    expect(
      host({ AZURE_ACCOUNT_SAS: 'sp=racwdl&se=2027&no-signature-here-0123456789012345' }).run(
        'backup.sh',
      ).status,
    ).toBe(1);
  });

  it('pins the restic image by digest, from images.lock, with no extra privilege', () => {
    const h = host();
    h.run('backup.sh');
    const lock = read('infra/compose/images.lock');
    const image = /^restic\/restic:[0-9.]+@sha256:[0-9a-f]{64}$/m.exec(lock)?.[0];
    expect(image).toBeDefined();
    const runs = callLines(h).filter((line) => line.startsWith('docker run '));
    expect(runs.length).toBeGreaterThan(2);
    for (const run of runs) {
      expect(run).toContain(` ${image ?? ''} `);
      expect(run).toContain('--security-opt no-new-privileges');
      expect(run).toContain('--cap-drop ALL');
      expect(run).toContain('--read-only');
      expect(run).not.toContain('--privileged');
      const caps = [...run.matchAll(/--cap-add (\S+)/g)].map((match) => match[1]);
      expect(caps.every((cap) => cap === 'DAC_READ_SEARCH')).toBe(true);
    }
  });

  it('initialises the repository only when restic says it does not exist (exit 10)', () => {
    const h = host();
    h.run('backup.sh');
    expect(h.calls()).toContain(' init');
    const again = host();
    writeFileSync(join(again.root, 'repo-exists'), '');
    again.run('backup.sh');
    expect(again.calls()).not.toContain(' init');
    const broken = host(); // restic cannot open it for another reason: no init, a message, no backup_ok
    writeFileSync(join(broken.root, 'cat-fails'), '');
    const { status, out } = broken.run('backup.sh');
    expect(status).toBe(1);
    expect(out).toContain('restic cannot open the repository');
    expect(broken.calls()).not.toContain(' init');
    expect(broken.calls()).not.toContain(' backup ');
  });

  it('refuses a missing or malformed setting, naming the variable only, before any Docker call', () => {
    for (const [name, value] of [
      ['APP_ENV', 'dev'],
      ['RESTIC_PASSWORD', undefined],
      ['RESTIC_PASSWORD', 'short'],
      ['RESTIC_REPOSITORY', 'local:/tmp/oops'],
      ['AZURE_ACCOUNT_NAME', 'Has Space'],
    ] as const) {
      const h = host({ [name]: value });
      const { status, out } = h.run('backup.sh');
      expect(status).toBe(1);
      expect(out).toContain(name);
      expect(secretsIn(out)).toEqual([]);
      expect(value === undefined || !out.includes(value)).toBe(true);
      expect(h.calls()).toBe('');
    }
  });

  it('stops before restic, and writes no backup_ok, when the dump fails, does not verify or is empty', () => {
    for (const marker of ['dump-fails', 'list-fails', 'empty-toc']) {
      const h = host();
      writeFileSync(
        join(h.root, marker === 'empty-toc' ? 'toc' : marker),
        marker === 'empty-toc' ? '; only comments\n' : '',
      );
      const { status } = h.run('backup.sh');
      expect(status, marker).not.toBe(0);
      expect(h.calls()).not.toContain(' backup ');
      expect(stampOf(h)).toBeUndefined();
    }
  });

  it('keeps an older backup_ok when restic backup, forget or the Sunday check fails', () => {
    for (const [failing, weekday] of [
      ['^backup ', '1'],
      ['^forget ', '1'],
      ['^check ', '7'],
    ] as const) {
      const h = host();
      mkdirSync(join(h.root, 'backups'));
      writeFileSync(join(h.root, 'backups/backup_ok'), 'old');
      writeFileSync(join(h.root, 'restic-fails'), failing);
      const { status, out } = h.run('backup.sh', [], '', { STUB_WEEKDAY: weekday });
      expect(status, failing).not.toBe(0);
      expect(stampOf(h), failing).toBe('old');
      if (failing !== '^backup ') expect(out).toMatch(/error: restic (forget|check) /);
    }
  });

  it('runs restic check on Sundays only, on a 5 % sample', () => {
    const sunday = host();
    expect(sunday.run('backup.sh', [], '', { STUB_WEEKDAY: '7' }).status).toBe(0);
    expect(sunday.calls()).toContain(' check --read-data-subset=5%');
    expect(stampOf(sunday)).toBeDefined();
  });

  it('--pre-deploy tags the snapshot and skips retention and the check', () => {
    const h = host();
    expect(h.run('backup.sh', ['--pre-deploy'], '', { STUB_WEEKDAY: '7' }).status).toBe(0);
    expect(h.calls()).toContain('--tag pre-deploy');
    expect(h.calls()).not.toContain(' forget ');
    expect(h.calls()).not.toContain(' check ');
  });

  it('--restic runs snapshots, unlock or stats by hand; anything else is refused', () => {
    const h = host();
    expect(h.run('backup.sh', ['--restic', 'unlock']).status).toBe(0);
    expect(callLines(h).some((line) => line.endsWith(' unlock'))).toBe(true);
    expect(h.calls()).not.toContain('pg_dump');
    for (const args of [
      ['--restic'],
      ['--restic', 'forget'],
      ['--restic', 'snapshots', 'x'],
      ['--now'],
    ]) {
      const refused = host();
      expect(refused.run('backup.sh', args).status, args.join(' ')).toBe(1);
      expect(refused.calls()).toBe('');
    }
  });
});

describe('the files themselves', () => {
  const files = ['backup.sh', 'lib/backup.sh'];
  it('parse as bash', () => {
    for (const file of files) {
      expect(spawnSync('bash', ['-n', join(SCRIPTS, file)]).status, file).toBe(0);
    }
  });
  // ShellCheck is not a repository dependency yet: this runs where it is installed (the PC, the cloud VM).
  it.runIf(spawnSync('shellcheck', ['--version']).status === 0)('are shellcheck clean', () => {
    const result = spawnSync(
      'shellcheck',
      ['-x', '-P', SCRIPTS, ...files.map((f) => join(SCRIPTS, f))],
      {
        encoding: 'utf8',
      },
    );
    expect(result.stdout).toBe('');
  });
});

describe('the backup names and the restic pin', () => {
  it('lists the backup names in the staging example, and pins restic for both architectures by one index digest', () => {
    const names = parseEnvNames(read('infra/compose/.env.example'));
    for (const name of [
      'RESTIC_REPOSITORY',
      'RESTIC_PASSWORD',
      'AZURE_ACCOUNT_NAME',
      'AZURE_ACCOUNT_SAS',
      'AZURE_ACCOUNT_KEY',
    ])
      expect(names).toContain(name);
    expect(read('infra/compose/images.lock')).toMatch(
      /^restic\/restic:0\.19\.1@sha256:[0-9a-f]{64}$/m,
    );
  });
});
