// The watchdog probe (B17; design 01 §14.4, §5.4.6): the monitors, the certificate check, the `ops-health` verdict,
// and the wiring of .github/workflows/uptime-probe.yml (pinned actions, no secret on a run line, skips while
// STAGING_DEPLOY is off, its own environment). actionlint and zizmor run over every workflow in the `static` job.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import {
  certDaysLeft,
  CERT_MIN_DAYS,
  evaluateOpsHealth,
  monitors,
  parseConfig,
  probe,
  type Deps,
  type Monitor,
} from './uptime-probe.ts';

const repoFile = (path: string): string =>
  readFileSync(fileURLToPath(new URL(`../../${path}`, import.meta.url)), 'utf8');

const DOMAIN = 'cousj-staging.test';
const TOKEN = 'fake-ops-token';
const KEY = 'fake-publishable-key';
const NOW = new Date('2026-12-20T00:10:00Z');
const FAR = '2027-03-01T00:00:00Z';

const base = { STAGING_PUBLIC_DOMAIN: DOMAIN };
const everything = {
  ...base,
  STAGING_PROBES: 'console, tiles ,www,rest,realtime,ops-health',
  STAGING_PUBLISHABLE_KEY: KEY,
  OPS_HEALTH_TOKEN: TOKEN,
};

describe('parseConfig', () => {
  it('reads the domain and starts with the two always-on monitors', () => {
    expect(parseConfig(base)).toEqual({
      domain: DOMAIN,
      probes: [],
      publishableKey: '',
      opsToken: '',
    });
  });

  it.each([
    '',
    'https://x.test',
    'a b.test',
    'x.test/..',
    'x.test:443',
    'X.TEST',
    'x.test.',
    '-x.test',
    'a..test',
  ])('refuses the domain %j', (domain) => {
    expect(() => parseConfig({ STAGING_PUBLIC_DOMAIN: domain })).toThrow(/STAGING_PUBLIC_DOMAIN/);
  });

  it('refuses a missing domain', () => {
    expect(() => parseConfig({})).toThrow(/STAGING_PUBLIC_DOMAIN/);
  });

  it('splits the optional probes on commas and trims them', () => {
    expect(parseConfig(everything).probes).toEqual([
      'console',
      'tiles',
      'www',
      'rest',
      'realtime',
      'ops-health',
    ]);
  });

  it('refuses an unknown probe name, a typo must not switch a probe off silently', () => {
    expect(() => parseConfig({ ...base, STAGING_PROBES: 'tiles,consol' })).toThrow(/consol/);
  });

  it.each(['rest', 'realtime'])('%s needs the publishable key', (name) => {
    expect(() => parseConfig({ ...base, STAGING_PROBES: name })).toThrow(/STAGING_PUBLISHABLE_KEY/);
  });

  it('ops-health needs the token', () => {
    expect(() => parseConfig({ ...base, STAGING_PROBES: 'ops-health' })).toThrow(
      /OPS_HEALTH_TOKEN/,
    );
  });
});

describe('monitors', () => {
  const list = (env: Record<string, string>): Monitor[] => monitors(parseConfig(env));
  const byName = (env: Record<string, string>, name: string): Monitor => {
    const found = list(env).find((monitor) => monitor.name === name);
    if (!found) throw new Error(`no monitor ${name}`);
    return found;
  };

  it('always probes the keyless health URL and the identity provider', () => {
    expect(list(base).map((m) => [m.name, m.method, m.url])).toEqual([
      ['api healthz', 'GET', `https://api.${DOMAIN}/healthz`],
      [
        'idp discovery',
        'GET',
        `https://idp.${DOMAIN}/realms/usj-dev/.well-known/openid-configuration`,
      ],
    ]);
  });

  it('adds the optional ones named in STAGING_PROBES', () => {
    expect(list(everything).map((m) => m.name)).toEqual([
      'api healthz',
      'idp discovery',
      'console',
      'tiles',
      'www',
      'rest',
      'realtime',
      'ops-health',
    ]);
  });

  it('tiles is a HEAD of the style, as the design says', () => {
    expect(byName(everything, 'tiles')).toMatchObject({
      method: 'HEAD',
      url: `https://tiles.${DOMAIN}/style.json`,
    });
  });

  it('only ops-health carries the token, in the x-ops-token header, and only rest carries the key', () => {
    for (const monitor of list(everything)) {
      const headers = monitor.headers ?? {};
      if (monitor.name === 'ops-health') expect(headers['x-ops-token']).toBe(TOKEN);
      else expect(headers['x-ops-token']).toBeUndefined();
      if (monitor.name === 'rest') expect(headers['apikey']).toBe(KEY);
      else expect(headers['apikey']).toBeUndefined();
      expect(monitor.url).not.toContain(TOKEN);
    }
  });

  it('realtime is a WebSocket on the vsn 1.0.0 path with the key in its query', () => {
    expect(byName(everything, 'realtime')).toMatchObject({
      websocket: true,
      url: `wss://api.${DOMAIN}/realtime/v1/websocket?apikey=${KEY}&vsn=1.0.0`,
    });
  });

  it('every monitor names its host so the certificate check can reach each one', () => {
    for (const monitor of list(everything)) {
      expect(monitor.host).toMatch(new RegExp(`\\.${DOMAIN.replaceAll('.', '\\.')}$`));
    }
  });
});

describe('certDaysLeft', () => {
  it('counts whole days, rounding down', () => {
    expect(certDaysLeft('2026-12-30T00:10:00Z', NOW)).toBe(10);
    expect(certDaysLeft('2026-12-30T12:00:00Z', NOW)).toBe(10);
    expect(certDaysLeft('2026-12-20T00:09:00Z', NOW)).toBeLessThan(0);
  });

  it('reads the date format Node prints', () => {
    expect(certDaysLeft('Jan  3 00:10:00 2027 GMT', NOW)).toBe(14);
  });

  it('treats an unreadable date as expired, not as fine', () => {
    expect(certDaysLeft('never', NOW)).toBe(-Infinity);
  });

  it('keeps the design threshold of 14 days', () => {
    expect(CERT_MIN_DAYS).toBe(14);
  });
});

describe('evaluateOpsHealth', () => {
  const healthy = { ok: true, checks: { db: { ok: true }, idle_margin: { ok: true } } };

  it('passes a healthy answer', () => {
    expect(evaluateOpsHealth(healthy, true)).toEqual([]);
  });

  it('fails on ok:false and names the failed checks, never their content', () => {
    const body = {
      ok: false,
      checks: { db: { ok: true }, osrm: { ok: false, detail: 'secret-ish' }, backup_age_h: false },
    };
    const failures = evaluateOpsHealth(body, false);
    expect(failures).toEqual(['ops-health ok is false (osrm, backup_age_h)']);
    expect(failures.join()).not.toContain('secret-ish');
  });

  it('fails when ok is missing or not a boolean true', () => {
    expect(evaluateOpsHealth({}, false)).toHaveLength(1);
    expect(evaluateOpsHealth({ ok: 'true' }, false)).toHaveLength(1);
    expect(evaluateOpsHealth(null, false)).toHaveLength(1);
    expect(evaluateOpsHealth('x', false)).toHaveLength(1);
  });

  it('reads idle_margin only on the first run of the day (01 §5.4.6), and it never turns ok false', () => {
    const idle = { ok: true, checks: { idle_margin: { ok: false, mem_min_24h_pct: 12 } } };
    expect(evaluateOpsHealth(idle, false)).toEqual([]);
    expect(evaluateOpsHealth(idle, true)).toEqual([
      'ops-health idle_margin: the host memory margin is gone',
    ]);
  });

  it('does not fail a run for a missing idle_margin (it exists on option a only)', () => {
    expect(evaluateOpsHealth({ ok: true, checks: {} }, true)).toEqual([]);
    expect(evaluateOpsHealth({ ok: true }, true)).toEqual([]);
  });
});

describe('probe', () => {
  type Call = { url: string; method: string; init: RequestInit };

  function deps(over: Partial<Deps> = {}): { deps: Deps; calls: Call[]; sleeps: number[] } {
    const calls: Call[] = [];
    const sleeps: number[] = [];
    const made: Deps = {
      now: () => NOW,
      fetch: (url, init) => {
        calls.push({ url, method: init.method ?? 'GET', init });
        const body = url.includes('ops-health') ? JSON.stringify({ ok: true, checks: {} }) : '{}';
        return Promise.resolve(new Response(body, { status: 200 }));
      },
      cert: () => Promise.resolve(FAR),
      websocket: () => Promise.resolve(),
      sleep: (ms) => {
        sleeps.push(ms);
        return Promise.resolve();
      },
      ...over,
    };
    return { deps: made, calls, sleeps };
  }

  it('passes when every monitor answers and every certificate is far from expiry', async () => {
    const d = deps();
    const result = await probe(parseConfig(everything), d.deps);
    expect(result.failed).toBe(false);
    expect(result.lines.filter((line) => line.startsWith('FAIL'))).toEqual([]);
    expect(result.lines).toContain('PASS api healthz');
    expect(result.lines).toContain('PASS cert api');
  });

  it('never follows a redirect, has a timeout, and sends no cookies', async () => {
    const d = deps();
    await probe(parseConfig(base), d.deps);
    for (const call of d.calls) {
      expect(call.init.redirect).toBe('manual');
      expect(call.init.signal).toBeInstanceOf(AbortSignal);
      expect(call.init.credentials).toBe('omit');
    }
  });

  it('fails the run on a wrong status and names the monitor and the status only', async () => {
    const d = deps({
      fetch: (url) =>
        Promise.resolve(new Response('', { status: url.includes('idp.') ? 503 : 200 })),
    });
    const result = await probe(parseConfig(base), d.deps);
    expect(result.failed).toBe(true);
    expect(result.lines).toContain('FAIL idp discovery: status 503');
    expect(result.lines).toContain('PASS api healthz');
  });

  it('a redirect is a failure, since every probed URL answers 200 itself', async () => {
    const d = deps({ fetch: () => Promise.resolve(new Response('', { status: 302 })) });
    const result = await probe(parseConfig(base), d.deps);
    expect(result.lines).toContain('FAIL api healthz: status 302');
  });

  it('tries a failing monitor twice, after a pause, so one dropped packet is no alert', async () => {
    let calls = 0;
    const d = deps({
      fetch: () => {
        calls += 1;
        return calls === 1
          ? Promise.reject(new TypeError('fetch failed: https://secret.example/?apikey=abc'))
          : Promise.resolve(new Response('{}', { status: 200 }));
      },
    });
    const result = await probe(parseConfig(base), d.deps);
    expect(result.failed).toBe(false);
    expect(d.sleeps.length).toBe(1);
  });

  it('still fails after the second try, and prints only the error class, never its message', async () => {
    const d = deps({
      fetch: () => Promise.reject(new TypeError('fetch failed: wss://x/?apikey=abc')),
    });
    const result = await probe(parseConfig(base), d.deps);
    expect(result.failed).toBe(true);
    expect(result.lines).toContain('FAIL api healthz: TypeError');
    expect(result.lines.join('\n')).not.toContain('apikey');
  });

  it('fails when a certificate has under 14 days left, and names the host only', async () => {
    const d = deps({
      cert: (host) => Promise.resolve(host.startsWith('idp.') ? '2026-12-30T00:00:00Z' : FAR),
    });
    const result = await probe(parseConfig(base), d.deps);
    expect(result.failed).toBe(true);
    expect(result.lines).toContain('FAIL cert idp: 9 days left, under 14');
    expect(result.lines).toContain('PASS cert api');
  });

  it('fails when the certificate cannot be read', async () => {
    const d = deps({ cert: () => Promise.reject(new Error('ECONNREFUSED 10.0.0.1')) });
    const result = await probe(parseConfig(base), d.deps);
    expect(result.failed).toBe(true);
    expect(result.lines).toContain('FAIL cert api: Error');
    expect(result.lines.join('\n')).not.toContain('10.0.0.1');
  });

  it('fails when the realtime WebSocket does not open', async () => {
    const d = deps({ websocket: () => Promise.reject(new Error('closed ?apikey=abc')) });
    const result = await probe(parseConfig(everything), d.deps);
    expect(result.lines).toContain('FAIL realtime: Error');
    expect(result.lines.join('\n')).not.toContain(KEY);
  });

  it('fails on ops-health ok:false, on a non-JSON body and on a wrong status', async () => {
    const cases: [Response, string][] = [
      [
        new Response(JSON.stringify({ ok: false, checks: { db: { ok: false } } })),
        'ops-health ok is false (db)',
      ],
      [new Response('<html>'), 'not JSON'],
      [new Response('', { status: 401 }), 'status 401'],
    ];
    for (const [response, text] of cases) {
      const d = deps({
        fetch: (url) =>
          Promise.resolve(url.includes('ops-health') ? response.clone() : new Response('{}')),
      });
      const result = await probe(parseConfig(everything), d.deps);
      expect(result.failed, text).toBe(true);
      expect(
        result.lines.some((line) => line.startsWith('FAIL ops-health') && line.includes(text)),
        text,
      ).toBe(true);
    }
  });

  it('reads idle_margin on the first run of the day (hour 0 or 1 UTC) and on a manual run only', async () => {
    const idle = JSON.stringify({ ok: true, checks: { idle_margin: { ok: false } } });
    const answer = (url: string): Response =>
      new Response(url.includes('ops-health') ? idle : '{}', { status: 200 });
    const at = (iso: string, manual = false): Promise<{ failed: boolean }> =>
      probe(
        { ...parseConfig(everything), manual },
        deps({ now: () => new Date(iso), fetch: (url) => Promise.resolve(answer(url)) }).deps,
      );
    expect((await at('2026-12-20T00:05:00Z')).failed).toBe(true);
    expect((await at('2026-12-20T01:40:00Z')).failed).toBe(true);
    expect((await at('2026-12-20T02:05:00Z')).failed).toBe(false);
    expect((await at('2026-12-20T13:05:00Z')).failed).toBe(false);
    expect((await at('2026-12-20T13:05:00Z', true)).failed).toBe(true);
  });

  it('never prints the token, the key or a URL with a query', async () => {
    const d = deps({ fetch: () => Promise.resolve(new Response('', { status: 500 })) });
    const result = await probe(parseConfig(everything), d.deps);
    const text = result.lines.join('\n');
    expect(text).not.toContain(TOKEN);
    expect(text).not.toContain(KEY);
    expect(text).not.toContain('https://');
  });
});

describe('.github/workflows/uptime-probe.yml', () => {
  const text = repoFile('.github/workflows/uptime-probe.yml');
  type Step = {
    uses?: string;
    run?: string;
    env?: Record<string, string>;
    with?: Record<string, unknown>;
  };
  const workflow = parse(text) as {
    on: Record<string, unknown>;
    permissions: unknown;
    concurrency: { group: string; 'cancel-in-progress': boolean };
    jobs: Record<
      string,
      {
        if?: string;
        environment?: string;
        'timeout-minutes'?: number;
        permissions?: Record<string, string>;
        steps: Step[];
      }
    >;
  };
  const job = workflow.jobs['probe'];
  const steps = job?.steps ?? [];

  it('runs every two hours and by hand, and on nothing else (09 §5.1)', () => {
    expect(Object.keys(workflow.on).sort()).toEqual(['schedule', 'workflow_dispatch']);
    expect(workflow.on['schedule']).toEqual([{ cron: '0 */2 * * *' }]);
  });

  it('has one job, named probe, with no permissions at the top and only a contents read in the job', () => {
    expect(Object.keys(workflow.jobs)).toEqual(['probe']);
    expect(workflow.permissions).toEqual({});
    expect(job?.permissions).toEqual({ contents: 'read' });
  });

  it('skips cleanly while STAGING_DEPLOY is not on, and outside the main repository and branch', () => {
    const condition = job?.if ?? '';
    expect(condition).toContain("vars.STAGING_DEPLOY == 'on'");
    expect(condition).toContain("github.repository == 'christoyaz/cousj'");
    expect(condition).toContain("github.ref == 'refs/heads/main'");
  });

  it('runs in its own environment, staging-probe, never staging or staging-e2e', () => {
    expect(job?.environment).toBe('staging-probe');
  });

  it('has a timeout and a concurrency group that does not cancel', () => {
    expect(job?.['timeout-minutes']).toBeLessThanOrEqual(10);
    expect(workflow.concurrency).toEqual({ group: 'uptime-probe', 'cancel-in-progress': false });
  });

  it('pins every action to a full commit SHA', () => {
    const uses = steps.map((step) => step.uses).filter((value): value is string => !!value);
    expect(uses.length).toBeGreaterThan(0);
    for (const value of uses) expect(value).toMatch(/^[\w.-]+\/[\w.-]+@[0-9a-f]{40}( |$)/);
  });

  it('checks out without keeping the token', () => {
    const checkout = steps.find((step) => step.uses?.startsWith('actions/checkout@'));
    expect(checkout?.with?.['persist-credentials']).toBe(false);
  });

  it('no run line has an expression in it, and no run line mentions a secret', () => {
    for (const step of steps) {
      expect(step.run ?? '').not.toContain('${{');
      expect(step.run ?? '').not.toMatch(/secrets\.|OPS_HEALTH_TOKEN|PUBLISHABLE/);
    }
  });

  it('passes the secret to one step only, through its env, and runs the probe there', () => {
    const holders = steps.filter((step) =>
      Object.values(step.env ?? {}).some((value) => value.includes('secrets.')),
    );
    expect(holders).toHaveLength(1);
    expect(holders[0]?.env?.['OPS_HEALTH_TOKEN']).toBe('${{ secrets.OPS_HEALTH_TOKEN }}');
    expect(holders[0]?.run).toBe('node tools/ci/uptime-probe.ts');
    expect(text.match(/secrets\./g)).toHaveLength(1);
  });

  it('reads the domain and the optional names from variables, not from a secret', () => {
    const env = steps.find((step) => step.run?.includes('uptime-probe.ts'))?.env ?? {};
    expect(env['STAGING_PUBLIC_DOMAIN']).toBe('${{ vars.STAGING_PUBLIC_DOMAIN }}');
    expect(env['STAGING_PROBES']).toBe('${{ vars.STAGING_PROBES }}');
    expect(env['STAGING_PUBLISHABLE_KEY']).toBe('${{ vars.STAGING_PUBLISHABLE_KEY }}');
  });

  it('the environment names it uses are written in the runbook for the student', () => {
    const runbook = repoFile('docs/runbooks/uptime-probe.md');
    for (const name of [
      'staging-probe',
      'STAGING_PUBLIC_DOMAIN',
      'STAGING_PROBES',
      'STAGING_PUBLISHABLE_KEY',
      'OPS_HEALTH_TOKEN',
      'STAGING_DEPLOY',
    ])
      expect(runbook, name).toContain(name);
  });
});
