// B31's typed calls (03 §4.5; 05 M26, M27; 09 §2.6: every answer is parsed with @cousj/schemas before the app
// sees it): getTrip's requester page, createRideRequest and withdrawRideRequest. Each is one call under the
// caller's abort signal and settles as the first run's calls do. createRideRequest sends the pin, its label, the
// note when there is one and the client's idempotency key, and nothing the server computes or a later step adds:
// no price (X3), no scope (B37), no passenger pin (B32).
import { describe, expect, it } from 'vitest';
import {
  createRideRequest,
  getTrip,
  withdrawRideRequest,
  type CreateRideRequestInput,
  type RideRequestClient,
  type TripClient,
} from '../index.ts';

type Answer = () => Promise<{ data: unknown; error: unknown; status: number }>;

const TRIP = '7a1d0c3e-5b2f-4c1a-9e8d-1f2a3b4c5d6e';
const CAMPUS = '0b9c8d7e-6f5a-4b3c-8d2e-1f0a9b8c7d6e';
const DRIVER = '3c4d5e6f-7a8b-4c9d-8e1f-2a3b4c5d6e7f';
const REQUEST = '9f8e7d6c-5b4a-4f3e-8d2c-1b0a9f8e7d6c';
const IDEMPOTENCY = '4d5e6f7a-8b9c-4d0e-9f1a-3b4c5d6e7f8a';

const requester = {
  relation: 'requester',
  id: TRIP,
  status: 'scheduled',
  is_full: false,
  direction: 'to_campus',
  campus: { id: CAMPUS, code: 'CST', short_name: 'CST Mar Roukoz' },
  departure_at: '2026-12-16T05:20:00+00:00',
  latest_arrival_at: '2026-12-16T05:55:00+00:00',
  seats_left: 2,
  edit_seq: 0,
  route_version: 1,
  notes: null,
  route: 'wyzmEssnyE_@?',
  driver: { id: DRIVER, first_name: 'Maya', last_name: 'Khoury', verified: false },
  ends: [
    { kind: 'origin', label: 'Jounieh, Kaslik', point: { lat: 33.98, lng: 35.62 } },
    { kind: 'destination', label: 'CST Mar Roukoz', point: { lat: 33.87, lng: 35.56 } },
  ],
  stops: [],
  my_request: {
    id: REQUEST,
    status: 'pending',
    pickup_label: 'Dbayeh, highway exit',
    pickup: { lat: 33.94, lng: 35.59 },
    note: null,
    expires_at: '2026-12-16T05:05:00+00:00',
  },
  est_pickup_eta_at: '2026-12-16T05:31:00+00:00',
};

const input: CreateRideRequestInput = {
  tripId: TRIP,
  pickup: { lat: 33.94123, lng: 35.59456, label: 'Dbayeh, highway exit' },
  note: 'I wait by the pharmacy.',
  clientRequestId: IDEMPOTENCY,
};

function rpcClient(answer: Answer) {
  const sent: { name: string; args: unknown; signal: AbortSignal }[] = [];
  const client: RideRequestClient & TripClient = {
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

describe('getTrip, the requester page', () => {
  it("reads the requester's page as well as the driver's", async () => {
    const { client } = rpcClient(ok(requester));
    const result = await getTrip(client, TRIP, new AbortController().signal);
    expect(result.error).toBeNull();
    expect(result.data?.relation).toBe('requester');
    if (result.data?.relation === 'requester') {
      expect(result.data.myRequest.id).toBe(REQUEST);
      expect(result.data.driver?.firstName).toBe('Maya');
    }
  });

  it('refuses the page of another trip than the one asked for', async () => {
    const other = { ...requester, id: '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e' };
    const { client } = rpcClient(ok(other));
    const result = await getTrip(client, TRIP, new AbortController().signal);
    expect(result).toEqual({ data: null, error: { code: 'unknown', params: {}, hint: null } });
  });
});

describe('createRideRequest', () => {
  it('sends the pin, its label, the note and the key, and nothing else', async () => {
    const { client, sent } = rpcClient(
      ok({ request_id: REQUEST, expires_at: '2026-12-16T05:05:00+00:00', price_seen_minor: null }),
    );
    const signal = new AbortController().signal;
    const result = await createRideRequest(client, input, signal);
    expect(sent).toEqual([
      {
        name: 'create_ride_request',
        args: {
          p_trip_id: TRIP,
          p_pickup_lat: 33.94123,
          p_pickup_lng: 35.59456,
          p_pickup_label: 'Dbayeh, highway exit',
          p_note: 'I wait by the pharmacy.',
          p_client_request_id: IDEMPOTENCY,
        },
        signal,
      },
    ]);
    expect(result).toEqual({
      data: { requestId: REQUEST, expiresAt: '2026-12-16T05:05:00+00:00', priceSeenMinor: null },
      error: null,
    });
  });

  it('sends no note when there is none', async () => {
    const { client, sent } = rpcClient(
      ok({ request_id: REQUEST, expires_at: '2026-12-16T05:05:00+00:00', price_seen_minor: null }),
    );
    await createRideRequest(client, { ...input, note: '' }, new AbortController().signal);
    expect(sent[0]?.args).not.toHaveProperty('p_note');
  });

  it("keeps the server's refusal with its code and detail", async () => {
    const { client } = rpcClient(refused('duplicate_request', 409, { field: 'trip_id' }));
    const result = await createRideRequest(client, input, new AbortController().signal);
    expect(result.data).toBeNull();
    expect(result.error).toMatchObject({ code: 'duplicate_request' });
  });

  it('reads a malformed answer as unknown, never as a request', async () => {
    const { client } = rpcClient(ok({ request_id: 'r-1', expires_at: 'soon' }));
    const result = await createRideRequest(client, input, new AbortController().signal);
    expect(result).toEqual({ data: null, error: { code: 'unknown', params: {}, hint: null } });
  });
});

describe('withdrawRideRequest', () => {
  it('sends the request and the key, and reads a withdrawal or an expiry', async () => {
    for (const status of ['withdrawn', 'expired'] as const) {
      const { client, sent } = rpcClient(ok({ request_id: REQUEST, status }));
      const signal = new AbortController().signal;
      const result = await withdrawRideRequest(
        client,
        { requestId: REQUEST, clientRequestId: IDEMPOTENCY },
        signal,
      );
      expect(sent).toEqual([
        {
          name: 'withdraw_ride_request',
          args: { p_request_id: REQUEST, p_client_request_id: IDEMPOTENCY },
          signal,
        },
      ]);
      expect(result).toEqual({ data: { requestId: REQUEST, status }, error: null });
    }
  });

  it('refuses the answer for another request', async () => {
    const { client } = rpcClient(
      ok({ request_id: '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e', status: 'withdrawn' }),
    );
    const result = await withdrawRideRequest(
      client,
      { requestId: REQUEST, clientRequestId: IDEMPOTENCY },
      new AbortController().signal,
    );
    expect(result).toEqual({ data: null, error: { code: 'unknown', params: {}, hint: null } });
  });

  it("keeps the server's refusal", async () => {
    const { client } = rpcClient(refused('invalid_state', 409, { field: 'status' }));
    const result = await withdrawRideRequest(
      client,
      { requestId: REQUEST, clientRequestId: IDEMPOTENCY },
      new AbortController().signal,
    );
    expect(result.error).toMatchObject({ code: 'invalid_state' });
  });
});
