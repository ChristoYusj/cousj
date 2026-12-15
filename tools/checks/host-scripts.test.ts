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
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseEnvNames } from './env-check.ts';
import { read, repoRoot } from './lib/repo.ts';

const SCRIPTS = join(repoRoot, 'infra/scripts');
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
});

describe('gen-secrets.sh (01 §6.4)', () => {
  it('prints only to a terminal, so its values never land in a file or a pipe', () => {
    const { status, out } = host({}).run('gen-secrets.sh');
    expect(status).toBe(1);
    expect(out).toContain('gen-secrets: prints to a terminal only');
  });
});
