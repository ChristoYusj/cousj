// The traffic-provider adapter (design 04 §3.6; B15 part 3b): only `none` is built, so every request falls back
// to the free model of 04 §3.4, silently; a provider that is not built yet is read as `none`.
import assert from 'node:assert/strict';
import { noneProvider, trafficProvider } from './traffic-provider.ts';
import type { TrafficRequest } from './traffic-provider.ts';

const request: TrafficRequest = {
  purpose: 'publish',
  tripId: '00000000-0000-4000-8000-000000000b15',
  coords: [
    [35.523, 33.874],
    [35.512, 33.889],
  ],
  departAt: '2026-10-06T07:20',
};

Deno.test('none gives no traffic result: the free model is used (04 §3.6.1)', async () => {
  assert.equal(noneProvider.id, 'none');
  assert.equal(await noneProvider.durations(request, new AbortController().signal), null);
  const aborted = new AbortController();
  aborted.abort();
  assert.equal(await noneProvider.durations(request, aborted.signal), null);
});

Deno.test('traffic.provider none, unset, or a provider not built yet all read as none', () => {
  for (const setting of [
    'none',
    undefined,
    null,
    'mapbox',
    'tomtom',
    'google',
    42,
    { id: 'mapbox' },
  ])
    assert.equal(trafficProvider(setting), noneProvider, JSON.stringify(setting));
});

Deno.test('none calls nothing: no fetch at all', async () => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = () => {
    calls += 1;
    return Promise.reject(new Error('no call expected'));
  };
  try {
    await trafficProvider('mapbox').durations(request, new AbortController().signal);
  } finally {
    globalThis.fetch = original;
  }
  assert.equal(calls, 0);
});
