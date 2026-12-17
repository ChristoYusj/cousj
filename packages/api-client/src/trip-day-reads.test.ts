// B38's trip-day reads (03 §4.7; 05 M37, M40; 09 §2.6): getNavigationStops and getTripWrapUp. Each is one call under
// the caller's abort signal; its answer is parsed with @cousj/schemas, and an answer for another trip than the one
// asked about is a malformed answer. No coordinate is logged.
import { describe, expect, it } from 'vitest';
import { getNavigationStops, getTripWrapUp, type TripDayReadsClient } from '../index.ts';

type Answer = () => Promise<{ data: unknown; error: unknown; status: number }>;

const TRIP = '7a1d0c3e-5b2f-4c1a-9e8d-1f2a3b4c5d6e';
const OTHER = '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e';
const BOOKING = '9f8e7d6c-5b4a-4f3e-8d2c-1b0a9f8e7d6c';
const AT = '2026-12-18T06:10:00.000Z';
const MALFORMED = { code: 'unknown', params: {}, hint: null };

function rpcClient(answer: Answer) {
  const sent: { name: string; args: unknown; signal: AbortSignal }[] = [];
  const client: TripDayReadsClient = {
    rpc: (name: string, args?: unknown) => ({
      abortSignal: (signal: AbortSignal) => {
        sent.push({ name, args, signal });
        return answer();
      },
    }),
  };
  return { client, sent };
}

const ok =
  (data: unknown): Answer =>
  () =>
    Promise.resolve({ data, error: null, status: 200 });
const refused =
  (code: string, status: number, params: Record<string, unknown>): Answer =>
  () =>
    Promise.resolve({
      data: null,
      error: {
        code: `PT${String(status)}`,
        message: code,
        details: JSON.stringify(params),
        hint: null,
      },
      status,
    });

const stops = (extra: Record<string, unknown> = {}) => ({
  trip_id: TRIP,
  direction: 'to_campus',
  stops: [
    { seq: 1, kind: 'pickup', label: 'Place Sassine', lat: 33.8886, lng: 35.4955 },
    { seq: null, kind: 'campus', label: 'CSH', lat: 33.9, lng: 35.5 },
  ],
  ...extra,
});

const wrapUp = (extra: Record<string, unknown> = {}) => ({
  trip_id: TRIP,
  trip_status: 'arrived',
  arrived_at: AT,
  bookings: [
    {
      booking_id: BOOKING,
      status: 'completed',
      arrival: { at: AT, source: 'driver_tap' },
      late: null,
      no_show: null,
    },
  ],
  ...extra,
});

describe('getNavigationStops', () => {
  it('sends the trip under the signal and reads the stops', async () => {
    const { client, sent } = rpcClient(ok(stops()));
    const signal = new AbortController().signal;
    const result = await getNavigationStops(client, TRIP, signal);
    expect(sent).toEqual([{ name: 'get_navigation_stops', args: { p_trip_id: TRIP }, signal }]);
    expect(result).toEqual({
      data: {
        tripId: TRIP,
        direction: 'to_campus',
        stops: [
          { seq: 1, kind: 'pickup', label: 'Place Sassine', lat: 33.8886, lng: 35.4955 },
          { seq: null, kind: 'campus', label: 'CSH', lat: 33.9, lng: 35.5 },
        ],
      },
      error: null,
    });
  });

  it('refuses the stops of another trip than the one asked about', async () => {
    const { client } = rpcClient(ok(stops({ trip_id: OTHER })));
    const result = await getNavigationStops(client, TRIP, new AbortController().signal);
    expect(result).toEqual({ data: null, error: MALFORMED });
  });

  it('matches the trip id whatever its letter case', async () => {
    const { client } = rpcClient(ok(stops()));
    const result = await getNavigationStops(
      client,
      TRIP.toUpperCase(),
      new AbortController().signal,
    );
    expect(result.error).toBeNull();
  });

  it('is a malformed answer when the stops do not parse', async () => {
    const { client } = rpcClient(ok(stops({ stops: [{ kind: 'pickup' }] })));
    const result = await getNavigationStops(client, TRIP, new AbortController().signal);
    expect(result).toEqual({ data: null, error: MALFORMED });
  });

  it('keeps not_found and invalid_state with their detail', async () => {
    const missing = await getNavigationStops(
      rpcClient(refused('not_found', 404, { field: 'trip_id' })).client,
      TRIP,
      new AbortController().signal,
    );
    expect(missing.error).toMatchObject({ code: 'not_found', params: { field: 'trip_id' } });
    const state = await getNavigationStops(
      rpcClient(refused('invalid_state', 409, { state: 'completed' })).client,
      TRIP,
      new AbortController().signal,
    );
    expect(state.error).toMatchObject({ code: 'invalid_state', params: { state: 'completed' } });
  });

  it('never puts a coordinate in the error it returns', async () => {
    const { client } = rpcClient(
      ok(stops({ stops: [{ seq: 1, kind: 'pickup', label: 'x', lat: 123.456, lng: 1 }] })),
    );
    const result = await getNavigationStops(client, TRIP, new AbortController().signal);
    expect(JSON.stringify(result)).not.toContain('123.456');
  });
});

describe('getTripWrapUp', () => {
  it('sends the trip under the signal and reads the wrap-up', async () => {
    const { client, sent } = rpcClient(ok(wrapUp()));
    const signal = new AbortController().signal;
    const result = await getTripWrapUp(client, TRIP, signal);
    expect(sent).toEqual([{ name: 'get_trip_wrap_up', args: { p_trip_id: TRIP }, signal }]);
    expect(result.error).toBeNull();
    expect(result.data).toMatchObject({
      tripId: TRIP,
      tripStatus: 'arrived',
      arrivedAt: AT,
      bookings: [
        { bookingId: BOOKING, status: 'completed', late: null, noShow: null, rider: null },
      ],
    });
  });

  it('refuses the wrap-up of another trip than the one asked about', async () => {
    const { client } = rpcClient(ok(wrapUp({ trip_id: OTHER })));
    const result = await getTripWrapUp(client, TRIP, new AbortController().signal);
    expect(result).toEqual({ data: null, error: MALFORMED });
  });

  it('is a malformed answer when the wrap-up does not parse', async () => {
    const { client } = rpcClient(ok(wrapUp({ trip_status: 'scheduled' })));
    const result = await getTripWrapUp(client, TRIP, new AbortController().signal);
    expect(result).toEqual({ data: null, error: MALFORMED });
  });

  it('keeps not_found and invalid_state (a trip that has not started) with their detail', async () => {
    const missing = await getTripWrapUp(
      rpcClient(refused('not_found', 404, { field: 'trip_id' })).client,
      TRIP,
      new AbortController().signal,
    );
    expect(missing.error).toMatchObject({ code: 'not_found' });
    const early = await getTripWrapUp(
      rpcClient(refused('invalid_state', 409, { state: 'scheduled' })).client,
      TRIP,
      new AbortController().signal,
    );
    expect(early.error).toMatchObject({ code: 'invalid_state', params: { state: 'scheduled' } });
  });

  it('matches the trip id whatever its letter case, on either side', async () => {
    const asked = await getTripWrapUp(
      rpcClient(ok(wrapUp())).client,
      TRIP.toUpperCase(),
      new AbortController().signal,
    );
    expect(asked.error).toBeNull();
    const answered = await getTripWrapUp(
      rpcClient(ok(wrapUp({ trip_id: TRIP.toUpperCase() }))).client,
      TRIP,
      new AbortController().signal,
    );
    expect(answered.error).toBeNull();
    const stopsAnswered = await getNavigationStops(
      rpcClient(ok(stops({ trip_id: TRIP.toUpperCase() }))).client,
      TRIP,
      new AbortController().signal,
    );
    expect(stopsAnswered.error).toBeNull();
  });
});
