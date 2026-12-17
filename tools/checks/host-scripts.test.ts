// The host scripts of infra/scripts (design 01 §5.4; B16a), run with bash against a scratch host folder and
// stub commands, so no Docker, network or real host is touched. What they guard: preflight refuses an unsafe
// environment file and never prints a value; deploy.sh deploys only a commit of main; dns-update.sh keeps the
// DuckDNS token off the command line; smoke.sh fails on any broken check; gen-secrets.sh writes no file.
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseEnvNames } from './env-check.ts';
import { read, repoRoot } from './lib/repo.ts';

const SCRIPTS = join(repoRoot, 'infra/scripts');
// The whole-run deploy tests start about 500 processes (bash, git, stub Docker) per test. That takes 1.5 s on an idle
// machine and over 5 s, Vitest's default, on a loaded CI runner. The scripts hold no sleep or retry (the smoke test's
// wait is already 0), so the only slow part is process start: the limit grows, no assertion changes.
const RUN_MS = 30_000;
const DOMAIN = 'cousj-staging.duckdns.org';
const TENANT = '00000000-0000-4000-8000-000000000001';
// Fictitious values, 32+ characters where the script asks for it; never real secrets.
const SECRET = 'fictitious-test-value-0123456789abcdef';

function bash(): string {
  const git = join(process.env['ProgramFiles'] ?? 'C:\\Program Files', 'Git', 'bin', 'bash.exe');
  return process.platform === 'win32' && existsSync(git) ? git : 'bash';
}

/**
 * A good staging environment file, as the student fills it, with fictitious values: every name of
 * infra/compose/.env.example gets a value, then the ones with a required shape get theirs.
 */
function stagingEnv(overrides: Record<string, string> = {}): Record<string, string> {
  const names = parseEnvNames(read('infra/compose/.env.example'));
  return {
    ...Object.fromEntries(names.map((name, index) => [name, `${SECRET}-${String(index)}`])),
    APP_ENV: 'staging',
    COMPOSE_PROFILES: 'core,pooler,studio,edge,idp-dev',
    PUBLIC_BASE_DOMAIN: DOMAIN,
    PUBLIC_HOST_MODE: 'subdomains',
    CADDY_IDP_SITE: 'on',
    COUSJ_DATA_DIR: '/opt/cousj/data',
    ACME_EMAIL: 'ops@example.test',
    DASHBOARD_USERNAME: 'admin',
    SUPABASE_PUBLIC_URL: `https://api.${DOMAIN}`,
    API_EXTERNAL_URL: `https://api.${DOMAIN}/auth/v1`,
    SITE_URL: `https://www.${DOMAIN}`,
    POSTGRES_HOST: 'db',
    POSTGRES_DB: 'postgres',
    POSTGRES_PORT: '5432',
    JWT_EXPIRY: '3600',
    PGRST_DB_SCHEMAS: 'public',
    STORAGE_TENANT_ID: 'stub',
    REGION: 'local',
    GLOBAL_S3_BUCKET: 'stub',
    POOLER_PROXY_PORT_TRANSACTION: '6543',
    POOLER_TENANT_ID: 'cousj',
    POOLER_DEFAULT_POOL_SIZE: '20',
    POOLER_MAX_CLIENT_CONN: '100',
    POOLER_DB_POOL_SIZE: '5',
    AUTH_PROVIDER: 'keycloak',
    AUTH_ALLOWED_PROVIDERS: 'keycloak',
    AUTH_ALLOWED_TIDS: TENANT,
    AUTH_ALLOWED_EMAIL_DOMAINS: 'demo.usj.test',
    GOTRUE_SESSIONS_TIMEBOX: '720h',
    KEYCLOAK_ENABLED: 'true',
    KEYCLOAK_CLIENT_ID: 'cousj-supabase',
    KEYCLOAK_ISSUER_URL: `https://idp.${DOMAIN}/realms/usj-dev`,
    KC_DB_URL: 'jdbc:postgresql://db:5432/keycloak',
    KC_DB_USERNAME: 'keycloak',
    KC_BOOTSTRAP_ADMIN_USERNAME: 'kcadmin',
    ENABLE_EMAIL_SIGNUP: 'false',
    ENABLE_PHONE_SIGNUP: 'false',
    ENABLE_ANONYMOUS_USERS: 'false',
    ENABLE_EMAIL_AUTOCONFIRM: 'false',
    ENABLE_PHONE_AUTOCONFIRM: 'false',
    OPENAI_API_KEY: '',
    TRUSTED_PROXY_CIDRS: '',
    EDGE_RATE_AUTH_PER_MIN: '30',
    EDGE_RATE_REALTIME_PER_MIN: '60',
    EDGE_RATE_API_PER_MIN: '600',
    ...overrides,
  };
}

interface Host {
  root: string;
  bin: string;
  log: string;
  run: (
    script: string,
    args?: string[],
    env?: Record<string, string>,
    input?: string,
  ) => { status: number | null; out: string };
}

/** A scratch host: COUSJ_ROOT with an environment file, and a bin folder of stub commands first on PATH. */
function host(values: Record<string, string>, stubs: Record<string, string> = {}): Host {
  const root = mkdtempSync(join(tmpdir(), 'cousj-host-'));
  const bin = join(root, 'bin');
  const log = join(root, 'calls.log');
  mkdirSync(bin);
  writeFileSync(
    join(root, '.env'),
    Object.entries(values)
      .map(([name, value]) => `${name}=${value}`)
      .join('\n'),
  );
  for (const [name, body] of Object.entries({
    docker: `echo "docker $*" >> "${log}"; exit 1`,
    ...stubs,
  })) {
    writeFileSync(join(bin, name), `#!/usr/bin/env bash\n${body}\n`);
    chmodSync(join(bin, name), 0o755);
  }
  return {
    root,
    bin,
    log,
    run: (script, args = [], env = {}, input) => {
      const result = spawnSync(bash(), [join(SCRIPTS, script), ...args], {
        encoding: 'utf8',
        input,
        env: {
          ...process.env,
          PATH: `${bin}${process.platform === 'win32' ? ';' : ':'}${process.env['PATH'] ?? ''}`,
          COUSJ_ROOT: root,
          SMOKE_WAIT_SECONDS: '0',
          ...env,
        },
      });
      return { status: result.status, out: `${result.stdout}${result.stderr}` };
    },
  };
}

describe('lib/common.sh env_get: reads the file, never runs it', () => {
  it('takes plain, double-quoted and single-quoted values, the last one, and CRLF line ends', () => {
    const h = host({});
    writeFileSync(
      join(h.root, '.env'),
      'A=one\r\nB="two words"\nC=\'three\'\nA=last\nD=$(touch pwned)\n',
    );
    const script = join(h.root, 'read.sh');
    writeFileSync(
      script,
      `. "${join(SCRIPTS, 'lib/common.sh').split('\\').join('/')}"\nfor n in A B C D E; do printf '%s|' "$(env_get $n)"; done\n`,
    );
    const result = spawnSync(bash(), [script], {
      encoding: 'utf8',
      cwd: h.root,
      env: { ...process.env, COUSJ_ROOT: h.root },
    });
    expect(result.stdout).toBe('last|two words|three|$(touch pwned)||');
    expect(existsSync(join(h.root, 'pwned'))).toBe(false);
  });
});

describe('preflight.sh (01 §5.4.4)', () => {
  it('accepts a complete staging file, and prints no value', () => {
    const { status, out } = host(stagingEnv()).run('preflight.sh');
    expect(out).toContain('preflight: OK (staging, profiles core,pooler,studio,edge,idp-dev)');
    expect(status).toBe(0);
    expect(out).not.toContain(SECRET);
  });

  it('refuses production with idp-dev, the idp site, Keycloak or a non-Entra provider', () => {
    const { status, out } = host(stagingEnv({ APP_ENV: 'production' })).run('preflight.sh');
    expect(status).toBe(1);
    for (const finding of [
      'production must not run the idp-dev profile',
      'production must not serve the idp site (CADDY_IDP_SITE=off)',
      'production signs in with azure only (AUTH_PROVIDER)',
      'production allows azure only (AUTH_ALLOWED_PROVIDERS)',
      'production must not enable Keycloak',
    ]) {
      expect(out).toContain(finding);
    }
  });

  it('refuses mockwallet and waf in production, and an idp site without its profile', () => {
    const { out } = host(
      stagingEnv({
        APP_ENV: 'production',
        COMPOSE_PROFILES: 'core,edge,mockwallet,waf',
        CADDY_IDP_SITE: 'off',
        AUTH_PROVIDER: 'azure',
        AUTH_ALLOWED_PROVIDERS: 'azure',
        KEYCLOAK_ENABLED: 'false',
        AZURE_CLIENT_ID: TENANT,
        AZURE_SECRET: SECRET,
        AZURE_TENANT_URL: `https://login.microsoftonline.com/${TENANT}`,
      }),
    ).run('preflight.sh');
    expect(out).toContain('production must not run the mockwallet profile');
    expect(out).toContain('production must not run the waf profile');
    expect(out).not.toContain('idp-dev');
    expect(host(stagingEnv({ COMPOSE_PROFILES: 'core,edge' })).run('preflight.sh').out).toContain(
      'CADDY_IDP_SITE=on needs the idp-dev profile',
    );
  });

  it('refuses an empty required value, a default secret and a placeholder, naming the variable only', () => {
    const { status, out } = host(
      stagingEnv({
        BAN_HASH_KEY: '',
        KEYCLOAK_SECRET: 'cousj-local-dev',
        POSTGRES_PASSWORD: 'your-super-secret-and-long-postgres-password',
      }),
    ).run('preflight.sh');
    expect(status).toBe(1);
    expect(out).toContain('BAN_HASH_KEY is empty');
    expect(out).toContain('KEYCLOAK_SECRET still holds a default value');
    expect(out).toContain('POSTGRES_PASSWORD still holds a default value');
    expect(out).not.toContain('cousj-local-dev');
    expect(out).not.toContain('your-super-secret');
  });

  it('refuses plain http, names off PUBLIC_BASE_DOMAIN, open sign-up and a trust-everyone proxy list', () => {
    const { out } = host(
      stagingEnv({
        SUPABASE_PUBLIC_URL: `http://api.${DOMAIN}`,
        API_EXTERNAL_URL: 'https://api.example.test/auth/v1',
        SITE_URL: 'http://localhost:3000',
        KEYCLOAK_ISSUER_URL: 'https://idp.example.test/realms/usj-dev',
        ENABLE_EMAIL_SIGNUP: 'true',
        TRUSTED_PROXY_CIDRS: '10.0.0.0/8 0.0.0.0/0',
        PUBLIC_HOST_MODE: 'single',
        OPENAI_API_KEY: SECRET,
      }),
    ).run('preflight.sh');
    for (const finding of [
      'SUPABASE_PUBLIC_URL must be https://api.<PUBLIC_BASE_DOMAIN>',
      'API_EXTERNAL_URL must be https://api.<PUBLIC_BASE_DOMAIN>/auth/v1',
      'SITE_URL must be https://',
      'KEYCLOAK_ISSUER_URL must be https://idp.<PUBLIC_BASE_DOMAIN>/realms/usj-dev',
      'ENABLE_EMAIL_SIGNUP must be false',
      'TRUSTED_PROXY_CIDRS must never trust every address',
      'PUBLIC_HOST_MODE must be subdomains (single is not built)',
      'OPENAI_API_KEY must stay empty (no data to an AI service)',
    ]) {
      expect(out).toContain(finding);
    }
    expect(out).not.toContain(SECRET);
  });

  it.each(['0.0.0.0/1', '::/1', '10.0.0.0/007', '10.0.0.0', 'anywhere', '2001:db8::/15'])(
    'refuses %s in TRUSTED_PROXY_CIDRS (only /8 or narrower, /16 for IPv6)',
    (cidr) => {
      const { status, out } = host(stagingEnv({ TRUSTED_PROXY_CIDRS: `10.0.0.0/8 ${cidr}` })).run(
        'preflight.sh',
      );
      expect(status).toBe(1);
      expect(out).toContain('TRUSTED_PROXY_CIDRS must never trust every address');
    },
  );

  it('refuses a psql-bound secret or the Keycloak role name with characters that could end their quotes', () => {
    const { status, out } = host(
      stagingEnv({
        KC_DB_PASSWORD: "pa'ss word",
        BAN_HASH_KEY: `${SECRET}\\x`,
        KC_DB_USERNAME: 'Keycloak; drop',
      }),
    ).run('preflight.sh');
    expect(status).toBe(1);
    for (const finding of [
      'KC_DB_PASSWORD must hold letters, digits and ._~+/=- only',
      'BAN_HASH_KEY must hold letters, digits and ._~+/=- only',
      'KC_DB_USERNAME must be a plain lower-case name',
    ]) {
      expect(out).toContain(finding);
    }
    expect(out).not.toContain(SECRET);
  });

  it('accepts narrow proxy lists', () => {
    const { status } = host(
      stagingEnv({ TRUSTED_PROXY_CIDRS: '10.0.0.0/8 192.168.1.10/32 2001:db8::/32' }),
    ).run('preflight.sh');
    expect(status).toBe(0);
  });
});

describe('deploy.sh (01 §5.4.5, 09 §5.7)', () => {
  const sha = 'a'.repeat(40);

  it('takes only "deploy <40-hex sha>" from the forced SSH command, before touching anything', () => {
    for (const request of ['deploy main', `deploy ${sha}; rm -rf /`, `status ${sha}`, '']) {
      const h = host(stagingEnv());
      const { status, out } = h.run('deploy.sh', [], { SSH_ORIGINAL_COMMAND: request });
      expect(status).toBe(1);
      expect(out).toContain('usage: deploy.sh <40-character commit sha>');
      expect(existsSync(h.log)).toBe(false);
    }
  });

  it('takes the same request as one argument, the form the sudo line of the runbook passes', () => {
    for (const request of [
      `deploy ${sha}; rm -rf /`,
      'deploy main',
      `deploy  ${sha}`,
      `${sha} x`,
    ]) {
      const h = host(stagingEnv());
      const { status, out } = h.run('deploy.sh', [request]);
      expect(status).toBe(1);
      expect(out).toContain('usage: deploy.sh <40-character commit sha>');
      expect(existsSync(h.log)).toBe(false);
    }
    const h = host(stagingEnv());
    const missing = join(mkdtempSync(join(tmpdir(), 'cousj-none-')), 'absent.git');
    const { status, out } = h.run('deploy.sh', [`deploy ${sha}`], { COUSJ_REPO_URL: missing });
    expect(status).not.toBe(0);
    expect(out).not.toContain('usage:');
  });

  it('refuses a commit that is not on main, before preflight or Docker', () => {
    const origin = mkdtempSync(join(tmpdir(), 'cousj-origin-'));
    const git = (...args: string[]): string =>
      spawnSync('git', ['-C', origin, ...args], {
        encoding: 'utf8',
        env: {
          ...process.env,
          GIT_AUTHOR_NAME: 'Test',
          GIT_AUTHOR_EMAIL: 'test@example.test',
          GIT_COMMITTER_NAME: 'Test',
          GIT_COMMITTER_EMAIL: 'test@example.test',
        },
      }).stdout.trim();
    git('init', '--quiet', '--initial-branch=main');
    git('commit', '--quiet', '--allow-empty', '-m', 'on main');
    git('checkout', '--quiet', '-b', 'side');
    git('commit', '--quiet', '--allow-empty', '-m', 'not on main');
    const side = git('rev-parse', 'HEAD');
    git('checkout', '--quiet', 'main');
    const h = host(stagingEnv());
    const { status, out } = h.run('deploy.sh', [side], { COUSJ_REPO_URL: origin });
    expect(out).toContain(`commit ${side} is not on main`);
    expect(status).toBe(1);
    expect(existsSync(join(h.root, 'releases', side))).toBe(false);
    expect(existsSync(h.log)).toBe(false);
  });
});

describe('deploy.sh: the whole run, with a stub Docker (01 §5.4.5)', { timeout: RUN_MS }, () => {
  const gitEnv = {
    ...process.env,
    GIT_AUTHOR_NAME: 'Test',
    GIT_AUTHOR_EMAIL: 'test@example.test',
    GIT_COMMITTER_NAME: 'Test',
    GIT_COMMITTER_EMAIL: 'test@example.test',
  };

  /** An origin repository whose main holds a release with stub preflight and smoke scripts. */
  function origin(): { dir: string; commit: (marker: string) => string } {
    const dir = mkdtempSync(join(tmpdir(), 'cousj-origin-'));
    const git = (...args: string[]): string =>
      spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8', env: gitEnv }).stdout.trim();
    git('init', '--quiet', '--initial-branch=main');
    const files: Record<string, string> = {
      'infra/scripts/preflight.sh': '#!/usr/bin/env bash\nexit 0\n',
      // Fails when this release's commit is listed in $COUSJ_ROOT/smoke-fails.
      'infra/scripts/smoke.sh':
        '#!/usr/bin/env bash\nrelease="$(basename "$(cd "$(dirname "$0")/../.." && pwd)")"\n' +
        'echo "smoke $release" >> "$COUSJ_ROOT/calls.log"\n' +
        '! grep -qx "$release" "$COUSJ_ROOT/smoke-fails" 2>/dev/null\n',
      'infra/compose/docker-compose.yml': 'name: cousj\n',
      'infra/supabase-docker/volumes/functions/main/index.ts': '// router\n',
      'infra/realtime/tenant.json': read('infra/realtime/tenant.json'),
      'supabase/migrations/20261201000000_b16a_stub.sql': 'select 1;\n',
    };
    for (const [path, body] of Object.entries(files)) {
      mkdirSync(join(dir, path, '..'), { recursive: true });
      writeFileSync(join(dir, path), body);
      if (path.endsWith('.sh')) chmodSync(join(dir, path), 0o755);
    }
    return {
      dir,
      commit: (marker) => {
        mkdirSync(join(dir, 'supabase/functions/hello'), { recursive: true });
        writeFileSync(join(dir, 'supabase/functions/hello/version.txt'), marker);
        git('add', '-A');
        git('commit', '--quiet', '-m', marker);
        return git('rev-parse', 'HEAD');
      },
    };
  }

  /** A host whose stub Docker logs its arguments and its standard input, and fails on a listed pattern. */
  function deployHost(overrides: Record<string, string> = {}): Host {
    const root = mkdtempSync(join(tmpdir(), 'cousj-deploy-'));
    const h = host(
      stagingEnv({
        COUSJ_DATA_DIR: join(root, 'data'),
        REALTIME_TENANT_MAX_CONCURRENT_USERS: '',
        ...overrides,
      }),
      {
        docker: [
          'if [[ "$*" == "compose version --short" ]]; then echo "${COMPOSE_STUB_VERSION:-2.30.1}"; exit 0; fi',
          'echo "docker $*" >> "$COUSJ_ROOT/calls.log"',
          'cat >> "$COUSJ_ROOT/stdin.log"',
          'if [[ -s "$COUSJ_ROOT/docker-fails" ]] && grep -qEf "$COUSJ_ROOT/docker-fails" <<<"$*"; then exit 1; fi',
          'exit 0',
        ].join('\n'),
      },
    );
    return h;
  }

  it('deploys, then puts the previous release back when a step, a refused value or the smoke test fails', () => {
    const repo = origin();
    const a = repo.commit('A');
    const b = repo.commit('B');
    const h = deployHost();
    const env = { COUSJ_REPO_URL: repo.dir };
    const dataDir = (): string =>
      readFileSync(join(h.root, '.env'), 'utf8').match(/^COUSJ_DATA_DIR=(.*)$/m)?.[1] ?? '';
    const version = (): string =>
      readFileSync(join(dataDir(), 'functions/hello/version.txt'), 'utf8');
    const current = (): string =>
      spawnSync('readlink', ['-f', join(h.root, 'current')], { encoding: 'utf8' }).stdout.trim();
    const calls = (): string => readFileSync(h.log, 'utf8');

    expect(h.run('deploy.sh', [a], env).status).toBe(0);
    expect(current()).toBe(join(h.root, 'releases', a));
    expect(calls()).toContain(`releases/${a}/infra/compose/docker-compose.yml exec -T db pg_dump`);
    expect(version()).toBe('A');
    expect(calls()).toContain(
      `releases/${a}/infra/compose/docker-compose.yml restart realtime auth functions`,
    );

    // 1. `up` fails for B: A's functions and stack come back, and `current` stays on A.
    writeFileSync(join(h.root, 'docker-fails'), `releases/${b}/.* up -d --wait --remove-orphans\n`);
    writeFileSync(h.log, '');
    let run = h.run('deploy.sh', [b], env);
    expect(run.status).toBe(1);
    expect(run.out).toContain(`rolling back to ${a}`);
    // The dump went through the running release A, before B touched the database container.
    expect(
      calls().indexOf(`releases/${a}/infra/compose/docker-compose.yml exec -T db pg_dump`),
    ).toBeLessThan(
      calls().indexOf(`releases/${b}/infra/compose/docker-compose.yml up -d --wait db`),
    );
    expect(current()).toBe(join(h.root, 'releases', a));
    expect(version()).toBe('A');
    expect(calls()).toContain(
      `releases/${a}/infra/compose/docker-compose.yml up -d --wait --remove-orphans`,
    );
    expect(calls()).toContain(`smoke ${a}`);

    // 2. B's smoke test fails: the same rollback.
    writeFileSync(join(h.root, 'docker-fails'), '');
    writeFileSync(join(h.root, 'smoke-fails'), `${b}\n`);
    run = h.run('deploy.sh', [b], env);
    expect(run.status).toBe(1);
    expect(run.out).toContain(`the smoke test failed for ${b}`);
    expect(run.out).toContain(`rolling back to ${a}`);
    expect(current()).toBe(join(h.root, 'releases', a));
    expect(version()).toBe('A');

    // 3. A value refused after the database was touched: the same rollback.
    writeFileSync(join(h.root, 'smoke-fails'), '');
    writeFileSync(
      join(h.root, '.env'),
      readFileSync(join(h.root, '.env'), 'utf8').replace(
        /^AUTH_ALLOWED_PROVIDERS=.*$/m,
        'AUTH_ALLOWED_PROVIDERS=github',
      ),
    );
    run = h.run('deploy.sh', [b], env);
    expect(run.status).toBe(1);
    expect(run.out).toContain('AUTH_ALLOWED_PROVIDERS: keycloak and azure only');
    expect(run.out).toContain(`rolling back to ${a}`);
    expect(version()).toBe('A');

    // The runs took a dump first (one a second at most, by name), readable by its owner alone.
    const dumps = spawnSync('bash', ['-c', `stat -c '%a' "${h.root}"/backups/pre-deploy/*.dump`], {
      encoding: 'utf8',
    })
      .stdout.trim()
      .split('\n');
    expect(dumps.length).toBeGreaterThan(0);
    expect(new Set(dumps)).toEqual(new Set(['600']));
  });

  it('refuses a Compose older than 2.24.4 before touching the stack', () => {
    const repo = origin();
    const a = repo.commit('A');
    const h = deployHost();
    const run = h.run('deploy.sh', [a], {
      COUSJ_REPO_URL: repo.dir,
      COMPOSE_STUB_VERSION: '2.24.3',
    });
    expect(run.status).toBe(1);
    expect(run.out).toContain('docker compose 2.24.4 or later is needed');
    expect(existsSync(h.log)).toBe(false);
  });

  it('stops the stack, its data kept, when a first deploy fails', () => {
    const repo = origin();
    const a = repo.commit('A');
    const h = deployHost();
    writeFileSync(join(h.root, 'docker-fails'), 'up -d --wait --remove-orphans\n');
    const run = h.run('deploy.sh', [a], { COUSJ_REPO_URL: repo.dir });
    expect(run.status).toBe(1);
    expect(run.out).toContain('no previous release: the stack is stopped, its data kept');
    expect(readFileSync(h.log, 'utf8')).toMatch(/docker-compose\.yml down$/m);
    expect(existsSync(join(h.root, 'current'))).toBe(false);
  });

  it('gives psql the secrets on its standard input, never on a command line', () => {
    const repo = origin();
    const a = repo.commit('A');
    const h = deployHost();
    expect(h.run('deploy.sh', [a], { COUSJ_REPO_URL: repo.dir }).status).toBe(0);
    expect(readFileSync(h.log, 'utf8')).not.toContain(SECRET);
    const stdin = readFileSync(join(h.root, 'stdin.log'), 'utf8');
    for (const name of ['kc_password', 'fn_secret', 'ban_key']) {
      expect(stdin).toMatch(new RegExp(`^\\\\set ${name} '${SECRET}-\\d+'$`, 'm'));
    }
    expect(stdin).toContain('set log_min_error_statement = panic;');
  });

  it('refuses a secret that could end its quotes, before psql runs', () => {
    const repo = origin();
    const a = repo.commit('A');
    const h = deployHost({ BAN_HASH_KEY: "abc'; drop table x; --" });
    const run = h.run('deploy.sh', [a], { COUSJ_REPO_URL: repo.dir });
    expect(run.status).toBe(1);
    expect(run.out).toContain('BAN_HASH_KEY must hold letters, digits and ._~+/=- only');
    expect(readFileSync(join(h.root, 'stdin.log'), 'utf8')).not.toContain('drop table');
  });
});

describe('host-audit.sh: who may sign in over SSH (01 §5.4.3)', () => {
  const allowed = (sshdOutput: string): string =>
    host(stagingEnv(), {
      docker: 'exit 0',
      sshd: `printf '%b' '${sshdOutput}'`,
      systemctl: 'exit 0',
    }).run('host-audit.sh').out;
  const line = 'ssh: only deploy and admin may sign in';

  it('passes deploy and admin as sshd prints them: one line per name, or one line for both', () => {
    expect(allowed('allowusers deploy\\nallowusers admin\\n')).toContain(`PASS ${line}`);
    expect(allowed('allowusers deploy admin\\n')).toContain(`PASS ${line}`);
  });

  it('fails a third user, a missing one and no AllowUsers at all', () => {
    for (const out of [
      'allowusers deploy\\nallowusers admin\\nallowusers ubuntu\\n',
      'allowusers deploy\\n',
      'permitrootlogin no\\n',
    ]) {
      expect(allowed(out)).toContain(`FAIL ${line}`);
    }
  });
});

describe('host-audit.sh: published ports (01 §5.4.3)', () => {
  const audit = (ports: string): string => {
    const h = host(stagingEnv(), {
      docker: `if [[ "$*" == *Ports* ]]; then printf '%b' '${ports}'; fi`,
      sshd: 'exit 0',
      systemctl: 'exit 0',
    });
    return h.run('host-audit.sh').out;
  };

  it("passes Caddy's 80 and 443 and loopback ports", () => {
    expect(
      audit(
        'cousj-caddy-1\\t0.0.0.0:80->80/tcp, [::]:80->80/tcp, 0.0.0.0:443->443/tcp, 443/udp\\n' +
          'cousj-studio-1\\t127.0.0.1:3000->3000/tcp\\ncousj-db-1\\t5432/tcp\\n',
      ),
    ).toContain('PASS docker: no public port but 80 and 443');
  });

  it("refuses a range, another container's 80, Caddy's UDP and a specific public address", () => {
    const out = audit(
      'cousj-evil-1\\t127.0.0.1:1->1/tcp, 0.0.0.0:80->80/tcp\\n' +
        'cousj-meta-1\\t0.0.0.0:8080-8081->8080-8081/tcp\\n' +
        'cousj-caddy-1\\t0.0.0.0:443->443/udp\\ncousj-rest-1\\t10.0.0.5:3000->3000/tcp\\n',
    );
    expect(out).toContain('FAIL docker: public ports:');
    for (const bad of [
      'cousj-evil-1 0.0.0.0:80->80/tcp',
      'cousj-meta-1 0.0.0.0:8080-8081->8080-8081/tcp',
      'cousj-caddy-1 0.0.0.0:443->443/udp',
      'cousj-rest-1 10.0.0.5:3000->3000/tcp',
    ]) {
      expect(out).toContain(bad);
    }
  });
});

describe('dns-update.sh (01 §5.6.3)', () => {
  const token = '0123abcd-0000-4000-8000-00000000abcd';
  const curl = (answer: string, log: string): string =>
    `echo "argv: $*" >> "${log}"; cat >> "${log}"; printf '${answer}'`;

  it('sends the token on curl standard input only, never on its command line', () => {
    const scratch = mkdtempSync(join(tmpdir(), 'cousj-curl-'));
    const calls = join(scratch, 'curl.log');
    const h = host(stagingEnv({ DUCKDNS_TOKEN: token }), { curl: curl('OK', calls) });
    const { status, out } = h.run('dns-update.sh');
    expect(status).toBe(0);
    const logged = readFileSync(calls, 'utf8');
    const argv = logged.split('\n').find((line) => line.startsWith('argv: ')) ?? '';
    expect(argv).toBe('argv: -sS --max-time 20 --config -');
    expect(logged).toContain(`domains=cousj-staging&token=${token}&ip=`);
    expect(out).not.toContain(token);
  });

  it('fails on a refused update, a bad token or a name that is not DuckDNS, printing no token', () => {
    const scratch = mkdtempSync(join(tmpdir(), 'cousj-curl-'));
    const calls = join(scratch, 'curl.log');
    const refused = host(stagingEnv({ DUCKDNS_TOKEN: token }), { curl: curl('KO', calls) }).run(
      'dns-update.sh',
    );
    expect(refused.status).toBe(1);
    expect(refused.out).toContain('DuckDNS refused the update');
    expect(refused.out).not.toContain(token);
    expect(host(stagingEnv({ DUCKDNS_TOKEN: 'not-a-token' })).run('dns-update.sh').out).toContain(
      'DUCKDNS_TOKEN is empty or not a DuckDNS token',
    );
    expect(
      host(stagingEnv({ DUCKDNS_TOKEN: token, PUBLIC_BASE_DOMAIN: 'cousj.example.test' })).run(
        'dns-update.sh',
      ).out,
    ).toContain('PUBLIC_BASE_DOMAIN is not a <name>.duckdns.org name');
  });
});

describe('smoke.sh (01 §5.4.5)', () => {
  // A stub curl that answers like the healthy stack; `broken` names the paths that answer wrongly.
  const healthyCurl = (broken: string[] = []): string => `
url="\${@: -1}"
path="/\${url#https://*/}"
for b in ${broken.map((path) => `'${path}'`).join(' ')}; do [[ "$path" == "$b" ]] && { printf 'HTTP/2 200\\r\\nserver: Caddy\\r\\n\\r\\n'; exit 0; }; done
case "$path" in
  /healthz) printf 'HTTP/2 200\\r\\ncache-control: no-store\\r\\nstrict-transport-security: max-age=31536000\\r\\n\\r\\n{}' ;;
  /rest/v1/) printf 'HTTP/2 401\\r\\n\\r\\n' ;;
  /rest/v1/rpc/get_public_config) [[ "$*" == *"apikey: "* && "$*" == *"-X POST"* ]] && printf 'HTTP/2 200\\r\\n\\r\\n{}' || printf 'HTTP/2 401\\r\\n\\r\\n' ;;
  /functions/v1/push-receipts) printf 'HTTP/2 405\\r\\n\\r\\n{"code":"invalid_input"}' ;;
  /auth/v1/settings) printf 'HTTP/2 200\\r\\n\\r\\n{"external":{"email":false,"phone":false,"anonymous_users":false,"keycloak":true,"azure":false}}' ;;
  /realms/usj-dev/.well-known/openid-configuration) printf 'HTTP/2 200\\r\\n\\r\\n{"issuer":"https://idp.${DOMAIN}/realms/usj-dev"}' ;;
  *) printf 'HTTP/2 404\\r\\n\\r\\n' ;;
esac`;
  const healthyDocker = `
sql="\${@: -1}"
case "$sql" in
  *private_only*) echo t ;;
  *app.env*) echo staging ;;
  *has_schema_privilege*) echo 0 ;;
  *) exit 1 ;;
esac`;

  it('passes a healthy stack', () => {
    const h = host(stagingEnv(), { curl: healthyCurl(), docker: healthyDocker });
    const { status, out } = h.run('smoke.sh');
    expect(out).toContain('smoke: OK');
    expect(out).not.toContain('FAIL');
    expect(status).toBe(0);
  });

  it('fails when Studio or the Keycloak admin console answers, or pg_net is open', () => {
    const h = host(stagingEnv(), {
      curl: healthyCurl(['/', '/admin/']),
      docker: healthyDocker.replace('echo 0', 'echo 1'),
    });
    const { status, out } = h.run('smoke.sh');
    expect(status).toBe(1);
    expect(out).toContain('FAIL api / answers (Studio and its routes must stay private)');
    expect(out).toContain('FAIL idp /admin/ answers');
    expect(out).toContain('FAIL pg_net is open to members');
    expect(out).toContain('smoke: 3 check(s) failed');
  });

  it('fails when PostgREST or the functions runtime is down behind a healthy gateway', () => {
    const h = host(stagingEnv(), {
      curl: healthyCurl().replace(
        /\/rest\/v1\/rpc[^\n]*\n[^\n]*push-receipts[^\n]*\n/,
        "  /rest/v1/rpc/get_public_config) printf 'HTTP/2 503\\r\\n\\r\\n' ;;\n  /functions/v1/push-receipts) printf 'HTTP/2 502\\r\\n\\r\\n' ;;\n",
      ),
      docker: healthyDocker,
    });
    const { status, out } = h.run('smoke.sh');
    expect(status).toBe(1);
    expect(out).toContain(
      'FAIL PostgREST does not answer get_public_config() with the publishable key',
    );
    expect(out).toContain('FAIL the functions runtime does not serve our functions');
    expect(out).toContain('smoke: 2 check(s) failed');
  });
});

describe('gen-secrets.sh (01 §6.4)', () => {
  it('prints only to a terminal, so its values never land in a file or a pipe', () => {
    const { status, out } = host({}).run('gen-secrets.sh');
    expect(status).toBe(1);
    expect(out).toContain('gen-secrets: prints to a terminal only');
  });
});

// bootstrap-host.sh (01 §5.4.1 to §5.4.3, runbook steps 5 to 9; B16a). It runs as root on a real host, so
// the tests run it against a scratch folder (COUSJ_ROOT, COUSJ_HOST_PREFIX for /etc and /home) with stub commands
// first on PATH: nothing real is installed, started or written outside the scratch folder.
describe('bootstrap-host.sh (01 §5.4; runbook steps 5 to 9)', { timeout: RUN_MS }, () => {
  const KEY = 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIJQOqfxOrX6SkIPem6S5tDVNaqtogy5DHTG/44v3RNsM';
  const FINGERPRINT = '9DC858229FC7DD38854AE2D88D81803C0EBFCD88';
  const SENTINEL = 'sentinel-secret-value-do-not-print-9f3a';

  interface Boot {
    root: string;
    prefix: string;
    log: string;
    deployKey: string;
    run: (
      args: string[],
      env?: Record<string, string>,
    ) => { status: number | null; out: string; stdout: string };
    read: (path: string) => string;
    calls: () => string[];
  }

  function boot(
    stubs: Record<string, string> = {},
    options: { adminKeys?: string; codename?: string } = {},
  ): Boot {
    const scratch = mkdtempSync(join(tmpdir(), 'cousj-boot-'));
    const prefix = join(scratch, 'host');
    const root = join(prefix, 'opt/cousj');
    const bin = join(scratch, 'bin');
    const log = join(scratch, 'calls.log');
    mkdirSync(bin);
    mkdirSync(join(prefix, 'etc/ssh/sshd_config.d'), { recursive: true });
    mkdirSync(join(prefix, 'etc/sudoers.d'), { recursive: true });
    mkdirSync(join(prefix, 'home/ubuntu/.ssh'), { recursive: true });
    mkdirSync(root, { recursive: true });
    writeFileSync(
      join(prefix, 'etc/os-release'),
      `ID=ubuntu\nVERSION_ID="24.04"\nVERSION_CODENAME=noble\n`,
    );
    writeFileSync(
      join(prefix, 'etc/fstab'),
      'LABEL=cloudimg-rootfs / ext4 defaults 0 1\nproc /proc proc defaults 0 0\n',
    );
    writeFileSync(
      join(prefix, 'home/ubuntu/.ssh/authorized_keys'),
      options.adminKeys ?? `${KEY} ubuntu@laptop\n`,
    );
    writeFileSync(join(root, '.env'), `DUCKDNS_TOKEN=${SENTINEL}\n`, { mode: 0o600 });
    const deployKey = join(scratch, 'deploy.pub');
    writeFileSync(deployKey, `${KEY} cousj-deploy\n`);
    const marks = join(scratch, 'marks');
    mkdirSync(marks);
    const defaults: Record<string, string> = {
      id: `if [ "$1" = -u ]; then echo "\${FAKE_UID:-0}"; exit 0; fi
if [ "$1" = -nG ]; then echo "\${FAKE_GROUPS:-deploy}"; exit 0; fi
[ -e "${marks}/user-$1" ]`,
      getent: `echo "ubuntu:x:1000:1000::${prefix}/home/ubuntu:/bin/bash"`,
      adduser: `echo "adduser $*" >> "${log}"; touch "${marks}/user-\${!#}"`,
      usermod: `echo "usermod $*" >> "${log}"`,
      chown: `echo "chown $*" >> "${log}"`,
      'apt-get': `echo "apt-get $*" >> "${log}"`,
      dpkg: `echo amd64`,
      curl: `echo "curl $*" >> "${log}"; out=""; while [ $# -gt 0 ]; do [ "$1" = -o ] && out="$2"; shift; done; [ -n "$out" ] && echo fake-key > "$out"; exit 0`,
      gpg: `echo "pub:-:4096:1:8D81803C0EBFCD88:::"; echo "fpr:::::::::\${FAKE_FPR:-${FINGERPRINT}}:"; [ -z "\${FAKE_EXTRA_KEY:-}" ] || echo "pub:-:4096:1:AAAAAAAAAAAAAAAA:::"`,
      docker: `echo "docker $*" >> "${log}"; echo "\${FAKE_COMPOSE:-2.29.7}"`,
      systemctl: `echo "systemctl $*" >> "${log}"`,
      mount: `echo "mount $*" >> "${log}"`,
      sshd: `echo "sshd $*" >> "${log}"; [ -z "\${FAKE_SSHD_FAIL:-}" ]`,
      visudo: `echo "visudo $*" >> "${log}"`,
      ...stubs,
    };
    for (const [name, body] of Object.entries(defaults)) {
      writeFileSync(join(bin, name), `#!/usr/bin/env bash\n${body}\n`);
      chmodSync(join(bin, name), 0o755);
    }
    return {
      root,
      prefix,
      log,
      deployKey,
      run: (args, env = {}) => {
        const result = spawnSync(bash(), [join(SCRIPTS, 'bootstrap-host.sh'), ...args], {
          encoding: 'utf8',
          env: {
            ...process.env,
            PATH: `${bin}:${process.env['PATH'] ?? ''}`,
            COUSJ_ROOT: root,
            COUSJ_HOST_PREFIX: prefix,
            SUDO_USER: 'ubuntu',
            ...env,
          },
        });
        return {
          status: result.status,
          out: `${result.stdout}${result.stderr}`,
          stdout: result.stdout,
        };
      },
      read: (path) => readFileSync(join(prefix, path), 'utf8'),
      calls: () => (existsSync(log) ? readFileSync(log, 'utf8').split('\n').filter(Boolean) : []),
    };
  }
  const good = (b: Boot): string[] => ['--deploy-key-file', b.deployKey];

  it('refuses to run as anyone but root, before touching anything', () => {
    const b = boot();
    const { status, out } = b.run(good(b), { FAKE_UID: '1000' });
    expect(status).toBe(1);
    expect(out).toContain('must run as root');
    expect(b.calls()).toEqual([]);
    expect(existsSync(join(b.root, 'bin'))).toBe(false);
  });

  it('refuses an unknown option, a missing key file and a bad deploy key, writing nothing', () => {
    const b = boot();
    expect(b.run([...good(b), '--provider', 'oracle']).out).toContain('usage: bootstrap-host.sh');
    expect(b.run([]).out).toContain('--deploy-key-file');
    expect(b.run(['--deploy-key-file', '/nonexistent']).out).toContain(
      'cannot read the deploy key file',
    );
    const bad: Record<string, string> = {
      'an option before the key': `command="id" ${KEY}\n`,
      'two keys': `${KEY}\n${KEY}\n`,
      'an RSA key': `ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAABAQDpITL968SWkdZ4XK48cD8Q\n`,
      'a short key': 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIJQOqfx\n',
      'a quote in the key': `${KEY.slice(0, -4)}"\\"=\n`,
      'an empty file': '',
    };
    for (const [what, content] of Object.entries(bad)) {
      writeFileSync(b.deployKey, content);
      const result = b.run(good(b));
      expect(result.status, what).toBe(1);
      expect(result.out, what).toContain(
        'deploy key file must hold exactly one ssh-ed25519 public key',
      );
    }
    expect(b.calls()).toEqual([]);
    expect(existsSync(join(b.prefix, 'home/deploy'))).toBe(false);
    expect(existsSync(join(b.prefix, 'etc/ssh/sshd_config.d/10-cousj.conf'))).toBe(false);
  });

  it('sets up the host: users, SSH, the forced-command key, sudoers and the layout', () => {
    const b = boot();
    const { status, out } = b.run(good(b));
    expect(status, out).toBe(0);
    expect(b.read('etc/ssh/sshd_config.d/10-cousj.conf')).toBe(
      'PasswordAuthentication no\nKbdInteractiveAuthentication no\nPermitRootLogin no\nAllowUsers deploy admin\n',
    );
    // Runbook step 6's line, exactly: the key, without its comment.
    const forced = `command="sudo -n ${b.root}/bin/deploy.sh \\"$SSH_ORIGINAL_COMMAND\\"",no-port-forwarding,no-agent-forwarding,no-X11-forwarding,no-pty ${KEY}\n`;
    const authorized = join(b.prefix, 'home/deploy/.ssh/authorized_keys');
    expect(readFileSync(authorized, 'utf8')).toBe(forced);
    expect(statSync(authorized).mode & 0o777).toBe(0o600);
    expect(b.read('etc/sudoers.d/cousj-deploy')).toBe(
      `deploy ALL=(root) NOPASSWD: ${b.root}/bin/deploy.sh\n`,
    );
    expect(statSync(join(b.prefix, 'etc/sudoers.d/cousj-deploy')).mode & 0o777).toBe(0o440);
    expect(b.read('home/admin/.ssh/authorized_keys')).toBe(`${KEY}\n`);
    expect(b.read('etc/sudoers.d/cousj-admin')).toBe('admin ALL=(ALL) NOPASSWD:ALL\n');
    for (const dir of ['bin', 'data', 'releases']) {
      expect(statSync(join(b.root, dir)).isDirectory(), dir).toBe(true);
    }
    for (const file of ['deploy.sh', 'dns-update.sh', 'lib/common.sh']) {
      expect(readFileSync(join(b.root, 'bin', file), 'utf8')).toBe(
        readFileSync(join(SCRIPTS, file), 'utf8'),
      );
    }
    const calls = b.calls();
    expect(calls).toContain(`chown -R root:root ${b.root}/bin`);
    expect(calls).toContain('adduser --disabled-password --gecos  deploy');
    expect(calls).toContain('adduser --disabled-password --gecos  admin');
    expect(calls).toContain('usermod -aG sudo admin');
    expect(calls.filter((c) => /^(iptables|netfilter)/.test(c))).toEqual([]);
    const at = (call: string): number => calls.findIndex((c) => c.startsWith(call));
    expect(at('sshd -t')).toBeGreaterThan(-1);
    expect(at('systemctl reload ssh')).toBeGreaterThan(at('sshd -t'));
    expect(calls.filter((c) => c.startsWith('visudo -cf'))).toHaveLength(2);
    expect(readFileSync(join(b.root, '.env'), 'utf8')).toBe(`DUCKDNS_TOKEN=${SENTINEL}\n`);
    expect(out).not.toContain(SENTINEL);
    expect(out).not.toContain(KEY.split(' ')[1]);
  });

  it('leaves /opt/cousj/bin alone when a deploy has made it a link to its own copy', () => {
    const b = boot();
    const release = join(b.root, 'bin-releases/abc');
    mkdirSync(release, { recursive: true });
    writeFileSync(join(release, 'deploy.sh'), 'from the deploy\n');
    symlinkSync(release, join(b.root, 'bin'));
    const { status, out } = b.run(good(b));
    expect(status, out).toBe(0);
    expect(out).toContain('is a link kept current by deploy.sh');
    expect(readFileSync(join(release, 'deploy.sh'), 'utf8')).toBe('from the deploy\n');
    expect(existsSync(join(release, 'lib'))).toBe(false);
    expect(b.calls().filter((c) => c.startsWith('chown -R root:root'))).toEqual([]);
  });

  it('mounts /proc with hidepid=2 in /etc/fstab, once, keeping the other lines, and remounts it now', () => {
    const b = boot();
    expect(b.run(good(b)).status).toBe(0);
    const fstab =
      'LABEL=cloudimg-rootfs / ext4 defaults 0 1\nproc /proc proc defaults,hidepid=2 0 0\n';
    expect(b.read('etc/fstab')).toBe(fstab);
    expect(b.calls()).toContain('mount -o remount,hidepid=2 /proc');
    expect(b.run(good(b)).status).toBe(0);
    expect(b.read('etc/fstab')).toBe(fstab);
    // A proc line spelled another way is replaced, not doubled.
    writeFileSync(
      join(b.prefix, 'etc/fstab'),
      '/dev/sda1 / ext4 defaults 0 1\n  none /proc proc defaults 0 0\n',
    );
    expect(b.run(good(b)).status).toBe(0);
    expect(b.read('etc/fstab')).toBe(
      '/dev/sda1 / ext4 defaults 0 1\nproc /proc proc defaults,hidepid=2 0 0\n',
    );
  });

  it('installs the DuckDNS timer: every 5 minutes, root, a oneshot with no token anywhere in it', () => {
    const b = boot();
    expect(b.run(good(b)).status).toBe(0);
    const service = b.read('etc/systemd/system/cousj-dns-update.service');
    const timer = b.read('etc/systemd/system/cousj-dns-update.timer');
    expect(service).toContain('Type=oneshot');
    expect(service).toContain('User=root');
    expect(service).toContain(`ExecStart=${b.root}/bin/dns-update.sh\n`);
    expect(service).toContain(`ConditionPathExists=${b.root}/.env`);
    expect(service).toContain('NoNewPrivileges=yes');
    expect(service).not.toMatch(/token|curl|Environment|duckdns\.org/i);
    expect(timer).toContain('OnUnitActiveSec=5min');
    expect(timer).toContain('OnBootSec=');
    expect(timer).toContain('WantedBy=timers.target');
    const calls = b.calls();
    expect(calls).toContain('systemctl daemon-reload');
    expect(calls).toContain('systemctl enable --now cousj-dns-update.timer');
  });

  it('can run again: the same files, the environment file untouched', () => {
    const b = boot();
    expect(b.run(good(b)).status).toBe(0);
    const files = [
      'etc/ssh/sshd_config.d/10-cousj.conf',
      'etc/sudoers.d/cousj-deploy',
      'etc/sudoers.d/cousj-admin',
      'home/deploy/.ssh/authorized_keys',
      'home/admin/.ssh/authorized_keys',
      'etc/systemd/system/cousj-dns-update.service',
      'etc/systemd/system/cousj-dns-update.timer',
    ];
    const first = files.map((f) => b.read(f));
    const second = b.run(good(b));
    expect(second.status, second.out).toBe(0);
    expect(files.map((f) => b.read(f))).toEqual(first);
    expect(b.calls().filter((c) => c.startsWith('adduser'))).toHaveLength(2);
    expect(readFileSync(join(b.root, '.env'), 'utf8')).toBe(`DUCKDNS_TOKEN=${SENTINEL}\n`);
  });

  it('keeps the key of the admin the student names, and refuses an admin with no key (a lock-out)', () => {
    const b = boot();
    const adminFile = join(dirname(b.deployKey), 'admin.pub');
    writeFileSync(adminFile, `${KEY} laptop\n# a comment\n`);
    expect(b.run([...good(b), '--admin-key-file', adminFile]).status).toBe(0);
    expect(b.read('home/admin/.ssh/authorized_keys')).toBe(`${KEY}\n`);

    const none = boot(
      {},
      {
        adminKeys: `# no keys here\ncommand="id" ssh-rsa AAAA\n${KEY} google-ssh {"userName":"x","expireOn":"2026-12-17T18:00:00+0000"}\n`,
      },
    );
    const result = none.run(good(none));
    expect(result.status).toBe(1);
    expect(result.out).toContain('no usable public key for the admin account');
    expect(existsSync(join(none.prefix, 'etc/ssh/sshd_config.d/10-cousj.conf'))).toBe(false);
    expect(none.calls().filter((c) => c.startsWith('systemctl reload'))).toEqual([]);
  });

  it('puts the old SSH settings back, and does not reload, when sshd refuses the new ones', () => {
    const b = boot();
    const config = join(b.prefix, 'etc/ssh/sshd_config.d/10-cousj.conf');
    writeFileSync(config, '# the earlier file\n');
    const { status, out } = b.run(good(b), { FAKE_SSHD_FAIL: '1' });
    expect(status).toBe(1);
    expect(out).toContain('sshd refused the new settings');
    expect(readFileSync(config, 'utf8')).toBe('# the earlier file\n');
    expect(b.calls().filter((c) => c.startsWith('systemctl reload'))).toEqual([]);
  });

  it('refuses a Docker repository key that is not Docker’s, before the repository is added', () => {
    const b = boot();
    const { status, out } = b.run(good(b), { FAKE_FPR: 'A'.repeat(40) });
    expect(status).toBe(1);
    expect(out).toContain('Docker repository key has an unexpected fingerprint');
    expect(existsSync(join(b.prefix, 'etc/apt/sources.list.d/docker.sources'))).toBe(false);
    expect(b.calls().filter((c) => c.includes('docker-ce'))).toEqual([]);
    // Docker's own key first and a second key after it: apt would trust both.
    expect(b.run(good(b), { FAKE_EXTRA_KEY: '1' }).status).toBe(1);
  });

  it('adds Docker’s apt repository, pinned to Ubuntu noble and the key it checked', () => {
    const b = boot();
    expect(b.run(good(b)).status).toBe(0);
    const source = b.read('etc/apt/sources.list.d/docker.sources');
    expect(source).toContain('URIs: https://download.docker.com/linux/ubuntu');
    expect(source).toContain('Suites: noble');
    expect(source).toContain('Architectures: amd64');
    expect(source).toContain('Signed-By: /etc/apt/keyrings/docker.asc');
    expect(
      b.calls().some((c) => c.includes('docker-ce') && c.includes('docker-compose-plugin')),
    ).toBe(true);
  });

  it('refuses a host that is not Ubuntu 24.04, and a Compose older than 2.24.4', () => {
    const wrong = boot();
    writeFileSync(join(wrong.prefix, 'etc/os-release'), 'ID=debian\nVERSION_ID="12"\n');
    expect(wrong.run(good(wrong)).out).toContain('Ubuntu 24.04 only');
    const old = boot();
    const { status, out } = old.run(good(old), { FAKE_COMPOSE: '2.24.3' });
    expect(status).toBe(1);
    expect(out).toContain('Docker Compose 2.24.4 or later is needed');
  });

  it('refuses a deploy account that is in the sudo or docker group', () => {
    const b = boot();
    const { status, out } = b.run(good(b), { FAKE_GROUPS: 'deploy docker' });
    expect(status).toBe(1);
    expect(out).toContain('deploy must be in no group but its own');
    // Ubuntu's adduser also adds `users`, which grants nothing.
    expect(b.run(good(b), { FAKE_GROUPS: 'deploy users' }).status).toBe(0);
  });

  it('refuses to write through a symbolic link in an account’s own folder, and sets their owners', () => {
    const b = boot();
    expect(b.run(good(b)).status).toBe(0);
    expect(b.calls()).toContain(`chown -R deploy:deploy ${b.prefix}/home/deploy/.ssh`);
    expect(b.calls()).toContain(`chown -R admin:admin ${b.prefix}/home/admin/.ssh`);
    const dir = join(b.prefix, 'home/deploy/.ssh');
    rmSync(dir, { recursive: true });
    symlinkSync(join(b.prefix, 'home/admin/.ssh'), dir);
    const result = b.run(good(b));
    expect(result.status).toBe(1);
    expect(result.out).toContain('is a symbolic link');
  });

  it('never reads, prints or writes a value of the environment file', () => {
    const source = readFileSync(join(SCRIPTS, 'bootstrap-host.sh'), 'utf8');
    const code = source.split('\n').filter((line) => !/^\s*#/.test(line));
    expect(code.filter((line) => /env_get|ENV_FILE|\bsource\b|set -x|xtrace/.test(line))).toEqual(
      [],
    );
    expect(code.filter((line) => /\.env\b/.test(line))).toEqual([
      expect.stringContaining('ConditionPathExists'),
    ]);
  });

  it('is shellcheck clean', () => {
    const probe = spawnSync('shellcheck', ['--version'], { encoding: 'utf8' });
    // CI's runners ship shellcheck and a missing one fails there; a developer machine without it warns (no skipped test).
    if (probe.status !== 0) {
      if (process.env['CI']) throw new Error('shellcheck is not installed on this CI runner');
      console.warn('shellcheck is not installed: the bootstrap script was not checked here');
      return;
    }
    const result = spawnSync(
      'shellcheck',
      ['-x', '-P', 'SCRIPTDIR', join(SCRIPTS, 'bootstrap-host.sh'), join(SCRIPTS, 'lib/common.sh')],
      { encoding: 'utf8' },
    );
    expect(result.stdout + result.stderr).toBe('');
    expect(result.status).toBe(0);
  });

  it('is the runbook: its steps 5 to 9 and the timer point at the script', () => {
    const runbook = read('docs/runbooks/staging-host.md');
    expect(runbook).toContain('infra/scripts/bootstrap-host.sh --deploy-key-file');
    expect(runbook).not.toMatch(/--provider/);
    expect(runbook).toContain(
      'command="sudo -n /opt/cousj/bin/deploy.sh \\"$SSH_ORIGINAL_COMMAND\\"",no-port-forwarding,no-agent-forwarding,no-X11-forwarding,no-pty ssh-ed25519 <public key>',
    );
  });
});
