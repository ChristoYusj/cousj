// handler.ts (B15 part 3d; 03 §4.3): the HTTP shell, with a fake PostgREST and a fake OSRM. Checks the order (the
// body, the member's own call, the context, the store), whose key each call carries, the error bodies, and that
// the one log line never holds a coordinate.
import assert from 'node:assert/strict';
import type { Osrm } from '../_shared/osrm.ts';
import { tripQuoteHandler, type TripQuoteConfig } from './handler.ts';
import type { PinRouter } from './pin.ts';

const CONFIG: TripQuoteConfig = {
  supabaseUrl: 'http://kong:8000',
  publicKey: 'sb_publishable_fixture',
  serverKey: 'sb_secret_fixture',
  osrmUrl: undefined,
};
const ME = '5b000000-0000-4000-8000-000000000001';
const CAMPUS = 'c0000000-0000-4000-8000-000000000001';
const NOW = Date.parse('2026-10-05T10:00:00Z');
const TOKEN = 'Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4In0.sig';

interface Call {
  path: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
}

function fakeApi(
  over: { begin?: Response; ctx?: Response; store?: Response; pinCtx?: Response } = {},
) {
  const calls: Call[] = [];
  const respond = (input: string | URL | Request, init?: RequestInit): Response => {
    const url = new URL(String(input));
    calls.push({
      path: url.pathname,
      headers: Object.fromEntries(new Headers(init?.headers).entries()),
      body: JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>,
    });
    switch (url.pathname) {
      case '/rest/v1/rpc/begin_trip_quote':
        return over.begin ?? Response.json({ requested_by: ME });
      case '/rest/v1/rpc/quote_context':
        return (
          over.ctx ??
          Response.json({
            campus: { point: [35.5635, 33.8654], label: 'CST Mar Roukoz' },
            home_label: 'Fixture Near',
            settings: {
              tod_factors: { windows: [], otherwise: 1.05 },
              slice_s: 900,
              dwell_s: 60,
              max_snap_m: 500,
              min_distance_m: 1000,
              simplify_tolerance_m: 10,
              dataset_version: 'unset',
            },
            holidays: [],
          })
        );
      case '/rest/v1/rpc/pin_context':
        return (
          over.pinCtx ??
          Response.json({
            campus: { point: [35.5635, 33.8654], label: 'CST Mar Roukoz' },
            place_label: 'Fixture Near',
            settings: { max_snap_m: 500 },
            places: [
              {
                place_id: 'p0000000-0000-4000-8000-00000000000a',
                name: 'Fixture corner',
                point: [35.6, 33.925],
                distance_m: 450,
              },
            ],
          })
        );
      case '/rest/v1/rpc/store_route_quote':
        return (
          over.store ??
          Response.json({
            quote_id: 'q0000000-0000-4000-8000-000000000001',
            expires_at: '2026-10-05T10:10:00+00:00',
          })
        );
      default:
        return new Response('no', { status: 404 });
    }
  };
  const fetcher = ((input: string | URL | Request, init?: RequestInit) =>
    Promise.resolve(respond(input, init))) as typeof fetch;
  return { calls, fetcher };
}

const osrm: Osrm = {
  nearest: () => Promise.resolve(10),
  route: (points) =>
    Promise.resolve({
      distanceM: 9_000,
      durationS: 700,
      legs: [{ distanceM: 9_000, durationS: 700 }],
      line: points,
    }),
};

const body = (over: Record<string, unknown> = {}) =>
  JSON.stringify({
    mode: 'publish',
    campus_id: CAMPUS,
    direction: 'to_campus',
    point: { lat: 33.923534, lng: 35.595124 },
    departure_at: '2026-10-06T07:20:00+03:00',
    ...over,
  });

function run(
  request: Request,
  api = fakeApi(),
  config: TripQuoteConfig = CONFIG,
): Promise<{ response: Response; logs: string[]; calls: Call[] }> {
  const logs: string[] = [];
  const handler = tripQuoteHandler({
    config,
    fetch: api.fetcher,
    osrm,
    now: () => NOW,
    log: (l) => logs.push(l),
  });
  return handler(request).then((response) => ({ response, logs, calls: api.calls }));
}

const post = (text: string, auth: string | null = TOKEN) =>
  new Request('http://fn/trip-quote', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(auth ? { authorization: auth } : {}) },
    body: text,
  });

Deno.test(
  'a publish quote: the member call with the member token, then svc with the server key, then the answer',
  async () => {
    const { response, logs, calls } = await run(post(body()));
    assert.equal(response.status, 200);
    const out = (await response.json()) as Record<string, unknown>;
    assert.deepEqual(Object.keys(out).sort(), [
      'arrival_at',
      'campus_eta_at',
      'distance_m',
      'duration_s',
      'estimated',
      'expires_at',
      'quote_id',
      'route',
    ]);
    assert.equal(out.quote_id, 'q0000000-0000-4000-8000-000000000001');
    assert.equal(out.duration_s, 700);
    assert.deepEqual(
      calls.map((c) => c.path),
      [
        '/rest/v1/rpc/begin_trip_quote',
        '/rest/v1/rpc/quote_context',
        '/rest/v1/rpc/store_route_quote',
      ],
    );
    const [begin, ctx, store] = calls as [Call, Call, Call];
    assert.equal(begin.headers.authorization, TOKEN);
    assert.equal(begin.headers.apikey, 'sb_publishable_fixture');
    assert.deepEqual(begin.body, {
      p_mode: 'publish',
      p_campus_id: CAMPUS,
      p_direction: 'to_campus',
      p_pin_lat: 33.92353,
      p_pin_lng: 35.59512,
    });
    for (const c of [ctx, store]) {
      assert.equal(c.headers.apikey, 'sb_secret_fixture');
      assert.equal(c.headers['content-profile'], 'svc');
      assert.equal(
        c.headers.authorization,
        undefined,
        'the member token never goes with the server key',
      );
    }
    assert.equal(ctx.body.p_pin_lat, 33.92353);
    assert.equal(ctx.body.p_departure_at, '2026-10-06T04:20:00.000Z');
    const quote = store.body.p_quote as Record<string, unknown>;
    assert.equal(quote.requested_by, ME, 'requested_by is the id the member call answered');
    assert.deepEqual(
      (quote.stops as { point: number[] }[])[0]!.point,
      [35.59512, 33.92353],
      'the pin as publish_trip rounds it',
    );
    assert.deepEqual(logs, ['trip-quote: ok 200']);
  },
);

Deno.test(
  'the member call refuses: its status and its four fields pass through, nothing else is called',
  async () => {
    const refusal = Response.json(
      {
        code: 'PT403',
        message: 'account_inactive',
        details: '{"reason":"banned"}',
        hint: 'errors.account_inactive',
        extra: 'x',
      },
      { status: 403 },
    );
    const { response, calls, logs } = await run(post(body()), fakeApi({ begin: refusal }));
    assert.equal(response.status, 403);
    assert.deepEqual(await response.json(), {
      code: 'PT403',
      message: 'account_inactive',
      details: '{"reason":"banned"}',
      hint: 'errors.account_inactive',
    });
    assert.equal(calls.length, 1);
    assert.deepEqual(logs, ['trip-quote: refused 403']);
  },
);

Deno.test('the body is checked before any call', async () => {
  const cases: [string, string, string][] = [
    ['not json', 'body', 'json'],
    ['[]', 'body', 'object'],
    [body({ mode: 'insert' }), 'mode', 'one_of'],
    [body({ campus_id: 'CST' }), 'campus_id', 'uuid'],
    [body({ direction: 'campus' }), 'direction', 'one_of'],
    [body({ point: { lat: 'x', lng: 35.5 } }), 'pin', 'lat_lng'],
    [body({ point: { lat: 91, lng: 35.5 } }), 'pin', 'lat_lng'],
    [body({ point: { lat: 33.9, lng: 35.5, label: 'home' } }), 'pin', 'lat_lng'],
    [body({ departure_at: '2026-10-06 07:20' }), 'departure_at', 'timestamp'],
    [body({ departure_at: '2026-10-06T07:20:00' }), 'departure_at', 'timestamp'],
    [body({ departure_at: '2026-02-30T07:20:00Z' }), 'departure_at', 'timestamp'],
    [body({ departure_at: '2027-01-30T07:20:00Z' }), 'departure_at', 'range'],
    [body({ price_minor: 100 }), 'price_minor', 'unknown_key'],
    ['x'.repeat(5_000), 'body', 'max_length'],
  ];
  for (const [text, field, rule] of cases) {
    const { response, calls } = await run(post(text));
    assert.equal(response.status, 400, text.slice(0, 40));
    const out = (await response.json()) as Record<string, string>;
    assert.equal(out.message, 'invalid_input');
    assert.equal(out.hint, 'errors.invalid_input');
    assert.deepEqual(JSON.parse(out.details!), { field, rule }, text.slice(0, 40));
    assert.equal(calls.length, 0);
  }
});

// Review round 1 (B15 part 3d): with verify_jwt off, a body is read before the token is checked, so a large body
// is refused by its declared length without being read, and a body without one stops at the cap.
Deno.test('a large body is refused without being read whole', async () => {
  let pulled = 0;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      pulled += 1;
      if (pulled > 100) controller.close();
      else controller.enqueue(new Uint8Array(1_024).fill(32));
    },
  });
  const streamed = await run(
    new Request('http://fn/trip-quote', {
      method: 'POST',
      headers: { authorization: TOKEN, 'content-type': 'application/json' },
      body: stream,
    }),
  );
  assert.equal(streamed.response.status, 400);
  assert.deepEqual(
    JSON.parse(((await streamed.response.json()) as Record<string, string>).details!),
    {
      field: 'body',
      rule: 'max_length',
    },
  );
  assert.ok(pulled < 10, `read ${String(pulled)} chunks`);
  const declared = await run(
    new Request('http://fn/trip-quote', {
      method: 'POST',
      headers: {
        authorization: TOKEN,
        'content-type': 'application/json',
        'content-length': '100000',
      },
      body: '{}',
    }),
  );
  assert.equal(declared.response.status, 400);
  assert.equal(declared.calls.length, 0);
  const notUtf8 = await run(
    new Request('http://fn/trip-quote', {
      method: 'POST',
      headers: { authorization: TOKEN, 'content-type': 'application/json' },
      body: new Uint8Array([0x7b, 0xff, 0x7d]),
    }),
  );
  assert.equal(notUtf8.response.status, 400);
  assert.deepEqual(
    JSON.parse(((await notUtf8.response.json()) as Record<string, string>).details!),
    {
      field: 'body',
      rule: 'json',
    },
  );
});

Deno.test('POST only, a bearer token, and the configuration', async () => {
  const get = await run(new Request('http://fn/trip-quote', { headers: { authorization: TOKEN } }));
  assert.equal(get.response.status, 405);
  assert.equal(((await get.response.json()) as Record<string, string>).code, 'PT405');
  for (const auth of [null, 'Basic abc', 'Bearer ']) {
    const r = await run(post(body(), auth));
    assert.equal(r.response.status, 401);
    assert.equal(r.calls.length, 0);
  }
  const r = await run(post(body()), fakeApi(), { ...CONFIG, serverKey: undefined });
  assert.equal(r.response.status, 500);
  assert.equal(r.calls.length, 0);
});

Deno.test('a fault in svc is a bare 500 that says nothing of it', async () => {
  for (const over of [
    { ctx: new Response('boom', { status: 500 }) },
    { store: Response.json({ message: 'x' }, { status: 400 }) },
  ]) {
    const { response, logs } = await run(post(body()), fakeApi(over));
    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), { message: 'internal' });
    assert.deepEqual(logs, ['trip-quote: internal 500']);
  }
  const bad = await run(post(body()), fakeApi({ begin: Response.json({ requested_by: 'me' }) }));
  assert.equal(bad.response.status, 500);
});

Deno.test(
  'a refusal of the computation keeps 03 §1.3 shape; no log line holds a coordinate',
  async () => {
    const far: Osrm = { nearest: () => Promise.resolve(900), route: osrm.route };
    const logs: string[] = [];
    const handler = tripQuoteHandler({
      config: CONFIG,
      fetch: fakeApi().fetcher,
      osrm: far,
      now: () => NOW,
      log: (l) => logs.push(l),
    });
    const response = await handler(post(body()));
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), {
      code: 'PT400',
      message: 'pin_off_road',
      details: '{"field":"pin"}',
      hint: 'errors.pin_off_road',
    });
    assert.deepEqual(logs, ['trip-quote: pin_off_road 400']);
    assert.ok(!logs.join(' ').includes('33.9') && !logs.join(' ').includes('35.5'));
  },
);

// --- B15 pin mode (03 §4.3 `pin`, 04 §3.3.1, §3.3.6, 05 M17) --------------------------------------------------------

const pinRouter: PinRouter = {
  snap: (point) => Promise.resolve({ distanceM: 12.3, point: [point[0] + 0.0001, point[1]] }),
  drive: () => Promise.resolve({ distanceM: 9_000, durationS: 700 }),
};

const pinBody = (over: Record<string, unknown> = {}) =>
  JSON.stringify({
    mode: 'pin',
    campus_id: CAMPUS,
    direction: 'to_campus',
    purpose: 'pickup',
    point: { lat: 33.923534, lng: 35.595124 },
    ...over,
  });

function runPin(
  request: Request,
  api = fakeApi(),
): Promise<{ response: Response; logs: string[]; calls: Call[] }> {
  const logs: string[] = [];
  const handler = tripQuoteHandler({
    config: CONFIG,
    fetch: api.fetcher,
    osrm,
    pinRouter,
    now: () => NOW,
    log: (l) => logs.push(l),
  });
  return handler(request).then((response) => ({ response, logs, calls: api.calls }));
}

Deno.test(
  'a pin check: begin_trip_quote in mode pin with the member token, pin_context with the server key, nothing stored',
  async () => {
    const { response, logs, calls } = await runPin(post(pinBody()));
    assert.equal(response.status, 200);
    const out = (await response.json()) as Record<string, unknown>;
    assert.deepEqual(Object.keys(out).sort(), [
      'drive_to_campus_m',
      'drive_to_campus_s',
      'estimated',
      'place_label',
      'places',
      'snap_m',
      'snapped',
    ]);
    assert.deepEqual(out.snapped, { lat: 33.92353, lng: 35.59522 });
    assert.equal(out.snap_m, 12);
    assert.equal(out.drive_to_campus_s, 700);
    assert.deepEqual(
      calls.map((c) => c.path),
      ['/rest/v1/rpc/begin_trip_quote', '/rest/v1/rpc/pin_context'],
    );
    // The member's own call: the member's token, the publishable key, the pin rounded to 5 decimals.
    assert.equal(calls[0]!.headers.authorization, TOKEN);
    assert.equal(calls[0]!.headers.apikey, CONFIG.publicKey);
    assert.deepEqual(calls[0]!.body, {
      p_mode: 'pin',
      p_campus_id: CAMPUS,
      p_direction: 'to_campus',
      p_pin_lat: 33.92353,
      p_pin_lng: 35.59512,
    });
    // The service read: the server key, the svc profile, the same rounded pin.
    assert.equal(calls[1]!.headers.apikey, CONFIG.serverKey);
    assert.equal(calls[1]!.headers['content-profile'], 'svc');
    assert.deepEqual(calls[1]!.body, {
      p_campus_id: CAMPUS,
      p_pin_lat: 33.92353,
      p_pin_lng: 35.59512,
    });
    assert.deepEqual(logs, ['trip-quote: pin_ok 200']);
  },
);

Deno.test(
  'a pin check: the body is checked before any call; a refusal passes through',
  async () => {
    for (const [over, field, rule] of [
      [{ purpose: 'dropoff' }, 'purpose', 'direction'],
      [{ departure_at: '2026-10-06T07:20:00+03:00' }, 'departure_at', 'unknown_key'],
      [{ point: { lat: 'x', lng: 1 } }, 'pin', 'lat_lng'],
    ] as const) {
      const { response, calls } = await runPin(post(pinBody(over)));
      assert.equal(response.status, 400);
      const out = (await response.json()) as Record<string, string>;
      assert.equal(out.message, 'invalid_input');
      assert.deepEqual(JSON.parse(out.details!), { field, rule });
      assert.equal(calls.length, 0);
    }
    const refusal = Response.json(
      {
        code: 'PT400',
        message: 'pin_out_of_area',
        details: '{"field":"pin","rule":"too_close"}',
        hint: 'errors.pin_out_of_area',
      },
      { status: 400 },
    );
    const { response, calls, logs } = await runPin(post(pinBody()), fakeApi({ begin: refusal }));
    assert.equal(response.status, 400);
    assert.equal(((await response.json()) as Record<string, string>).message, 'pin_out_of_area');
    assert.equal(calls.length, 1);
    assert.deepEqual(logs, ['trip-quote: refused 400']);
  },
);

Deno.test(
  'a pin check: pin_off_road keeps 03 §1.3 shape; a svc fault is a bare 500; no coordinate logged',
  async () => {
    const logs: string[] = [];
    const handler = tripQuoteHandler({
      config: CONFIG,
      fetch: fakeApi().fetcher,
      osrm,
      pinRouter: {
        ...pinRouter,
        snap: () => Promise.resolve({ distanceM: 900, point: [35.5, 33.9] }),
      },
      now: () => NOW,
      log: (l) => logs.push(l),
    });
    const response = await handler(post(pinBody()));
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), {
      code: 'PT400',
      message: 'pin_off_road',
      details: '{"field":"pin"}',
      hint: 'errors.pin_off_road',
    });
    assert.deepEqual(logs, ['trip-quote: pin_off_road 400']);

    const faulty = await runPin(
      post(pinBody()),
      fakeApi({ pinCtx: new Response('{"message":"33.92353"}', { status: 500 }) }),
    );
    assert.equal(faulty.response.status, 500);
    assert.deepEqual(await faulty.response.json(), { message: 'internal' });
    assert.deepEqual(faulty.logs, ['trip-quote: internal 500']);
    assert.ok(!faulty.logs.join(' ').includes('33.9') && !logs.join(' ').includes('35.5'));
  },
);

Deno.test('a pin check with OSRM unset answers the estimate', async () => {
  const logs: string[] = [];
  const handler = tripQuoteHandler({
    config: CONFIG,
    fetch: fakeApi().fetcher,
    now: () => NOW,
    log: (l) => logs.push(l),
  });
  const response = await handler(post(pinBody()));
  assert.equal(response.status, 200);
  const out = (await response.json()) as Record<string, unknown>;
  assert.equal(out.estimated, true);
  assert.equal(out.snapped, null);
  assert.deepEqual(logs, ['trip-quote: pin_ok_estimated 200']);
});
