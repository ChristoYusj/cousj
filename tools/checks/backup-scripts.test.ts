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
  readdirSync,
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
const VALUES = {
  RESTIC_REPOSITORY: 'azure:cousj-backups:/staging',
  RESTIC_PASSWORD: PASSWORD,
  AZURE_ACCOUNT_NAME: 'cousjtestbackups',
  AZURE_ACCOUNT_KEY: KEY,
};
const TOC = ['; fake table of contents', '5; 0 0 TABLE DATA public trips supabase_admin'].join(
  '\n',
);

// One stub for `docker` (fixtures/backup-docker-stub.sh): it logs every call, answers the Compose database
// calls by the text of the command, and plays restic (a repository exists once `init` ran).
const DOCKER = readFileSync(join(import.meta.dirname, 'fixtures/backup-docker-stub.sh'), 'utf8');

interface Host {
  root: string;
  calls: () => string;
  run: (script: string, args?: string[], input?: string) => { status: number | null; out: string };
}

function host(overrides: Record<string, string | undefined> = {}): Host {
  const root = mkdtempSync(join(tmpdir(), 'cousj-backup-'));
  mkdirSync(join(root, 'bin'));
  mkdirSync(join(root, 'data/storage'), { recursive: true });
  const env = {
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
  chmodSync(join(root, 'bin/docker'), 0o755);
  return {
    root,
    calls: () =>
      existsSync(join(root, 'calls.log')) ? readFileSync(join(root, 'calls.log'), 'utf8') : '',
    run: (script, args = [], input = '') => {
      const result = spawnSync('bash', [join(SCRIPTS, script), ...args], {
        encoding: 'utf8',
        input,
        env: {
          ...process.env,
          PATH: `${join(root, 'bin')}:${process.env['PATH'] ?? ''}`,
          COUSJ_ROOT: root,
        },
      });
      return { status: result.status, out: `${result.stdout}${result.stderr}` };
    },
  };
}

const secretsIn = (text: string): string[] =>
  [PASSWORD, KEY, VALUES.AZURE_ACCOUNT_NAME].filter((value) => text.includes(value));

describe('backup.sh (01 §13.2)', () => {
  it('dumps, verifies, takes the manifest, pushes to restic, applies retention, then writes backup_ok', () => {
    const h = host();
    const { status, out } = h.run('backup.sh');
    expect(status, out).toBe(0);
    const calls = h.calls().split('\n');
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
    expect(readFileSync(join(h.root, 'backups/backup_ok'), 'utf8')).toMatch(/^\d{4}-\d\d-\d\dT/);
    const manifest = readFileSync(join(h.root, 'backups/staging/manifest.txt'), 'utf8');
    expect(manifest).toContain('migrations|3|20261201000000');
    expect(manifest).toContain('rows|public.trips|10|10');
  });

  it('prints no secret and puts none on a command line; restic gets them from the environment', () => {
    const h = host();
    const { out } = h.run('backup.sh');
    expect(secretsIn(out)).toEqual([]);
    expect(secretsIn(h.calls())).toEqual([]);
    const seen = readFileSync(join(h.root, 'env-seen.log'), 'utf8');
    for (const name of Object.keys(VALUES)) expect(seen).toContain(name);
    expect(h.calls()).toContain('-e RESTIC_PASSWORD ');
  });

  it('pins the restic image by digest, from images.lock, and runs it with no extra privilege', () => {
    const h = host();
    h.run('backup.sh');
    const lock = read('infra/compose/images.lock');
    const image = /^restic\/restic:[0-9.]+@sha256:[0-9a-f]{64}$/m.exec(lock)?.[0];
    expect(image).toBeDefined();
    const run =
      h
        .calls()
        .split('\n')
        .find((line) => line.includes(' backup ')) ?? '';
    expect(run).toContain(` ${image ?? ''} `);
    expect(run).toContain('--security-opt no-new-privileges');
    expect(run).toContain('--cap-drop ALL');
    expect(run).not.toContain('--privileged');
  });

  it('initialises the repository only when it does not exist', () => {
    const h = host();
    h.run('backup.sh');
    expect(h.calls()).toContain(' init');
    const again = host();
    writeFileSync(join(again.root, 'repo-exists'), '');
    again.run('backup.sh');
    expect(again.calls()).not.toContain(' init');
  });

  it('refuses a missing or malformed setting, naming the variable only, before any Docker call', () => {
    for (const [name, value] of [
      ['RESTIC_PASSWORD', undefined],
      ['RESTIC_PASSWORD', 'short'],
      ['RESTIC_REPOSITORY', 'local:/tmp/oops'],
      ['AZURE_ACCOUNT_NAME', 'Has Space'],
      ['AZURE_ACCOUNT_KEY', 'not base64!'],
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

  it('stops before restic, and writes no backup_ok, when the dump fails or does not verify', () => {
    for (const marker of ['dump-fails', 'list-fails']) {
      const h = host();
      writeFileSync(join(h.root, marker), '');
      const { status } = h.run('backup.sh');
      expect(status).not.toBe(0);
      expect(h.calls()).not.toContain(' backup ');
      expect(existsSync(join(h.root, 'backups/backup_ok'))).toBe(false);
    }
  });

  it('keeps an older backup_ok when restic fails', () => {
    const h = host();
    mkdirSync(join(h.root, 'backups'));
    writeFileSync(join(h.root, 'backups/backup_ok'), 'old');
    writeFileSync(join(h.root, 'restic-fails'), '^backup ');
    expect(h.run('backup.sh').status).not.toBe(0);
    expect(readFileSync(join(h.root, 'backups/backup_ok'), 'utf8')).toBe('old');
  });

  it('--pre-deploy tags the snapshot and skips retention; any other argument is refused', () => {
    const h = host();
    expect(h.run('backup.sh', ['--pre-deploy']).status).toBe(0);
    expect(h.calls()).toContain('--tag pre-deploy');
    expect(h.calls()).not.toContain(' forget ');
    expect(host().run('backup.sh', ['--now']).status).toBe(1);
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
  it('lists the four names in the staging example, and pins restic for both architectures by one index digest', () => {
    const names = parseEnvNames(read('infra/compose/.env.example'));
    for (const name of Object.keys(VALUES)) expect(names).toContain(name);
    expect(read('infra/compose/images.lock')).toMatch(
      /^restic\/restic:0\.19\.1@sha256:[0-9a-f]{64}$/m,
    );
  });
});
