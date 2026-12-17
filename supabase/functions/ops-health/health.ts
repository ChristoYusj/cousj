// ops-health's work (design 01 §14.4, §14.5; B16a part 4): the watchdog probe's view of the stack. It asks
// svc.ops_health for counts and times (no member data), decides what is stale here, and answers
// {ok, env, version, checks}: 200 when every check holds, 503 when one does not, so a probe that reads only
// the status also sees it. The caller sends x-ops-token, compared in constant time; with no token set, or
// one under 32 characters, nothing is answered. No answer or log line holds a token or an error text.
//
// Not checked yet (null, never false): backup_age_h and disk_used_pct come with the backup job (B17),
// osrm with the routing profile's functions (B15's trip-quote). 01 §14.5's idle_margin is Oracle-only and
// the staging host is not on Oracle (ADR 0017).

/** 01 §14.5: an outbox row due longer than this turns ok false. */
export const OUTBOX_LAG_MAX_S = 300;
/** 01 §14.5 cron_stale: a job with no success for three of its periods. */
export const STALE_PERIODS = 3;
export const MIN_TOKEN_LENGTH = 32;

const DAY_S = 86_400;

export interface JobSnapshot {
  job: string;
  schedule: string;
  active: boolean;
  last_success_at: string | null;
  failed_24h: number;
}

/** What svc.ops_health returns. */
export interface Snapshot {
  outbox_lag_s: number;
  outbox_failed_24h: number;
  jobs: JobSnapshot[];
}

export interface Checks {
  db: boolean;
  outbox_lag_s: number | null;
  outbox_failed_24h: number | null;
  cron_failed_24h: number | null;
  cron_stale: string[];
  backup_age_h: number | null;
  disk_used_pct: number | null;
  osrm: boolean | null;
}

export interface Health {
  ok: boolean;
  env: string;
  version: string;
  checks: Checks;
}

/**
 * The period of a five-field cron schedule, for the shapes our jobs use: every n minutes (`*`, `*\/n`,
 * `a-b/n`), hourly (`m *`), daily (`m h *`), weekly (`m h * * d`). Anything else counts as daily, so an
 * unusual schedule can only be called stale later, never sooner.
 */
export function cronPeriodSeconds(schedule: string): number {
  const fields = schedule.trim().split(/\s+/);
  if (fields.length !== 5) return DAY_S;
  const [minute, hour, dom, month, dow] = fields as [string, string, string, string, string];
  if (dom !== '*' || month !== '*') return DAY_S;
  const numeric = (field: string): boolean => /^\d{1,2}$/.test(field);
  if (hour === '*' && dow === '*') {
    if (minute === '*') return 60;
    const every = /^\*\/(\d{1,2})$/.exec(minute);
    if (every) return Number(every[1]) * 60;
    // a-b/n: the longest gap is n, or the wrap from the last run of one hour to the first of the next
    const range = /^(\d{1,2})-(\d{1,2})\/(\d{1,2})$/.exec(minute);
    if (range) {
      const [from, to, n] = [Number(range[1]), Number(range[2]), Number(range[3])];
      if (n < 1 || to < from) return DAY_S;
      const last = from + Math.floor((to - from) / n) * n;
      return Math.max(n, 60 - (last - from)) * 60;
    }
    if (numeric(minute)) return 3600;
    return DAY_S;
  }
  if (numeric(minute) && numeric(hour)) {
    return dow === '*' ? DAY_S : numeric(dow) ? 7 * DAY_S : DAY_S;
  }
  return DAY_S;
}

export function assess(
  snapshot: Snapshot | undefined,
  now: number,
  about: { env: string; version: string },
): Health {
  if (snapshot === undefined) {
    return {
      ok: false,
      ...about,
      checks: {
        db: false,
        outbox_lag_s: null,
        outbox_failed_24h: null,
        cron_failed_24h: null,
        cron_stale: [],
        backup_age_h: null,
        disk_used_pct: null,
        osrm: null,
      },
    };
  }
  const active = snapshot.jobs.filter((job) => job.active);
  const stale = active
    .filter((job) => {
      if (job.last_success_at === null) return true;
      const age = (now - Date.parse(job.last_success_at)) / 1000;
      return !(age <= STALE_PERIODS * cronPeriodSeconds(job.schedule));
    })
    .map((job) => job.job)
    .sort();
  const cronFailed = active.reduce((sum, job) => sum + job.failed_24h, 0);
  const checks: Checks = {
    db: true,
    outbox_lag_s: snapshot.outbox_lag_s,
    outbox_failed_24h: snapshot.outbox_failed_24h,
    cron_failed_24h: cronFailed,
    cron_stale: stale,
    backup_age_h: null,
    disk_used_pct: null,
    osrm: null,
  };
  const ok = snapshot.outbox_lag_s <= OUTBOX_LAG_MAX_S && cronFailed === 0 && stale.length === 0;
  return { ok, ...about, checks };
}

export interface OpsConfig {
  token: string | undefined;
  env: string;
  version: string;
}

export interface OpsOptions {
  config: OpsConfig;
  snapshot: (now: number) => Promise<Snapshot>;
  now?: () => number;
  log?: (line: string) => void;
}

const encoder = new TextEncoder();

/** Constant-time: both sides are hashed first, so neither the length nor a prefix shows in the timing. */
async function sameToken(given: string, expected: string): Promise<boolean> {
  const [a, b] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(given)),
    crypto.subtle.digest('SHA-256', encoder.encode(expected)),
  ]);
  const left = new Uint8Array(a);
  const right = new Uint8Array(b);
  let diff = 0;
  for (let index = 0; index < left.length; index += 1) {
    diff |= left[index]! ^ right[index]!;
  }
  return diff === 0;
}

const reply = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json',
      'cache-control': 'no-store',
    },
  });

export function opsHealthHandler(options: OpsOptions): (request: Request) => Promise<Response> {
  const now = options.now ?? Date.now;
  const log = options.log ?? ((line: string) => console.log(line));
  return async (request) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      await request.body?.cancel();
      return new Response(null, {
        status: 405,
        headers: { allow: 'GET, HEAD' },
      });
    }
    const expected = options.config.token;
    if (expected === undefined || expected.length < MIN_TOKEN_LENGTH) {
      return reply(503, { error: 'not_configured' });
    }
    if (!(await sameToken(request.headers.get('x-ops-token') ?? '', expected))) {
      return reply(401, { error: 'forbidden' });
    }
    const at = now();
    let snapshot: Snapshot | undefined;
    try {
      snapshot = await options.snapshot(at);
    } catch {
      log('ops-health: the database did not answer');
    }
    const health = assess(snapshot, at, {
      env: options.config.env,
      version: options.config.version,
    });
    return reply(health.ok ? 200 : 503, health);
  };
}
