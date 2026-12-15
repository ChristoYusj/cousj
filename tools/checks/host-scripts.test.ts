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
import { basename, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseEnvNames } from './env-check.ts';
import { read, repoRoot } from './lib/repo.ts';

const SCRIPTS = join(repoRoot, 'infra/scripts');
const DOMAIN = 'cousj-staging.duckdns.org';
const TENANT = '00000000-0000-4000-8000-000000000001';
// Our own Entra test directory on staging (01 §8.3): a fictitious tenant id and directory name.
const TEST_DIRECTORY = '00000000-0000-4000-8000-000000000002';
// USJ's Entra tenant id is public (its OpenID metadata; 08 §5.1); production allows it alone.
const USJ_TENANT = ['2ad96934-43e5-41c2-', '9761-f335fe214cc3'].join('');
/** A good production file: staging's, with USJ's Entra as the only way in (08 §5.1, 01 §8.4). */
function productionEnv(overrides: Record<string, string> = {}): Record<string, string> {
  return stagingEnv({
    APP_ENV: 'production',
    COMPOSE_PROFILES: 'core,pooler,edge',
    CADDY_IDP_SITE: 'off',
    AUTH_PROVIDER: 'azure',
    AUTH_ALLOWED_PROVIDERS: 'azure',
    AUTH_ALLOWED_TIDS: USJ_TENANT,
    AUTH_ALLOWED_EMAIL_DOMAINS: 'usj.edu.lb,net.usj.edu.lb',
    KEYCLOAK_ENABLED: 'false',
    AZURE_ENABLED: 'true',
    AZURE_CLIENT_ID: TENANT,
    AZURE_SECRET: SECRET,
    AZURE_TENANT_URL: `https://login.microsoftonline.com/${USJ_TENANT}/v2.0`,
    ADDITIONAL_REDIRECT_URLS: `cousj://auth/callback,https://console.${DOMAIN}/auth/callback`,
    ...overrides,
  });
}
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
    ADDITIONAL_REDIRECT_URLS: `cousj-staging://auth/callback,https://console.${DOMAIN}/auth/callback`,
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
    AZURE_ENABLED: 'false',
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
        OPS_HEALTH_TOKEN: '', // B16a part 4, round 1: smoke.sh needs it, and ops-health answers nothing without it
        KEYCLOAK_SECRET: 'cousj-local-dev',
        POSTGRES_PASSWORD: 'your-super-secret-and-long-postgres-password',
      }),
    ).run('preflight.sh');
    expect(status).toBe(1);
    expect(out).toContain('BAN_HASH_KEY is empty');
    expect(out).toContain('OPS_HEALTH_TOKEN is empty');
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

  // B16a part 5: the host half of 08 §5.3's config check, where the .env lives (the host has no Node).
  it('accepts staging with Keycloak and our Entra test directory on disjoint domains, and production', () => {
    const both = host(
      stagingEnv({
        AUTH_ALLOWED_PROVIDERS: 'keycloak,azure',
        AUTH_ALLOWED_TIDS: `${TENANT},${TEST_DIRECTORY}`,
        AUTH_ALLOWED_EMAIL_DOMAINS: 'demo.usj.test,net.demo.usj.test,cousjtest.onmicrosoft.com',
        AZURE_ENABLED: 'true',
        AZURE_TENANT_URL: `https://login.microsoftonline.com/${TEST_DIRECTORY}/v2.0`,
      }),
    ).run('preflight.sh');
    expect(both.out).toContain('preflight: OK (staging');
    expect(both.status).toBe(0);
    const production = host(productionEnv()).run('preflight.sh');
    expect(production.out).toContain('preflight: OK (production, profiles core,pooler,edge)');
    expect(production.status).toBe(0);
  });

  it('refuses staging providers out of step, USJ tenant or domains, and domains no provider owns', () => {
    const { status, out } = host(
      stagingEnv({
        AUTH_ALLOWED_PROVIDERS: 'azure,google',
        AUTH_PROVIDER: 'keycloak',
        AUTH_ALLOWED_TIDS: `${TENANT},${USJ_TENANT},not-a-guid`,
        AUTH_ALLOWED_EMAIL_DOMAINS: 'demo.usj.test,usj.edu.lb,cousjtest.onmicrosoft.com',
        AZURE_ENABLED: 'false',
      }),
    ).run('preflight.sh');
    expect(status).toBe(1);
    for (const finding of [
      'AUTH_ALLOWED_PROVIDERS may hold keycloak and azure only',
      'AUTH_PROVIDER must be one of AUTH_ALLOWED_PROVIDERS',
      'KEYCLOAK_ENABLED must be true exactly when AUTH_ALLOWED_PROVIDERS holds keycloak',
      'AZURE_ENABLED must be true exactly when AUTH_ALLOWED_PROVIDERS holds azure',
      'staging must allow keycloak (AUTH_ALLOWED_PROVIDERS)',
      'AUTH_ALLOWED_TIDS must hold lower-case tenant GUIDs',
      "staging must never allow USJ's tenant (AUTH_ALLOWED_TIDS; 08 §5.1)",
      'AUTH_ALLOWED_EMAIL_DOMAINS on staging: each domain belongs to one enabled provider (demo.usj.test and net.demo.usj.test for keycloak, <directory>.onmicrosoft.com for azure)',
    ]) {
      expect(out).toContain(finding);
    }
  });

  it('refuses a staging Entra directory whose tenant or domain is missing from the allow lists', () => {
    const { status, out } = host(
      stagingEnv({
        AUTH_ALLOWED_PROVIDERS: 'keycloak,azure',
        AZURE_ENABLED: 'true',
        AZURE_TENANT_URL: 'https://login.microsoftonline.com/common/v2.0',
      }),
    ).run('preflight.sh');
    expect(status).toBe(1);
    expect(out).toContain(
      'AZURE_TENANT_URL must be https://login.microsoftonline.com/<a tenant of AUTH_ALLOWED_TIDS>/v2.0',
    );
    expect(out).toContain(
      'AUTH_ALLOWED_EMAIL_DOMAINS on staging needs a domain for each enabled provider',
    );
  });

  it("refuses production with another tenant, a test domain, staging's app scheme or a wildcard", () => {
    const { status, out } = host(
      productionEnv({
        AUTH_ALLOWED_TIDS: `${USJ_TENANT},${TENANT}`,
        AZURE_TENANT_URL: `https://login.microsoftonline.com/${TENANT}`,
        AUTH_ALLOWED_EMAIL_DOMAINS: 'usj.edu.lb,demo.usj.test',
        ADDITIONAL_REDIRECT_URLS: 'cousj-staging://auth/callback,https://*.example.test/**',
      }),
    ).run('preflight.sh');
    expect(status).toBe(1);
    for (const finding of [
      "production allows USJ's tenant only (AUTH_ALLOWED_TIDS)",
      "AZURE_TENANT_URL must name USJ's tenant in production",
      'production allows usj.edu.lb and net.usj.edu.lb only (AUTH_ALLOWED_EMAIL_DOMAINS)',
      'ADDITIONAL_REDIRECT_URLS may hold cousj://auth/callback and https://console.<PUBLIC_BASE_DOMAIN>/auth/callback only',
    ]) {
      expect(out).toContain(finding);
    }
  });

  it("refuses a token lifetime or session time-box other than the design's, and a foreign redirect", () => {
    const { status, out } = host(
      stagingEnv({
        JWT_EXPIRY: '86400',
        GOTRUE_SESSIONS_TIMEBOX: '8760h',
        ADDITIONAL_REDIRECT_URLS: 'cousj-staging://auth/callback,cousj://auth/callback',
      }),
    ).run('preflight.sh');
    expect(status).toBe(1);
    for (const finding of [
      'JWT_EXPIRY must be 3600 (08 §5.3)',
      'GOTRUE_SESSIONS_TIMEBOX must be 720h (the 30-day re-SSO, 08 §5.3)',
      'ADDITIONAL_REDIRECT_URLS may hold cousj-staging://auth/callback and https://console.<PUBLIC_BASE_DOMAIN>/auth/callback only',
    ]) {
      expect(out).toContain(finding);
    }
  });

  // Review round 1 (lows 1 and 2): staging allows the realm's tenant and, with Entra, the directory's only;
  // the redirect list holds this environment's app scheme.
  it('refuses a third staging tenant and a redirect list without the app scheme', () => {
    const { status, out } = host(
      stagingEnv({
        AUTH_ALLOWED_TIDS: `${TENANT},${TEST_DIRECTORY}`,
        ADDITIONAL_REDIRECT_URLS: `https://console.${DOMAIN}/auth/callback`,
      }),
    ).run('preflight.sh');
    expect(status).toBe(1);
    expect(out).toContain(
      "AUTH_ALLOWED_TIDS on staging: the realm's tenant, and the test directory's with azure (no other)",
    );
    expect(out).toContain('ADDITIONAL_REDIRECT_URLS must hold cousj-staging://auth/callback');
  });

  // Security review (medium 1): GoTrue reads 1, t and TRUE as true, so a switch is true or false, nothing else.
  it('refuses a provider switch that is neither true nor false', () => {
    for (const env of [
      productionEnv({ KEYCLOAK_ENABLED: '1' }),
      stagingEnv({ AZURE_ENABLED: 'TRUE' }),
    ]) {
      const { status, out } = host(env).run('preflight.sh');
      expect(status).toBe(1);
      expect(out).toMatch(/(KEYCLOAK|AZURE)_ENABLED must be true or false/);
    }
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

describe('deploy.sh: the whole run, with a stub Docker (01 §5.4.5)', () => {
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
  // smoke.sh's release is the folder it runs from: here the repository itself.
  const releaseName = basename(repoRoot);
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
  /functions/v1/ops-health)
    if [[ "$*" == *"-H @-"* ]] && grep -q '^x-ops-token: .' ; then
      printf 'HTTP/2 503\\r\\n\\r\\n{"ok":false,"env":"staging","version":"%s","checks":{"db":true}}' "\${OPS_VERSION:-${releaseName}}"
    else printf 'HTTP/2 401\\r\\n\\r\\n{"error":"forbidden"}'; fi ;;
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

  // B16a part 4: ops-health refuses a caller without the token, and with it reports this release and a
  // database that answers. Its overall ok is not asked: a job that has not run yet on a new database is stale.
  it('fails when ops-health answers without the token, or reports another release or no database', () => {
    for (const [curl, line] of [
      [
        healthyCurl().replace(
          /if \[\[ "\$\*" == \*"-H @-"\* \]\] && grep -q '\^x-ops-token: \.' ; then/,
          'if true; then',
        ),
        'FAIL ops-health answers without its token',
      ],
      [
        healthyCurl().replace('${OPS_VERSION:-', '${OPS_VERSION_UNSET:-old'),
        'FAIL ops-health does not report this release with a database that answers',
      ],
      [
        healthyCurl().replace('"checks":{"db":true}', '"checks":{"db":false}'),
        'FAIL ops-health does not report this release with a database that answers',
      ],
    ] as const) {
      const { status, out } = host(stagingEnv(), { curl, docker: healthyDocker }).run('smoke.sh');
      expect(status).toBe(1);
      expect(out).toContain(line);
    }
  });

  // B16a part 5: the live half of 08 §5.3's config check, against Auth's public settings after each deploy.
  it("fails when Auth's live settings enable another provider, SAML or auto-confirm, or the wrong one", () => {
    const settings =
      '{"external":{"email":false,"phone":false,"anonymous_users":false,"keycloak":true,"azure":false}';
    for (const [env, body] of [
      [stagingEnv(), settings.replace('"azure":false', '"azure":false,"google":true')],
      [stagingEnv(), settings.replace('}', '},"saml_enabled":true')],
      [stagingEnv(), settings.replace('}', '},"mailer_autoconfirm":true')],
      [
        stagingEnv(),
        settings
          .replace('"keycloak":true', '"keycloak":false')
          .replace('"azure":false', '"azure":true'),
      ],
      [productionEnv(), settings],
    ] as const) {
      const curl = healthyCurl().replace(settings, body);
      const { status, out } = host(env, { curl, docker: healthyDocker }).run('smoke.sh');
      expect(status).toBe(1);
      expect(out).toContain(
        "FAIL Auth settings: only this environment's SSO providers on (08 §5.1); e-mail, phone, anonymous, SAML and auto-confirm off",
      );
    }
    const production = healthyCurl().replace(
      settings,
      settings
        .replace('"keycloak":true', '"keycloak":false')
        .replace('"azure":false', '"azure":true'),
    );
    const ok = host(productionEnv(), { curl: production, docker: healthyDocker }).run('smoke.sh');
    expect(ok.out).toContain(
      "PASS Auth: SSO only, with this environment's providers (no e-mail, phone, anonymous or SAML sign-in)",
    );
  });

  it('sends the ops token on stdin, never on the command line, and prints no value', () => {
    const h = host(stagingEnv(), { curl: healthyCurl(), docker: healthyDocker });
    const { out } = h.run('smoke.sh');
    expect(out).toContain('PASS ops-health refuses a call without its token');
    expect(out).toContain('PASS ops-health reports this release and a database that answers');
    expect(out).not.toContain(SECRET);
    expect(read('infra/scripts/smoke.sh')).not.toMatch(/-H "x-ops-token/i);
  });
});

describe('gen-secrets.sh (01 §6.4)', () => {
  it('prints only to a terminal, so its values never land in a file or a pipe', () => {
    const { status, out } = host({}).run('gen-secrets.sh');
    expect(status).toBe(1);
    expect(out).toContain('gen-secrets: prints to a terminal only');
  });
});
