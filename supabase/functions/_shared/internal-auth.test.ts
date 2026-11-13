// The internal wake's header check (01 §4 row 16; B13a decision 3, B13b): only a fresh HMAC of the
// function's own name, under a secret of 32+ characters, is accepted.
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { signInternal, verifyInternal, WINDOW_FUTURE_S, WINDOW_PAST_S } from './internal-auth.ts';

const SECRET = 'b13b-test-secret-0123456789abcdef-not-real';
const NOW = 1_800_000_000_000;
const seconds = Math.floor(NOW / 1000);

/** The header exactly as private.call_function builds it in SQL: hex HMAC-SHA256(secret, name ':' seconds). */
function sqlHeader(name: string, at: number, secret = SECRET): string {
  return `v1:${String(at)}:${createHmac('sha256', secret)
    .update(`${name}:${String(at)}`)
    .digest('hex')}`;
}

Deno.test('accepts the header private.call_function signs, for its own name', async () => {
  assert.equal(
    await verifyInternal(sqlHeader('notify-dispatch', seconds), 'notify-dispatch', SECRET, NOW),
    'ok',
  );
  assert.equal(
    await signInternal('push-receipts', SECRET, seconds),
    sqlHeader('push-receipts', seconds),
  );
});

Deno.test('refuses another function’s header, another secret and a changed stamp', async () => {
  const header = sqlHeader('push-receipts', seconds);
  assert.equal(await verifyInternal(header, 'notify-dispatch', SECRET, NOW), 'bad_signature');
  assert.equal(
    await verifyInternal(
      sqlHeader('notify-dispatch', seconds, `${SECRET}x`),
      'notify-dispatch',
      SECRET,
      NOW,
    ),
    'bad_signature',
  );
  const moved = header.replace(`v1:${String(seconds)}:`, `v1:${String(seconds - 1)}:`);
  assert.equal(await verifyInternal(moved, 'push-receipts', SECRET, NOW), 'bad_signature');
});

Deno.test(
  `accepts a stamp up to ${String(WINDOW_PAST_S)} s old and ${String(WINDOW_FUTURE_S)} s ahead, no more`,
  async () => {
    const at = (offset: number): Promise<string> =>
      verifyInternal(
        sqlHeader('notify-dispatch', seconds + offset),
        'notify-dispatch',
        SECRET,
        NOW,
      );
    assert.equal(await at(-WINDOW_PAST_S), 'ok');
    assert.equal(await at(-WINDOW_PAST_S - 1), 'stale');
    assert.equal(await at(WINDOW_FUTURE_S), 'ok');
    assert.equal(await at(WINDOW_FUTURE_S + 1), 'stale');
  },
);

Deno.test('refuses a missing or malformed header, and the secret itself as a header', async () => {
  for (const header of [null, '']) {
    assert.equal(await verifyInternal(header, 'notify-dispatch', SECRET, NOW), 'missing');
  }
  for (const header of [
    SECRET,
    `v2:${String(seconds)}:${'a'.repeat(64)}`,
    `v1:${String(seconds)}:${'A'.repeat(64)}`,
    `v1:${String(seconds)}:${'a'.repeat(63)}`,
    `v1:-1:${'a'.repeat(64)}`,
    `${sqlHeader('notify-dispatch', seconds)} `,
  ]) {
    assert.equal(await verifyInternal(header, 'notify-dispatch', SECRET, NOW), 'malformed');
  }
});

Deno.test('refuses everything without a secret of at least 32 characters', async () => {
  const short = 'x'.repeat(31);
  assert.equal(
    await verifyInternal(
      sqlHeader('notify-dispatch', seconds, short),
      'notify-dispatch',
      short,
      NOW,
    ),
    'no_secret',
  );
  assert.equal(
    await verifyInternal(sqlHeader('notify-dispatch', seconds), 'notify-dispatch', undefined, NOW),
    'no_secret',
  );
});
