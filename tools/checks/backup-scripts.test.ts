// The backup scripts of infra/scripts (design 01 §13; B17), run with bash against a scratch host folder and a
// stub Docker, so no database, restic repository, network or real host is touched. What they guard: backup.sh
// dumps, verifies, then pushes to restic and only then writes backup_ok; no secret value is printed or put on
// a command line; restore.sh never touches the live database without --live and a typed phrase; and
// restore-drill.sh works only on a scratch database and drops it again.
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseEnvNames } from './env-check.ts';
import { read, repoRoot } from './lib/repo.ts';

const SCRIPTS = join(repoRoot, 'infra/scripts');
// Fictitious, and low in entropy on purpose (gitleaks); the shapes are those the scripts accept.
const PASSWORD = 'fictitious-restic-password-0123456789abcdef';
const KEY = `${'k'.repeat(86)}==`;
const SAS = `sv=2022-11-02&sr=c&sp=racwdl&se=2027-03-01T00%3A00%3A00Z&spr=https&sig=${'s'.repeat(43)}`;
const VALUES = {
  APP_ENV: 'staging',
  RESTIC_REPOSITORY: 'azure:cousj-backups:/staging',
  RESTIC_PASSWORD: PASSWORD,
  AZURE_ACCOUNT_NAME: 'cousjtestbackups',
  AZURE_ACCOUNT_SAS: SAS,
};
const TOC = [
  '; fake table of contents',
  '1; 0 0 EXTENSION - pg_cron',
  '2; 0 0 EXTENSION - postgis',
  '3; 0 0 ACL cron FUNCTION schedule(schedule text) supabase_admin',
  '4; 0 17755 TABLE DATA cron job supabase_admin',
  '5; 0 0 TABLE DATA public trips supabase_admin',
].join('\n');

// One stub for `docker` (fixtures/backup-docker-stub.sh): it logs every call, answers the Compose database
// calls by the text of the command, and plays restic (a repository that exists once `init` ran, a restore that
// unpacks $COUSJ_ROOT/snapshot).
const DOCKER = readFileSync(join(import.meta.dirname, 'fixtures/backup-docker-stub.sh'), 'utf8');
const DATE = readFileSync(join(import.meta.dirname, 'fixtures/backup-date-stub.sh'), 'utf8');

interface Host {
  root: string;
  calls: () => string;
  run: (
    script: string,
    args?: string[],
    extra?: string | Record<string, string>,
  ) => { status: number | null; out: string };
}

function host(overrides: Record<string, string | undefined> = {}): Host {
  const root = mkdtempSync(join(tmpdir(), 'cousj-backup-'));
  mkdirSync(join(root, 'snapshot'));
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
  writeFileSync(join(root, 'counts-restored'), 'public.trips|10\nsvc.jobs|2\n');
  writeFileSync(join(root, 'snapshot/postgres.dump'), 'PGDMP-FAKE');
  writeFileSync(join(root, 'snapshot/globals.sql'), '-- fake globals');
  writeFileSync(
    join(root, 'snapshot/manifest.txt'),
    '# cousj backup manifest\nmigrations|3|20261201000000\nrows|public.trips|10|10\nrows|svc.jobs|2|2\n',
  );
  writeFileSync(join(root, 'bin/docker'), DOCKER);
  writeFileSync(join(root, 'bin/date'), DATE);
  chmodSync(join(root, 'bin/docker'), 0o755);
  chmodSync(join(root, 'bin/date'), 0o755);
  return {
    root,
    calls: () =>
      existsSync(join(root, 'calls.log')) ? readFileSync(join(root, 'calls.log'), 'utf8') : '',
    // A string is typed on standard input (the --live phrase); an object is added to the environment.
    run: (script, args = [], extra = {}) => {
      const input = typeof extra === 'string' ? extra : '';
      const result = spawnSync('bash', [resolve(SCRIPTS, script), ...args], {
        encoding: 'utf8',
        input,
        env: {
          ...process.env,
          PATH: `${join(root, 'bin')}:${process.env['PATH'] ?? ''}`,
          COUSJ_ROOT: root,
          ...(typeof extra === 'string' ? {} : extra),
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
    expect(calls[at(' forget ')]).toContain('--keep-daily 7 --keep-weekly 4 --prune');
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
    writeFileSync(join(h.root, 'counts-after'), 'public.trips|14\nsvc.jobs|1\nsvc.late|3\n');
    expect(h.run('backup.sh').status).toBe(0);
    const manifest = readFileSync(join(h.root, 'backups/staging/manifest.txt'), 'utf8');
    expect(manifest).toContain('rows|public.trips|10|14');
    expect(manifest).toContain('rows|svc.jobs|1|2');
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
    expect(h.calls()).not.toContain('-e AZURE_ACCOUNT_KEY');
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
    for (const sas of [
      'sr=c&sp=racwdl&se=2027&no-signature-here-0123456789012345',
      SAS.replace('sr=c', 'srt=sco'), // an account SAS reaches more than the one container
    ]) {
      expect(host({ AZURE_ACCOUNT_SAS: sas }).run('backup.sh').status, sas).toBe(1);
    }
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
    for (const [name, file, content] of [
      ['the dump fails', 'dump-fails', ''],
      ['the list fails', 'list-fails', ''],
      ['only comments', 'toc', '; only comments\n'],
      ['nothing at all', 'toc', ''],
    ] as const) {
      const h = host();
      writeFileSync(join(h.root, file), content);
      const { status } = h.run('backup.sh');
      expect(status, name).not.toBe(0);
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
      const { status, out } = h.run('backup.sh', [], { STUB_WEEKDAY: weekday });
      expect(status, failing).not.toBe(0);
      expect(stampOf(h), failing).toBe('old');
      if (failing !== '^backup ') expect(out).toMatch(/error: restic (forget|check) /);
    }
  });

  it('runs restic check on Sundays only, on a 5 % sample', () => {
    const sunday = host();
    expect(sunday.run('backup.sh', [], { STUB_WEEKDAY: '7' }).status).toBe(0);
    expect(sunday.calls()).toContain(' check --read-data-subset=5%');
    expect(stampOf(sunday)).toBeDefined();
  });

  it("finds its release when run through the host's bin link, as the timer does (B16b)", () => {
    // /opt/cousj/bin is a link to bin-releases/<sha>, which holds only the host scripts: the release (images.lock,
    // the Compose files) is the one /opt/cousj/current points to, not two folders above the script.
    const h = host();
    const bin = join(h.root, 'host/bin-releases/abc');
    mkdirSync(join(bin, 'lib'), { recursive: true });
    for (const file of ['backup.sh', 'lib/common.sh', 'lib/backup.sh']) {
      writeFileSync(join(bin, file), readFileSync(join(SCRIPTS, file), 'utf8'));
    }
    symlinkSync('bin-releases/abc', join(h.root, 'host/bin'));
    const release = join(h.root, 'releases/abc');
    mkdirSync(join(release, 'infra/compose'), { recursive: true });
    for (const file of ['images.lock', 'docker-compose.yml']) {
      writeFileSync(join(release, 'infra/compose', file), read(`infra/compose/${file}`));
    }
    symlinkSync('releases/abc', join(h.root, 'current'));
    const { status, out } = h.run(join(h.root, 'host/bin/backup.sh'));
    expect(status, out).toBe(0);
    expect(out).toContain('backup: done');
    expect(h.calls()).toContain(`-f ${release}/infra/compose/docker-compose.yml`);
  });

  it('takes no argument', () => {
    const h = host();
    expect(h.run('backup.sh', ['--now']).status).toBe(1);
    expect(h.calls()).toBe('');
  });
});

describe('restore.sh (01 §13.2)', () => {
  const dbCalls = (h: Host): string[] =>
    h
      .calls()
      .split('\n')
      .filter((line) => line.includes(' exec '));

  it('restores into a scratch database, without the pg_cron entries a second database cannot take', () => {
    const h = host();
    const { status, out } = h.run('restore.sh', ['latest']);
    expect(status, out).toBe(0);
    const calls = h.calls();
    expect(calls).toMatch(/create database restore_\d{14}/);
    expect(calls).toMatch(/pg_restore .*-d restore_\d{14} .*--no-owner/);
    const list = readFileSync(join(h.root, 'copied.list'), 'utf8');
    expect(list).toContain('TABLE DATA public trips');
    expect(list).not.toContain('pg_cron');
    expect(list).not.toContain(' cron ');
    expect(calls).not.toMatch(/ -d postgres/);
    expect(readdirSync(h.root).filter((name) => name.startsWith('restore.'))).toEqual([]);
    expect(secretsIn(out + calls)).toEqual([]);
  });

  it('refuses the live database, and any name that is not restore_<letters>, without --live', () => {
    for (const name of [
      'postgres',
      'template1',
      'restore_',
      'restore-x',
      'restore_X',
      'restore_a;drop',
    ]) {
      const h = host();
      const { status, out } = h.run('restore.sh', ['latest', '--db', name]);
      expect(status, name).toBe(1);
      expect(out).toContain('--db');
      expect(h.calls()).toBe('');
    }
  });

  it('--live needs the typed phrase for that snapshot, then dumps first and recreates the database', () => {
    const wrong = host();
    const refused = wrong.run('restore.sh', ['abcd1234', '--live'], 'yes\n');
    expect(refused.status).toBe(1);
    expect(wrong.calls()).not.toMatch(/drop database/);
    const h = host();
    const { status, out } = h.run('restore.sh', ['abcd1234', '--live'], 'restore live abcd1234\n');
    expect(status, out).toBe(0);
    const calls = dbCalls(h);
    const at = (needle: string): number => calls.findIndex((line) => line.includes(needle));
    const all = h.calls().split('\n');
    const stop = all.findIndex((line) => line.includes(' stop '));
    expect(all[stop]).toMatch(/ stop auth rest$/);
    expect(stop).toBeLessThan(all.findIndex((line) => line.includes('pg_dump ')));
    expect(at('pg_dump ')).toBeGreaterThan(-1);
    expect(at('pg_dump ')).toBeLessThan(at('drop database postgres with (force)'));
    expect(at('drop database postgres with (force)')).toBeLessThan(
      at('pg_restore -U supabase_admin -d template1 --create'),
    );
    expect(existsSync(join(h.root, 'backups/pre-restore'))).toBe(true);
  });

  it('--live and --db together, or a snapshot that is not an id or latest, are refused', () => {
    expect(host().run('restore.sh', ['latest', '--live', '--db', 'restore_x'], 'x\n').status).toBe(
      1,
    );
    expect(host().run('restore.sh', ['--oops']).status).toBe(1);
    expect(host().run('restore.sh', ['abc; rm -rf /']).status).toBe(1);
  });

  it('fails, and leaves no scratch database, when the dump of the snapshot does not verify', () => {
    const h = host();
    writeFileSync(join(h.root, 'list-fails'), '');
    expect(h.run('restore.sh', ['latest']).status).not.toBe(0);
    expect(h.calls()).not.toMatch(/create database/);
  });
});

describe('restore.sh: what a hostile snapshot, a failure or a deploy must not cause', () => {
  it('refuses a snapshot that holds a link, and writes through none', () => {
    const h = host();
    const victim = join(h.root, 'victim.txt');
    writeFileSync(victim, 'keep');
    symlinkSync(victim, join(h.root, 'snapshot/restore.list'));
    const { status, out } = h.run('restore.sh', ['latest']);
    expect(status).not.toBe(0);
    expect(out).toContain('link');
    expect(readFileSync(victim, 'utf8')).toBe('keep');
    expect(h.calls()).not.toMatch(/create database/);
  });

  it('drops the scratch database it made when the restore fails, and no other', () => {
    const h = host();
    writeFileSync(join(h.root, 'restore-fails'), '');
    expect(h.run('restore.sh', ['latest', '--db', 'restore_mine']).status).not.toBe(0);
    expect(h.calls()).toMatch(/drop database if exists restore_mine with \(force\)/);
  });

  it('never drops a database that already existed under the --db name', () => {
    const h = host();
    writeFileSync(join(h.root, 'create-fails'), '');
    expect(h.run('restore.sh', ['latest', '--db', 'restore_keep']).status).not.toBe(0);
    expect(h.calls()).not.toMatch(/drop database/);
  });

  it('--live refuses to start while a deploy runs, before anything is stopped or dropped', () => {
    const h = host();
    const wrapper = join(h.root, 'hold-deploy.sh');
    writeFileSync(
      wrapper,
      `exec 7>"$COUSJ_ROOT/deploy.lock"\nflock -n 7\nexec bash "${join(SCRIPTS, 'restore.sh')}" "$@"\n`,
    );
    const { status, out } = h.run(wrapper, ['abcd1234', '--live'], 'restore live abcd1234\n');
    expect(status).toBe(1);
    expect(out).toContain('deploy is running');
    expect(h.calls()).not.toMatch(/ stop | drop database|pg_dump /);
  });

  it('--live that fails before the drop says the services are stopped and the database untouched', () => {
    const h = host();
    writeFileSync(join(h.root, 'dump-fails'), '');
    const { status, out } = h.run('restore.sh', ['abcd1234', '--live'], 'restore live abcd1234\n');
    expect(status).not.toBe(0);
    expect(out).toContain('before the live database was touched');
    expect(out).not.toContain('is gone');
    expect(h.calls()).not.toMatch(/drop database/);
  });

  it('--live that fails after the drop says the database is gone and where the safety dump is', () => {
    const h = host();
    writeFileSync(join(h.root, 'restore-fails'), '');
    const { status, out } = h.run('restore.sh', ['abcd1234', '--live'], 'restore live abcd1234\n');
    expect(status).not.toBe(0);
    expect(out).toContain('live database is gone');
    expect(out).toContain('backups/pre-restore/');
  });
});

describe('restore-drill.sh (01 §13.2, §13.3)', () => {
  it('restores the latest snapshot into a scratch database, checks it, and drops it', () => {
    const h = host();
    const { status, out } = h.run('restore-drill.sh');
    expect(status, out).toBe(0);
    expect(out).toContain('drill: OK');
    const calls = h.calls();
    expect(calls).toMatch(/create database restore_drill_\d{14}/);
    expect(calls).toMatch(/drop database if exists restore_drill_\d{14} with \(force\)/);
    expect(calls).not.toMatch(/ -d postgres/);
    expect(calls).not.toMatch(/drop database postgres/);
    expect(calls).not.toContain('--create');
  });

  it('fails on a row count outside the manifest, and still drops the scratch database', () => {
    const h = host();
    writeFileSync(join(h.root, 'counts-restored'), 'public.trips|7\nsvc.jobs|2\n');
    const { status, out } = h.run('restore-drill.sh');
    expect(status).toBe(1);
    expect(out).toContain('public.trips');
    expect(h.calls()).toMatch(/drop database if exists restore_drill_\d{14} with \(force\)/);
  });

  it('fails, writes no drill_ok and still drops the scratch database when the restore itself fails', () => {
    const h = host();
    writeFileSync(join(h.root, 'restore-fails'), '');
    const { status, out } = h.run('restore-drill.sh');
    expect(status).toBe(1);
    expect(out).toContain('FAIL');
    expect(out).not.toContain('drill: OK');
    expect(existsSync(join(h.root, 'backups/drill_ok'))).toBe(false);
    expect(h.calls()).toMatch(/drop database if exists restore_drill_\d{14}/);
  });

  it('treats a manifest number with a leading zero as a failure, not as octal', () => {
    const h = host();
    writeFileSync(
      join(h.root, 'snapshot/manifest.txt'),
      'migrations|3|20261201000000\nrows|public.trips|08|99\nrows|svc.jobs|2|2\n',
    );
    const { status, out } = h.run('restore-drill.sh');
    expect(status).toBe(1);
    expect(out).toContain('not a pair of numbers');
  });

  it('treats a manifest range that is not a number as a failure and runs nothing from it', () => {
    const h = host();
    writeFileSync(
      join(h.root, 'snapshot/manifest.txt'),
      `migrations|3|20261201000000\nrows|public.trips|a[$(touch ${join(h.root, 'HIT')})]|99\nrows|svc.jobs|2|2\n`,
    );
    const { status, out } = h.run('restore-drill.sh');
    expect(status).toBe(1);
    expect(out).toContain('FAIL');
    expect(existsSync(join(h.root, 'HIT'))).toBe(false);
  });

  it('fails on a table that is missing after the restore, or a migration count that differs', () => {
    const missing = host();
    writeFileSync(join(missing.root, 'counts-restored'), 'public.trips|10\n');
    expect(missing.run('restore-drill.sh').status).toBe(1);
    const migrations = host();
    writeFileSync(
      join(migrations.root, 'snapshot/manifest.txt'),
      'migrations|9|20261201000000\nrows|public.trips|10|10\nrows|svc.jobs|2|2\n',
    );
    expect(migrations.run('restore-drill.sh').status).toBe(1);
  });
});

describe('the files themselves', () => {
  const files = ['backup.sh', 'restore.sh', 'restore-drill.sh', 'lib/backup.sh'];
  // ShellCheck is not a repository dependency yet (the author ran it by hand on both files); bash -n always runs.
  it('parse as bash', () => {
    for (const file of files) {
      const result = spawnSync('bash', ['-n', join(SCRIPTS, file)], { encoding: 'utf8' });
      expect({ file, status: result.status, stderr: result.stderr }).toEqual({
        file,
        status: 0,
        stderr: '',
      });
    }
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
