// The watchdog probe (B17; design 01 §14.4, §5.4.6): .github/workflows/uptime-probe.yml runs this every two
// hours from a GitHub runner, a second provider, and a failed run is the alert (GitHub e-mails the student).
// Always probed: the keyless health URL `https://api.<d>/healthz` (Caddy, Envoy and Auth answer) and the identity
// provider's discovery document. STAGING_PROBES names the others once they exist, so a service not built yet
// cannot turn the watchdog red: console, tiles, www, rest, realtime, ops-health. Every probed host's certificate
// must have at least 14 days left. `ops-health` is read with the header `x-ops-token`; its `idle_margin` check
// counts only on the first run of the day and on a manual run (01 §5.4.6).
// It prints a name and a status or an error class, never a URL (the Realtime one carries the key), a header or an
// error message. Imports node: modules only: the job installs nothing.
// Usage (the probe step's env): STAGING_PUBLIC_DOMAIN STAGING_PROBES STAGING_PUBLISHABLE_KEY OPS_HEALTH_TOKEN
//   EVENT_NAME  node tools/ci/uptime-probe.ts
import { connect } from 'node:tls';

export const CERT_MIN_DAYS = 14;
const TIMEOUT_MS = 15_000;
const RETRY_PAUSE_MS = 10_000;
const DAY_MS = 86_400_000;
const FIRST_RUN_HOURS_UTC = 2;

const OPTIONAL = ['console', 'tiles', 'www', 'rest', 'realtime', 'ops-health'] as const;
type Optional = (typeof OPTIONAL)[number];

/** A host name only: lowercase labels, no scheme, port, path or space; it is put into URLs. */
const DOMAIN = /^(?!-)[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;

export interface Config {
  domain: string;
  probes: Optional[];
  publishableKey: string;
  opsToken: string;
  /** A manual run (workflow_dispatch) reads idle_margin too. */
  manual?: boolean;
}

export interface Monitor {
  name: string;
  host: string;
  method: 'GET' | 'HEAD';
  url: string;
  headers?: Record<string, string>;
  websocket?: boolean;
}

export interface Deps {
  now: () => Date;
  fetch: (url: string, init: RequestInit) => Promise<Response>;
  /** The certificate's `valid_to` of a host. */
  cert: (host: string) => Promise<string>;
  /** Resolves when the WebSocket opens, rejects when it does not. */
  websocket: (url: string) => Promise<void>;
  sleep: (ms: number) => Promise<void>;
}

export interface Result {
  failed: boolean;
  lines: string[];
}

/** The settings, checked: a typo must fail the run, not switch a monitor off. */
export function parseConfig(env: Record<string, string | undefined>): Config {
  const domain = (env['STAGING_PUBLIC_DOMAIN'] ?? '').trim();
  if (!DOMAIN.test(domain) || domain.includes('..') || domain.endsWith('-'))
    throw new Error('STAGING_PUBLIC_DOMAIN is missing or is not a bare host name');
  const named = (env['STAGING_PROBES'] ?? '')
    .split(',')
    .map((name) => name.trim())
    .filter((name) => name !== '');
  const unknown = named.filter((name) => !(OPTIONAL as readonly string[]).includes(name));
  if (unknown.length > 0)
    throw new Error(
      `STAGING_PROBES names no such probe: ${unknown.join(', ')} (known: ${OPTIONAL.join(', ')})`,
    );
  const probes = OPTIONAL.filter((name) => named.includes(name));
  const publishableKey = (env['STAGING_PUBLISHABLE_KEY'] ?? '').trim();
  const opsToken = env['OPS_HEALTH_TOKEN'] ?? '';
  if ((probes.includes('rest') || probes.includes('realtime')) && publishableKey === '')
    throw new Error('the rest and realtime probes need STAGING_PUBLISHABLE_KEY');
  if (probes.includes('ops-health') && opsToken === '')
    throw new Error('the ops-health probe needs OPS_HEALTH_TOKEN');
  return { domain, probes, publishableKey, opsToken };
}

/** The monitors of 01 §14.4, in the order they print. */
export function monitors(config: Config): Monitor[] {
  const { domain, publishableKey, opsToken } = config;
  const api = `api.${domain}`;
  const get = (
    name: string,
    host: string,
    path: string,
    extra: Partial<Monitor> = {},
  ): Monitor => ({
    name,
    host,
    method: 'GET',
    url: `https://${host}${path}`,
    ...extra,
  });
  const optional: Record<Optional, Monitor> = {
    console: get('console', `console.${domain}`, '/'),
    tiles: get('tiles', `tiles.${domain}`, '/style.json', { method: 'HEAD' }),
    www: get('www', `www.${domain}`, '/'),
    rest: get('rest', api, '/rest/v1/', { headers: { apikey: publishableKey } }),
    realtime: {
      name: 'realtime',
      host: api,
      method: 'GET',
      url: `wss://${api}/realtime/v1/websocket?apikey=${publishableKey}&vsn=1.0.0`,
      websocket: true,
    },
    'ops-health': get('ops-health', api, '/functions/v1/ops-health', {
      headers: { 'x-ops-token': opsToken },
    }),
  };
  return [
    get('api healthz', api, '/healthz'),
    get('idp discovery', `idp.${domain}`, '/realms/usj-dev/.well-known/openid-configuration'),
    ...config.probes.map((name) => optional[name]),
  ];
}

/** Whole days from `now` to a certificate's end date; an unreadable date counts as expired. */
export function certDaysLeft(validTo: string, now: Date): number {
  const end = Date.parse(validTo);
  return Number.isNaN(end) ? -Infinity : Math.floor((end - now.getTime()) / DAY_MS);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

/** What is wrong in an `ops-health` answer. It names checks, never their content (no PII, 01 §14.5). */
export function evaluateOpsHealth(body: unknown, firstRunOfDay: boolean): string[] {
  if (!isRecord(body) || body['ok'] !== true) {
    const checks = isRecord(body) && isRecord(body['checks']) ? body['checks'] : {};
    const failed = Object.entries(checks)
      .filter(
        ([name, value]) =>
          name !== 'idle_margin' && (value === false || (isRecord(value) && value['ok'] === false)),
      )
      .map(([name]) => name);
    return [`ops-health ok is false${failed.length > 0 ? ` (${failed.join(', ')})` : ''}`];
  }
  const idle = isRecord(body['checks']) ? body['checks']['idle_margin'] : undefined;
  if (firstRunOfDay && isRecord(idle) && idle['ok'] === false)
    return ['ops-health idle_margin: the host memory margin is gone'];
  return [];
}

const errorName = (error: unknown): string => (error instanceof Error ? error.name : 'error');

/** One monitor once: null when it is fine, else a short reason. */
async function check(monitor: Monitor, config: Config, deps: Deps): Promise<string | null> {
  if (monitor.websocket) {
    await deps.websocket(monitor.url);
    return null;
  }
  const response = await deps.fetch(monitor.url, {
    method: monitor.method,
    headers: monitor.headers ?? {},
    redirect: 'manual',
    credentials: 'omit',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.status !== 200) {
    await response.body?.cancel();
    return `status ${String(response.status)}`;
  }
  if (monitor.name !== 'ops-health') {
    await response.body?.cancel();
    return null;
  }
  let body: unknown;
  try {
    body = JSON.parse(await response.text());
  } catch {
    return 'not JSON';
  }
  const firstRun = config.manual === true || deps.now().getUTCHours() < FIRST_RUN_HOURS_UTC;
  return evaluateOpsHealth(body, firstRun).join('; ') || null;
}

async function certificate(host: string, deps: Deps): Promise<string | null> {
  const days = certDaysLeft(await deps.cert(host), deps.now());
  return days < CERT_MIN_DAYS ? `${String(days)} days left, under ${String(CERT_MIN_DAYS)}` : null;
}

/** A failure is tried once more after a pause, so one dropped packet is no alert. */
async function twice(run: () => Promise<string | null>, deps: Deps): Promise<string | null> {
  const once = async (): Promise<string | null> => {
    try {
      return await run();
    } catch (error) {
      return errorName(error);
    }
  };
  const first = await once();
  if (first === null) return null;
  await deps.sleep(RETRY_PAUSE_MS);
  return once();
}

/** Every monitor, then every probed host's certificate. */
export async function probe(config: Config, deps: Deps): Promise<Result> {
  const list = monitors(config);
  const checks: [label: string, run: () => Promise<string | null>][] = [
    ...list.map((monitor): [string, () => Promise<string | null>] => [
      monitor.name,
      () => check(monitor, config, deps),
    ]),
    ...[...new Set(list.map((monitor) => monitor.host))].map(
      (host): [string, () => Promise<string | null>] => [
        `cert ${host.split('.')[0] ?? host}`,
        () => certificate(host, deps),
      ],
    ),
  ];
  const lines: string[] = [];
  let failed = false;
  for (const [label, run] of checks) {
    const reason = await twice(run, deps);
    if (reason === null) lines.push(`PASS ${label}`);
    else {
      failed = true;
      lines.push(`FAIL ${label}: ${reason}`);
    }
  }
  return { failed, lines };
}

/* v8 ignore next -- @preserve */
async function main(): Promise<void> {
  const env = process.env;
  const config = { ...parseConfig(env), manual: env['EVENT_NAME'] === 'workflow_dispatch' };
  const deps: Deps = {
    now: () => new Date(),
    fetch: (url, init) => fetch(url, init),
    cert: (host) =>
      new Promise((resolve, reject) => {
        const socket = connect({ host, port: 443, servername: host, timeout: TIMEOUT_MS }, () => {
          const validTo = socket.getPeerCertificate().valid_to;
          socket.end();
          resolve(validTo);
        });
        socket.on('error', reject);
        socket.on('timeout', () => {
          socket.destroy();
          reject(new Error('timeout'));
        });
      }),
    websocket: (url) =>
      new Promise((resolve, reject) => {
        const socket = new WebSocket(url);
        const timer = setTimeout(() => {
          socket.close();
          reject(new Error('timeout'));
        }, TIMEOUT_MS);
        socket.onopen = () => {
          clearTimeout(timer);
          socket.close();
          resolve();
        };
        socket.onerror = () => {
          clearTimeout(timer);
          reject(new Error('error'));
        };
      }),
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  };
  const result = await probe(config, deps);
  for (const line of result.lines) console.log(line);
  if (result.failed) {
    console.log('::error title=uptime-probe::a monitor failed; the lines above name it');
    process.exitCode = 1;
  }
}

/* v8 ignore next -- @preserve */
if (import.meta.main)
  await main().catch((error: unknown) => {
    console.log(
      `::error title=uptime-probe::${errorName(error)}: ${error instanceof Error ? error.message.replace(/\s+/g, ' ') : ''}`,
    );
    process.exitCode = 1;
  });
