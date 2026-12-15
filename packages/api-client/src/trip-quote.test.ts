import { describe, expect, it } from 'vitest';
import {
  quoteInsert,
  quotePublish,
  type PublishQuoteInput,
  type TripQuoteClient,
} from '../index.ts';

const answer = {
  quote_id: '3f0c1c52-8a57-4d0e-9a52-0d5d3a1f7b11',
  expires_at: '2026-12-20T08:15:00+02:00',
  distance_m: 12345,
  duration_s: 1500,
  arrival_at: '2026-12-20T08:40:00+02:00',
  campus_eta_at: null,
  estimated: true,
  route: '_p~iF~ps|U',
};

const input: PublishQuoteInput = {
  campusId: '8f0c1c52-8a57-4d0e-9a52-0d5d3a1f7b22',
  direction: 'from_campus',
  point: { lat: 33.888, lng: 35.495 },
  departureAt: new Date('2026-12-20T05:00:00.000Z'),
};

type Reply = Awaited<ReturnType<TripQuoteClient['functions']['invoke']>>;

function fake(reply: () => Reply) {
  const calls: { name: string; body: Record<string, unknown>; signal: AbortSignal }[] = [];
  const client: TripQuoteClient = {
    functions: {
      invoke: (name, options) => {
        calls.push({ name, ...options });
        return Promise.resolve(reply());
      },
    },
  };
  return { client, calls };
}

const failure = (status: number, body: string) => () => ({
  data: null,
  error: new Error('non-2xx'),
  response: new Response(body, { status }),
});

const fault = () => ({ data: null, error: new Error('fetch failed') });

describe('quotePublish', () => {
  it('sends the exact body and parses the answer', async () => {
    const { client, calls } = fake(() => ({ data: answer, error: null }));
    const signal = new AbortController().signal;
    const result = await quotePublish(client, input, signal);
    expect(result).toStrictEqual({
      data: {
        quoteId: answer.quote_id,
        expiresAt: answer.expires_at,
        distanceM: 12345,
        durationS: 1500,
        arrivalAt: answer.arrival_at,
        campusEtaAt: null,
        estimated: true,
        route: answer.route,
      },
      error: null,
    });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.name).toBe('trip-quote');
    expect(calls[0]?.signal).toBe(signal);
    expect(calls[0]?.body).toStrictEqual({
      mode: 'publish',
      campus_id: input.campusId,
      direction: 'from_campus',
      point: { lat: 33.888, lng: 35.495 },
      departure_at: '2026-12-20T05:00:00.000Z',
    });
  });

  it('throws on an invalid departure date', async () => {
    const { client, calls } = fake(() => ({ data: answer, error: null }));
    await expect(
      quotePublish(client, { ...input, departureAt: new Date('x') }, new AbortController().signal),
    ).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  it('reads a 400 pin_off_road', async () => {
    const body = JSON.stringify({
      code: 'PT400',
      message: 'pin_off_road',
      details: '{"field":"pin"}',
      hint: 'errors.pin_off_road',
    });
    const { client } = fake(failure(400, body));
    expect(await quotePublish(client, input, new AbortController().signal)).toStrictEqual({
      data: null,
      error: { code: 'pin_off_road', params: { field: 'pin' }, hint: 'errors.pin_off_road' },
    });
  });

  it('reads a 403 account_inactive and a 429 rate_limited', async () => {
    for (const [status, code] of [
      [403, 'account_inactive'],
      [429, 'rate_limited'],
    ] as const) {
      const body = JSON.stringify({
        code: `PT${String(status)}`,
        message: code,
        details: null,
        hint: `errors.${code}`,
      });
      const { client } = fake(failure(status, body));
      const result = await quotePublish(client, input, new AbortController().signal);
      expect(result.error).toStrictEqual({ code, params: {}, hint: `errors.${code}` });
    }
  });

  it('turns a 500 internal into unknown', async () => {
    const { client } = fake(failure(500, '{"message":"internal"}'));
    expect((await quotePublish(client, input, new AbortController().signal)).error).toStrictEqual({
      code: 'unknown',
      params: {},
      hint: null,
    });
  });

  it('maps a fetch fault to network and an aborted signal to timeout', async () => {
    const { client } = fake(fault);
    const network = await quotePublish(client, input, new AbortController().signal);
    expect(network.error).toMatchObject({ code: 'network', status: 0 });
    const controller = new AbortController();
    controller.abort();
    const timeout = await quotePublish(client, input, controller.signal);
    expect(timeout.error).toMatchObject({ code: 'timeout', status: 0 });
  });

  it('maps an HTML block page, at 403 or 200, to edge_blocked', async () => {
    const page = '<html><body>Request blocked. Your support ID is: 12345</body></html>';
    const { client } = fake(failure(403, page));
    expect((await quotePublish(client, input, new AbortController().signal)).error).toMatchObject({
      code: 'edge_blocked',
      status: 403,
      params: { supportId: '12345' },
    });
    const ok = fake(() => ({ data: page, error: null }));
    expect(
      (await quotePublish(ok.client, input, new AbortController().signal)).error,
    ).toMatchObject({ code: 'edge_blocked', status: 200 });
  });

  it('maps a malformed 200 answer to unknown, without echoing the server', async () => {
    const { client } = fake(() => ({ data: { ...answer, quote_id: 'secret-text' }, error: null }));
    const result = await quotePublish(client, input, new AbortController().signal);
    expect(result).toStrictEqual({
      data: null,
      error: { code: 'unknown', params: {}, hint: null },
    });
    expect(JSON.stringify(result)).not.toContain('secret-text');
  });
});

// Mode insert (B15 part 5b; B33 M29): the driver's quote for one pending request on their trip.
const insertAnswer = {
  quote_id: '4f0c1c52-8a57-4d0e-9a52-0d5d3a1f7b66',
  expires_at: '2026-12-21T05:20:00.000Z',
  route_version: 3,
  detour_s: 150,
  detour_m: 900,
  new_stop_eta_at: '2026-12-21T05:31:00.000Z',
  campus_eta_at: '2026-12-21T05:50:00.000Z',
  breaks_promise: false,
  late_by_s: 0,
  shifts: [],
  estimated: true,
  route: '_p~iF~ps|U',
  stops: [
    {
      seq: 0,
      kind: 'origin',
      stop_id: '7b0c1c52-8a57-4d0e-9a52-0d5d3a1f7b44',
      eta_at: '2026-12-21T05:20:00.000Z',
    },
    { seq: 1, kind: 'pickup', stop_id: null, eta_at: '2026-12-21T05:31:00.000Z' },
    {
      seq: 2,
      kind: 'destination',
      stop_id: '8b0c1c52-8a57-4d0e-9a52-0d5d3a1f7b55',
      eta_at: '2026-12-21T05:50:00.000Z',
    },
  ],
};
const requestId = '5e0c1c52-8a57-4d0e-9a52-0d5d3a1f7b77';

describe('quoteInsert', () => {
  it('sends only the mode and the request id, and parses the answer', async () => {
    const { client, calls } = fake(() => ({ data: insertAnswer, error: null }));
    const signal = new AbortController().signal;
    const result = await quoteInsert(client, requestId, signal);
    expect(result.error).toBeNull();
    expect(result.data).toMatchObject({
      quoteId: insertAnswer.quote_id,
      routeVersion: 3,
      detourS: 150,
      campusEtaAt: insertAnswer.campus_eta_at,
      breaksPromise: false,
      lateByS: 0,
      estimated: true,
    });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.name).toBe('trip-quote');
    expect(calls[0]?.signal).toBe(signal);
    expect(calls[0]?.body).toStrictEqual({ mode: 'insert', request_id: requestId });
  });

  it.each([
    [404, 'not_found', '{"field":"request_id"}', { field: 'request_id' }],
    [409, 'invalid_state', '{"field":"request_id"}', { field: 'request_id' }],
    [409, 'route_changed', '{"field":"request_id"}', { field: 'request_id' }],
    [409, 'seat_unavailable', null, {}],
    [400, 'pin_off_road', '{"field":"pin"}', { field: 'pin' }],
    [429, 'rate_limited', null, {}],
  ] as const)('reads a %i %s refusal', async (status, code, details, params) => {
    const body = JSON.stringify({
      code: `PT${String(status)}`,
      message: code,
      details,
      hint: `errors.${code}`,
    });
    const { client } = fake(failure(status, body));
    expect(await quoteInsert(client, requestId, new AbortController().signal)).toStrictEqual({
      data: null,
      error: { code, params, hint: `errors.${code}` },
    });
  });

  it('maps a fetch fault to network, an abort to timeout and a block page to edge_blocked', async () => {
    const down = fake(fault);
    expect(
      (await quoteInsert(down.client, requestId, new AbortController().signal)).error,
    ).toMatchObject({ code: 'network', status: 0 });
    const controller = new AbortController();
    controller.abort();
    expect((await quoteInsert(down.client, requestId, controller.signal)).error).toMatchObject({
      code: 'timeout',
      status: 0,
    });
    const page = '<html><body>Request blocked. Your support ID is: 12345</body></html>';
    const blocked = fake(() => ({ data: page, error: null }));
    expect(
      (await quoteInsert(blocked.client, requestId, new AbortController().signal)).error,
    ).toMatchObject({ code: 'edge_blocked', status: 200 });
  });

  it('maps a malformed 200 answer to unknown, without echoing the server', async () => {
    const { client } = fake(() => ({
      data: { ...insertAnswer, route_version: 'secret-text' },
      error: null,
    }));
    const result = await quoteInsert(client, requestId, new AbortController().signal);
    expect(result).toStrictEqual({
      data: null,
      error: { code: 'unknown', params: {}, hint: null },
    });
    expect(JSON.stringify(result)).not.toContain('secret-text');
  });
});
