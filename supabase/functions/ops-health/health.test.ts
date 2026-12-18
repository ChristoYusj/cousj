// ops-health (design 01 §14.4, §14.5; B16a part 4): the watchdog's view of the stack, behind the
// x-ops-token header. Status only: never a member's data, a token or an error text. Fictitious values only.
import assert from 'node:assert/strict';
import {
  assess,
  cronPeriodSeconds,
  opsHealthHandler,
  OUTBOX_LAG_MAX_S,
  type Snapshot,
} from './health.ts';

const NOW = Date.parse('2026-12-15T18:00:00Z');
const TOKEN = 'ops-health-test-token-0123456789abcdef';
const iso = (secondsAgo: number): string => new Date(NOW - secondsAgo * 1000).toISOString();

const healthy = (): Snapshot => ({
  outbox_lag_s: 4,
  outbox_failed_24h: 0,
  jobs: [
    {
      job: 'outbox-sweep',
      schedule: '* * * * *',
      active: true,
      last_success_at: iso(30),
      failed_24h: 0,
    },
    {
      job: 'push-receipts',
      schedule: '11-59/15 * * * *',
      active: true,
      last_success_at: iso(600),
      failed_24h: 0,
    },
  ],
});

Deno.test('a cron schedule gives its period; an unknown shape counts as daily', () => {
  assert.equal(cronPeriodSeconds('* * * * *'), 60);
  assert.equal(cronPeriodSeconds('*/5 * * * *'), 300);
  assert.equal(cronPeriodSeconds('11-59/15 * * * *'), 900);
  assert.equal(cronPeriodSeconds('2-59/5 * * * *'), 5 * 60); // 57 -> 02 of the next hour is 5 min too
  assert.equal(cronPeriodSeconds('0-10/5 * * * *'), 50 * 60); // a range that stops short: 10 -> 00 is 50 min
  assert.equal(cronPeriodSeconds('7 * * * *'), 3600);
  assert.equal(cronPeriodSeconds('30 2 * * *'), 86_400);
  assert.equal(cronPeriodSeconds('0 3 * * 1'), 86_400 * 7);
  assert.equal(cronPeriodSeconds('30 seconds'), 86_400);
  assert.equal(cronPeriodSeconds('nonsense'), 86_400);
});

Deno.test('a healthy snapshot is ok, with the checks 01 §14.5 names', () => {
  const body = assess(healthy(), NOW, {
    env: 'staging',
    version: 'a'.repeat(40),
  });
  assert.equal(body.ok, true);
  assert.equal(body.env, 'staging');
  assert.equal(body.version, 'a'.repeat(40));
  assert.deepEqual(body.checks, {
    db: true,
    outbox_lag_s: 4,
    outbox_failed_24h: 0,
    cron_failed_24h: 0,
    cron_stale: [],
    // B17 (the backup job) and the routing profile's functions bring these; until then they are not checked.
    backup_age_h: null,
    disk_used_pct: null,
    osrm: null,
  });
});

Deno.test('each threshold of 01 §14.5 turns ok false', () => {
  const lag = healthy();
  lag.outbox_lag_s = OUTBOX_LAG_MAX_S + 1;
  assert.equal(assess(lag, NOW, { env: 'staging', version: '' }).ok, false);

  const failed = healthy();
  failed.jobs[1] = { ...failed.jobs[1]!, failed_24h: 1 };
  const failedBody = assess(failed, NOW, { env: 'staging', version: '' });
  assert.equal(failedBody.ok, false);
  assert.equal(failedBody.checks.cron_failed_24h, 1);

  // Stale: no success for three of its periods (3 × 15 minutes for push-receipts).
  const stale = healthy();
  stale.jobs[1] = { ...stale.jobs[1]!, last_success_at: iso(3 * 900 + 1) };
  const staleBody = assess(stale, NOW, { env: 'staging', version: '' });
  assert.equal(staleBody.ok, false);
  assert.deepEqual(staleBody.checks.cron_stale, ['push-receipts']);

  const never = healthy();
  never.jobs[0] = { ...never.jobs[0]!, last_success_at: null };
  assert.deepEqual(assess(never, NOW, { env: 'staging', version: '' }).checks.cron_stale, [
    'outbox-sweep',
  ]);
});

Deno.test('lag at the limit, a paused job and dead push rows leave ok true', () => {
  const snapshot = healthy();
  snapshot.outbox_lag_s = OUTBOX_LAG_MAX_S;
  snapshot.outbox_failed_24h = 3; // reported, not a threshold (01 §14.5)
  snapshot.jobs.push({
    job: 'paused',
    schedule: '* * * * *',
    active: false,
    last_success_at: null,
    failed_24h: 0,
  });
  assert.equal(assess(snapshot, NOW, { env: 'staging', version: '' }).ok, true);
});

function handler(
  overrides: {
    token?: string | undefined;
    snapshot?: () => Promise<Snapshot>;
  } = {},
) {
  const logs: string[] = [];
  const serve = opsHealthHandler({
    config: {
      token: 'token' in overrides ? overrides.token : TOKEN,
      env: 'staging',
      version: 'b'.repeat(40),
    },
    snapshot: overrides.snapshot ?? (() => Promise.resolve(healthy())),
    now: () => NOW,
    log: (line) => logs.push(line),
  });
  return { serve, logs };
}

const get = (headers: Record<string, string> = { 'x-ops-token': TOKEN }, method = 'GET'): Request =>
  new Request('http://functions/ops-health', { method, headers });

Deno.test('the right token gets the status, never cached', async () => {
  const response = await handler().serve(get());
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('content-type'), 'application/json');
  const body = (await response.json()) as { ok: boolean; version: string };
  assert.equal(body.ok, true);
  assert.equal(body.version, 'b'.repeat(40));
});

Deno.test('a missing or wrong token gets 401 and nothing else', async () => {
  const cases: Record<string, string>[] = [
    {},
    { 'x-ops-token': 'wrong' },
    { 'x-ops-token': `${TOKEN}x` },
  ];
  for (const headers of cases) {
    const response = await handler().serve(get(headers));
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), { error: 'forbidden' });
  }
});

Deno.test('with no token configured, or a short one, nothing is answered', async () => {
  for (const token of [undefined, '', 'short-token']) {
    const response = await handler({ token }).serve(get({ 'x-ops-token': token ?? '' }));
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { error: 'not_configured' });
  }
});

Deno.test('HEAD answers like GET; the header name is matched in any case', async () => {
  const head = await handler().serve(get({ 'X-OPS-TOKEN': TOKEN }, 'HEAD'));
  assert.equal(head.status, 200);
  assert.equal(head.headers.get('cache-control'), 'no-store');
  await head.body?.cancel();
});

Deno.test('only GET and HEAD', async () => {
  const response = await handler().serve(get({ 'x-ops-token': TOKEN }, 'POST'));
  assert.equal(response.status, 405);
  await response.body?.cancel();
});

Deno.test(
  'a failing check answers 503 with ok false, so a status-only probe also sees it',
  async () => {
    const lagging = healthy();
    lagging.outbox_lag_s = OUTBOX_LAG_MAX_S + 60;
    const response = await handler({ snapshot: () => Promise.resolve(lagging) }).serve(get());
    assert.equal(response.status, 503);
    assert.equal(((await response.json()) as { ok: boolean }).ok, false);
  },
);

Deno.test('a database that does not answer is db false, with no error text', async () => {
  const { serve, logs } = handler({
    snapshot: () => Promise.reject(new Error('connection refused to postgres://secret@db')),
  });
  const response = await serve(get());
  assert.equal(response.status, 503);
  const text = await response.text();
  assert.equal((JSON.parse(text) as { checks: { db: boolean } }).checks.db, false);
  assert.doesNotMatch(text, /secret|refused|postgres/);
  assert.doesNotMatch(logs.join('\n'), /secret|postgres:/);
});
