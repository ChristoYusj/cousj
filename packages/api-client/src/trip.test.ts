// B28's typed calls (03 §4.2, §4.1; 05 M20, M21, M26, M38; 09 §2.6: every answer is parsed with
// @cousj/schemas before the app sees it): publish_trip (one-off), get_trip (the driver's page) and
// record_consent (the live-location grant M38 sends). Each is one call under the caller's abort signal and
// settles as the first run's calls do: the parsed answer, the server's parsed error, or a fault on the way,
// never both. publishTrip sends the instants as ISO strings, the client's idempotency key, and nothing the
// server computes or a later step adds: no price, no fuel figure, no car, no repeat (CLAUDE.md, extra 3).
import { describe, expect, it } from 'vitest';
import {
  createClient,
  getTrip,
  listCampuses,
  publishTrip,
  publishWeeklyTrip,
  recordConsent,
  type ConsentClient,
  type Database,
  type PublishTripClient,
  type PublishTripInput,
  type PublishWeeklyTripInput,
  type RpcResult,
  type TripClient,
} from '../index.ts';

type Client = PublishTripClient & TripClient & ConsentClient;
type Answer = () => Promise<{ data: unknown; error: unknown; status: number }>;

const TRIP = '6f1c2d3e-4b5a-4c6d-8e7f-9a0b1c2d3e4f';
const CAMPUS = '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';
const DRIVER = '2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e';
const QUOTE = '3c4d5e6f-7a8b-4c9d-8e0f-2a3b4c5d6e7f';
const IDEMPOTENCY = '4d5e6f7a-8b9c-4d0e-9f1a-3b4c5d6e7f8a';

const input: PublishTripInput = {
  direction: 'to_campus',
  campusId: CAMPUS,
  pin: { lat: 33.95123, lng: 35.62456, label: 'Zouk Mosbeh' },
  departureAt: new Date('2026-12-16T05:30:00Z'),
  latestArrivalAt: new Date('2026-12-16T05:55:00Z'),
  seats: 3,
  routeQuoteId: QUOTE,
  clientRequestId: IDEMPOTENCY,
};

const published = {
  series_id: null,
  trip_ids: [TRIP],
  first_departure_at: '2026-12-16T05:30:00+00:00',
};

const driverTrip = {
  relation: 'driver',
  id: TRIP,
  status: 'scheduled',
  is_full: false,
  direction: 'to_campus',
  campus: { id: CAMPUS, code: 'CST', short_name: 'CST Mar Roukoz' },
  departure_at: '2026-12-16T05:30:00+00:00',
  latest_arrival_at: '2026-12-16T05:55:00+00:00',
  planned_arrival_at: '2026-12-16T05:52:00+00:00',
  seats_total: 3,
  seats_left: 3,
  edit_seq: 1,
  route_version: 0,
  route_status: 'ready',
  notes: null,
  route: null,
  driver: { id: DRIVER, first_name: 'Maya', last_name: 'Khoury', verified: false },
  stops: [],
  co_riders: [],
  pending_requests_count: 0,
};

/** One call, with what it sends, a good answer as the migration builds it, and how the server refuses it. */
interface Call {
  name: string;
  call: (client: Client, signal: AbortSignal) => Promise<RpcResult<unknown>>;
  args: Record<string, unknown>;
  answer: unknown;
  malformed: unknown[];
  refused: { code: string; status: number; params: Record<string, unknown> };
}

const calls: Call[] = [
  {
    name: 'publish_trip',
    call: (client, signal) => publishTrip(client, input, signal),
    args: {
      p_direction: 'to_campus',
      p_campus_id: CAMPUS,
      p_pin_lat: 33.95123,
      p_pin_lng: 35.62456,
      p_pin_label: 'Zouk Mosbeh',
      p_departure_at: '2026-12-16T05:30:00.000Z',
      p_latest_arrival_at: '2026-12-16T05:55:00.000Z',
      p_seats: 3,
      p_route_quote_id: QUOTE,
      p_client_request_id: IDEMPOTENCY,
    },
    answer: published,
    malformed: [null, { ...published, trip_ids: [] }, { ...published, first_departure_at: 'soon' }],
    refused: { code: 'live_consent_required', status: 409, params: { purpose: 'live_location' } },
  },
  {
    name: 'get_trip',
    call: (client, signal) => getTrip(client, TRIP, signal),
    args: { p_trip_id: TRIP },
    answer: driverTrip,
    malformed: [null, { ...driverTrip, relation: 'requester' }, { ...driverTrip, seats_total: 0 }],
    refused: { code: 'not_found', status: 404, params: { field: 'trip_id' } },
  },
  {
    name: 'record_consent',
    call: (client, signal) => recordConsent(client, 'live_location', 'live_location@v2', signal),
    args: { p_purpose: 'live_location', p_text_version: 'live_location@v2', p_action: 'grant' },
    answer: { purpose: 'live_location', action: 'grant', recorded: true },
    malformed: [
      null,
      { purpose: 'notifications', action: 'grant', recorded: true },
      { purpose: 'live_location', action: 'withdraw', recorded: true },
    ],
    refused: {
      code: 'invalid_input',
      status: 400,
      params: { field: 'text_version', rule: 'stale_version' },
    },
  },
];

function rpcClient(answer: Answer) {
  const sent: { name: string; args: unknown; signal: AbortSignal }[] = [];
  const call = (name: string, args?: unknown) => ({
    abortSignal: (signal: AbortSignal) => {
      sent.push({ name, args, signal });
      return answer();
    },
  });
  const client: Client = { rpc: call };
  return { client, sent };
}

const ok =
  (data: unknown): Answer =>
  () =>
    Promise.resolve({ data, error: null, status: 200 });
const raised = (code: string, status: number, params: object, data: unknown = null): Answer => {
  const error = { code: `PT${String(status)}`, message: code, details: JSON.stringify(params) };
  return () => Promise.resolve({ data, error: { ...error, hint: `errors.${code}` }, status });
};
const unknownError = { code: 'unknown', params: {}, hint: null };

type Fetch = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

function realClient(fetch: Fetch) {
  return createClient<Database>('http://127.0.0.1:54321', 'publishable-key-placeholder', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch },
  });
}

describe.each(calls)('$name', (c) => {
  it("sends its arguments once, under the caller's signal, and parses the answer", async () => {
    const controller = new AbortController();
    const { client, sent } = rpcClient(ok(c.answer));
    const result = await c.call(client, controller.signal);
    expect(result.error).toBeNull();
    expect(result.data).not.toBeNull();
    expect(sent.map(({ name, args }) => ({ name, args }))).toEqual([
      { name: c.name, args: c.args },
    ]);
    expect(sent[0]?.signal).toBe(controller.signal);
  });

  it("returns the server's refusal with its values", async () => {
    const { code, status, params } = c.refused;
    const result = await c.call(
      rpcClient(raised(code, status, params)).client,
      new AbortController().signal,
    );
    expect(result).toEqual({ data: null, error: { code, params, hint: `errors.${code}` } });
  });

  it('returns the unknown error on a malformed answer, and an error wins beside a good answer', async () => {
    const signal = new AbortController().signal;
    for (const data of c.malformed) {
      expect(await c.call(rpcClient(ok(data)).client, signal)).toEqual({
        data: null,
        error: unknownError,
      });
    }
    const { code, status, params } = c.refused;
    const both = await c.call(rpcClient(raised(code, status, params, c.answer)).client, signal);
    expect(both.data).toBeNull();
    expect(both.error?.code).toBe(code);
  });

  it('goes through the real client as one POST of its arguments', async () => {
    const posted: { path: string; method: string | undefined; body: unknown }[] = [];
    const server: Fetch = (request, init) => {
      const url = request instanceof Request ? request.url : request.toString();
      const raw = init?.body;
      posted.push({
        path: new URL(url).pathname,
        method: init?.method,
        body: typeof raw === 'string' ? (JSON.parse(raw) as unknown) : null,
      });
      return Promise.resolve(
        new Response(JSON.stringify(c.answer), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    };
    const result = await c.call(realClient(server), new AbortController().signal);
    expect(result.error).toBeNull();
    expect(posted).toEqual([{ path: `/rest/v1/rpc/${c.name}`, method: 'POST', body: c.args }]);
  });

  it('is network on a failed fetch and timeout when the caller aborts, through the real client', async () => {
    const offline: Fetch = () => Promise.reject(new TypeError('Network request failed'));
    expect(await c.call(realClient(offline), new AbortController().signal)).toEqual({
      data: null,
      error: { code: 'network', params: {}, hint: null, status: 0 },
    });
    const controller = new AbortController();
    controller.abort();
    const aborted: Fetch = () =>
      Promise.reject(new DOMException('This operation was aborted', 'AbortError'));
    expect(await c.call(realClient(aborted), controller.signal)).toEqual({
      data: null,
      error: { code: 'timeout', params: {}, hint: null, status: 0 },
    });
  });
});

describe('publishTrip', () => {
  it('sends no promise for a trip from the campus', async () => {
    const { client, sent } = rpcClient(ok(published));
    const from: PublishTripInput = { ...input, direction: 'from_campus', latestArrivalAt: null };
    await publishTrip(client, from, new AbortController().signal);
    expect(sent[0]?.args).toMatchObject({ p_direction: 'from_campus' });
    expect(sent[0]?.args).not.toHaveProperty('p_latest_arrival_at');
  });

  it('sends nothing the server computes or a later step adds', async () => {
    const { client, sent } = rpcClient(ok(published));
    await publishTrip(client, input, new AbortController().signal);
    const keys = Object.keys(sent[0]?.args ?? {});
    for (const key of [
      'p_price_mode',
      'p_price_cap_minor',
      'p_vehicle_id',
      'p_instant_booking',
      'p_repeat',
      'p_notes',
    ]) {
      expect(keys).not.toContain(key);
    }
  });

  it('refuses an answer that is not this one-off publish: one trip, no series, the departure sent', async () => {
    const two = { ...published, trip_ids: [TRIP, DRIVER] };
    expect(
      await publishTrip(rpcClient(ok(two)).client, input, new AbortController().signal),
    ).toEqual({ data: null, error: unknownError });
    const later = { ...published, first_departure_at: '2026-12-16T06:30:00+00:00' };
    expect(
      await publishTrip(rpcClient(ok(later)).client, input, new AbortController().signal),
    ).toEqual({ data: null, error: unknownError });
    // The same instant written with another offset is the same departure.
    const beirut = { ...published, first_departure_at: '2026-12-16T07:30:00+02:00' };
    expect(
      (await publishTrip(rpcClient(ok(beirut)).client, input, new AbortController().signal)).error,
    ).toBeNull();
    const series = { ...published, series_id: QUOTE };
    expect(
      await publishTrip(rpcClient(ok(series)).client, input, new AbortController().signal),
    ).toEqual({ data: null, error: unknownError });
  });
});

// B29: a weekly trip (05 M16's "Every week", S0-101) is publish_trip with p_repeat: one weekday, the two local
// times and the first day, and no one-off time (03 §4.2 steps 6 and 7).
const weekly: PublishWeeklyTripInput = {
  direction: 'to_campus',
  campusId: CAMPUS,
  pin: { lat: 33.95123, lng: 35.62456, label: 'Zouk Mosbeh' },
  repeat: { weekday: 3, startsOn: '2026-12-16', leaveAt: '07:30', arriveBy: '07:55' },
  seats: 3,
  routeQuoteId: QUOTE,
  clientRequestId: IDEMPOTENCY,
};
const SERIES = '5e6f7a8b-9c0d-4e1f-8a2b-4c5d6e7f8a9b';
const series = { ...published, series_id: SERIES };

describe('publishWeeklyTrip', () => {
  it('sends the repeat, one weekday and the local times, and no one-off time', async () => {
    const { client, sent } = rpcClient(ok(series));
    const result = await publishWeeklyTrip(client, weekly, new AbortController().signal);
    expect(result).toEqual({
      data: { seriesId: SERIES, tripIds: [TRIP], firstDepartureAt: published.first_departure_at },
      error: null,
    });
    expect(sent).toHaveLength(1);
    expect(sent[0]?.name).toBe('publish_trip');
    expect(sent[0]?.args).toEqual({
      p_direction: 'to_campus',
      p_campus_id: CAMPUS,
      p_pin_lat: 33.95123,
      p_pin_lng: 35.62456,
      p_pin_label: 'Zouk Mosbeh',
      p_repeat: {
        weekdays: [3],
        local_departure_time: '07:30',
        local_latest_arrival_time: '07:55',
        starts_on: '2026-12-16',
      },
      p_seats: 3,
      p_route_quote_id: QUOTE,
      p_client_request_id: IDEMPOTENCY,
    });
  });

  it('sends no promise for a weekly trip from the campus', async () => {
    const { client, sent } = rpcClient(ok(series));
    const from: PublishWeeklyTripInput = {
      ...weekly,
      direction: 'from_campus',
      repeat: { ...weekly.repeat, arriveBy: null },
    };
    await publishWeeklyTrip(client, from, new AbortController().signal);
    expect(sent[0]?.args).toMatchObject({ p_repeat: { local_departure_time: '07:30' } });
    expect((sent[0]?.args as { p_repeat: object }).p_repeat).not.toHaveProperty(
      'local_latest_arrival_time',
    );
  });

  it('takes a series that made no date yet (a holiday, a clash): no trip, no departure', async () => {
    const none = { series_id: SERIES, trip_ids: [], first_departure_at: null };
    expect(
      await publishWeeklyTrip(rpcClient(ok(none)).client, weekly, new AbortController().signal),
    ).toEqual({
      data: { seriesId: SERIES, tripIds: [], firstDepartureAt: null },
      error: null,
    });
  });

  it('refuses an answer that is not a weekly publish: no series', async () => {
    expect(
      await publishWeeklyTrip(
        rpcClient(ok(published)).client,
        weekly,
        new AbortController().signal,
      ),
    ).toEqual({ data: null, error: unknownError });
  });

  // Review round 1: how many dates a new series makes is the server's horizon setting, not the app's guess.
  it('takes as many dates as the horizon made', async () => {
    const three = { ...series, trip_ids: [TRIP, DRIVER, QUOTE] };
    const result = await publishWeeklyTrip(
      rpcClient(ok(three)).client,
      weekly,
      new AbortController().signal,
    );
    expect(result.data?.tripIds).toEqual([TRIP, DRIVER, QUOTE]);
  });

  it("returns the server's refusal with its values", async () => {
    const refusal = raised('invalid_input', 400, {
      field: 'repeat.starts_on',
      rule: 'not_before_today',
    });
    expect(
      await publishWeeklyTrip(rpcClient(refusal).client, weekly, new AbortController().signal),
    ).toEqual({
      data: null,
      error: {
        code: 'invalid_input',
        params: { field: 'repeat.starts_on', rule: 'not_before_today' },
        hint: 'errors.invalid_input',
      },
    });
  });
});

describe('getTrip', () => {
  it('reads the page of the trip asked for, whatever the case of its id', async () => {
    const result = await getTrip(
      rpcClient(ok(driverTrip)).client,
      TRIP.toUpperCase(),
      new AbortController().signal,
    );
    expect(result.data?.id).toBe(TRIP);
  });

  it('refuses the page of another trip than the one asked for', async () => {
    const other = { ...driverTrip, id: DRIVER };
    expect(await getTrip(rpcClient(ok(other)).client, TRIP, new AbortController().signal)).toEqual({
      data: null,
      error: unknownError,
    });
  });
});

describe('listCampuses', () => {
  const row = {
    id: CAMPUS,
    code: 'CST',
    name: 'Campus des sciences et technologies',
    short_name: 'CST Mar Roukoz',
    aliases: [],
    address: 'Mkalles, Mar Roukoz',
    sort: 1,
  };

  const serve =
    (body: unknown, urls: string[] = []): Fetch =>
    (request) => {
      urls.push(request instanceof Request ? request.url : request.toString());
      return Promise.resolve(
        new Response(JSON.stringify(body), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    };

  it("reads the active rows by sort, the picker's columns only", async () => {
    const urls: string[] = [];
    expect(
      await listCampuses(realClient(serve([row], urls)), new AbortController().signal),
    ).toEqual({
      data: [row],
      error: null,
    });
    expect(urls).toHaveLength(1);
    const url = new URL(urls[0] ?? '');
    expect(url.pathname).toBe('/rest/v1/campuses');
    expect(url.searchParams.get('select')).toBe('id,code,name,short_name,aliases,address,sort');
    expect(url.searchParams.get('active')).toBe('eq.true');
    expect(url.searchParams.get('order')).toBe('sort.asc');
  });

  it('is unknown on a malformed list, and timeout once the caller aborts', async () => {
    const signal = new AbortController().signal;
    expect(await listCampuses(realClient(serve([{ ...row, id: 'cst' }])), signal)).toEqual({
      data: null,
      error: unknownError,
    });
    // A refusal from the table read settles as an RPC's does: a body that is not one of ours is `unknown`.
    const expired = (): Promise<Response> =>
      Promise.resolve(
        new Response(JSON.stringify({ code: 'PGRST301', message: 'JWT expired' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    expect(await listCampuses(realClient(expired), signal)).toEqual({
      data: null,
      error: unknownError,
    });
    // postgrest-js retries a failed GET with a back-off, so a read cut off by the network ends at the
    // caller's time limit, as `timeout`.
    const controller = new AbortController();
    controller.abort();
    const aborted: Fetch = () =>
      Promise.reject(new DOMException('This operation was aborted', 'AbortError'));
    expect(await listCampuses(realClient(aborted), controller.signal)).toEqual({
      data: null,
      error: { code: 'timeout', params: {}, hint: null, status: 0 },
    });
  });
});
