// B38's two trip-day reads (03 §4.7; 05 M37, M40; 09 §2.6): getNavigationStops and getTripWrapUp. Each is one call
// under the caller's abort signal; its answer is parsed with @cousj/schemas, and an answer for another trip than the
// one asked for is a malformed answer. Only coordinates leave the phone (04 §4.4.2); nothing is logged.
import { describe, expect, it } from 'vitest';
import { getNavigationStops, getTripWrapUp, type TripDayReadsClient } from '../index.ts';

type Answer = () => Promise<{ data: unknown; error: unknown; status: number }>;

const TRIP = '7a1d0c3e-5b2f-4c1a-9e8d-1f2a3b4c5d6e';
const BOOKING = '9f8e7d6c-5b4a-4f3e-8d2c-1b0a9f8e7d6c';
const OTHER = '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e';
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

const stops = {
  trip_id: TRIP,
  direction: 'to_campus',
  stops: [{ seq: null, kind: 'campus', label: 'CST Mar Roukoz', lat: 33.87, lng: 35.56 }],
};

describe('getNavigationStops', () => {
  it('sends the trip and reads the stops', async () => {
    const { client, sent } = rpcClient(ok(stops));
    const signal = new AbortController().signal;
    const result = await getNavigationStops(client, TRIP, signal);
    expect(sent).toEqual([{ name: 'get_navigation_stops', args: { p_trip_id: TRIP }, signal }]);
    expect(result).toEqual({
      data: {
        tripId: TRIP,
        direction: 'to_campus',
        stops: [{ seq: null, kind: 'campus', label: 'CST Mar Roukoz', lat: 33.87, lng: 35.56 }],
      },
      error: null,
    });
  });

  it('refuses the stops of another trip', async () => {
    const { client } = rpcClient(ok({ ...stops, trip_id: OTHER }));
    const result = await getNavigationStops(client, TRIP, new AbortController().signal);
    expect(result).toEqual({ data: null, error: MALFORMED });
  });

  it('keeps not_found and invalid_state with the trip state', async () => {
    const gone = await getNavigationStops(
      rpcClient(refused('not_found', 404, { field: 'trip_id' })).client,
      TRIP,
      new AbortController().signal,
    );
    expect(gone.error).toMatchObject({ code: 'not_found' });
    const state = await getNavigationStops(
      rpcClient(refused('invalid_state', 409, { state: 'arrived' })).client,
      TRIP,
      new AbortController().signal,
    );
    expect(state.error).toMatchObject({ code: 'invalid_state', params: { state: 'arrived' } });
  });
});

describe('getTripWrapUp', () => {
  const wrapUp = {
    trip_id: TRIP,
    trip_status: 'arrived',
    arrived_at: '2026-12-18T05:58:00+00:00',
    bookings: [
      {
        booking_id: BOOKING,
        status: 'completed',
        arrival: { at: '2026-12-18T05:58:00+00:00', source: 'passenger_tap' },
        late: null,
        no_show: null,
      },
    ],
  };

  it('sends the trip and reads the wrap-up', async () => {
    const { client, sent } = rpcClient(ok(wrapUp));
    const signal = new AbortController().signal;
    const result = await getTripWrapUp(client, TRIP, signal);
    expect(sent).toEqual([{ name: 'get_trip_wrap_up', args: { p_trip_id: TRIP }, signal }]);
    expect(result.error).toBeNull();
    expect(result.data).toMatchObject({
      tripId: TRIP,
      tripStatus: 'arrived',
      bookings: [{ bookingId: BOOKING, status: 'completed', rider: null }],
    });
  });

  it('refuses the wrap-up of another trip', async () => {
    const { client } = rpcClient(ok({ ...wrapUp, trip_id: OTHER }));
    const result = await getTripWrapUp(client, TRIP, new AbortController().signal);
    expect(result).toEqual({ data: null, error: MALFORMED });
  });

  it("keeps the server's refusal", async () => {
    const result = await getTripWrapUp(
      rpcClient(refused('not_found', 404, { field: 'trip_id' })).client,
      TRIP,
      new AbortController().signal,
    );
    expect(result.error).toMatchObject({ code: 'not_found' });
  });
});
