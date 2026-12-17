// B38's arrival and contest calls (03 §4.7; 05 M36, M40, M41; 09 §2.6): reportArrival, confirmArrival,
// interruptTrip, openContest and withdrawContest. Each is one call under the caller's abort signal; its answer is
// parsed with @cousj/schemas, and an answer for another trip, booking or dispute than the one sent is a malformed
// answer. The app's arrival is a driver tap only (the geofence is B38c's): it sends no source of its own choosing
// and no evidence.
import { describe, expect, it } from 'vitest';
import {
  confirmArrival,
  interruptTrip,
  openContest,
  reportArrival,
  withdrawContest,
  type TripArrivalClient,
} from '../index.ts';

type Answer = () => Promise<{ data: unknown; error: unknown; status: number }>;

const TRIP = '7a1d0c3e-5b2f-4c1a-9e8d-1f2a3b4c5d6e';
const BOOKING = '9f8e7d6c-5b4a-4f3e-8d2c-1b0a9f8e7d6c';
const OTHER = '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e';
const DISPUTE = '3c4d5e6f-7a8b-4c9d-8e1f-2a3b4c5d6e7f';
const EVENT = '4d5e6f7a-8b9c-4d0e-9f1a-3b4c5d6e7f8a';
const TS = '2026-12-18T05:58:00.000Z';
const MALFORMED = { code: 'unknown', params: {}, hint: null };

function rpcClient(answer: Answer) {
  const sent: { name: string; args: unknown; signal: AbortSignal }[] = [];
  const client: TripArrivalClient = {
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

const report = (extra: Record<string, unknown> = {}) => ({
  completed_booking_ids: [BOOKING],
  disputed_booking_ids: [],
  trip_status: 'arrived',
  late_status: null,
  ...extra,
});

describe('reportArrival', () => {
  it('sends the trip-level « Arrived » as a driver tap with no list, no evidence and the key', async () => {
    const { client, sent } = rpcClient(ok(report()));
    const signal = new AbortController().signal;
    const result = await reportArrival(
      client,
      { tripId: TRIP, bookingIds: null, clientEventId: EVENT, clientTs: TS },
      signal,
    );
    expect(sent).toEqual([
      {
        name: 'report_arrival',
        args: {
          p_trip_id: TRIP,
          p_booking_ids: null,
          p_source: 'driver_tap',
          p_client_event_id: EVENT,
          p_client_ts: TS,
        },
        signal,
      },
    ]);
    expect(result).toEqual({
      data: {
        completedBookingIds: [BOOKING],
        disputedBookingIds: [],
        tripStatus: 'arrived',
        lateStatus: null,
      },
      error: null,
    });
  });

  it('sends « Dropped off » with its seats, and the early confirmation only when given', async () => {
    const { client, sent } = rpcClient(ok(report()));
    await reportArrival(
      client,
      {
        tripId: TRIP,
        bookingIds: [BOOKING],
        clientEventId: EVENT,
        clientTs: TS,
        confirmEarly: true,
      },
      new AbortController().signal,
    );
    expect(sent[0]?.args).toMatchObject({ p_booking_ids: [BOOKING], p_confirm_early: true });
    const second = rpcClient(ok(report()));
    await reportArrival(
      second.client,
      { tripId: TRIP, bookingIds: [BOOKING], clientEventId: EVENT, clientTs: TS },
      new AbortController().signal,
    );
    expect(second.sent[0]?.args).not.toHaveProperty('p_confirm_early');
  });

  it('refuses seats the call never named', async () => {
    const { client } = rpcClient(ok(report({ completed_booking_ids: [OTHER] })));
    const result = await reportArrival(
      client,
      { tripId: TRIP, bookingIds: [BOOKING], clientEventId: EVENT, clientTs: TS },
      new AbortController().signal,
    );
    expect(result).toEqual({ data: null, error: MALFORMED });
  });

  it('keeps confirm_early_required, too_early and invalid_state with their detail', async () => {
    const early = await reportArrival(
      rpcClient(refused('confirm_early_required', 409, { field: 'arrival' })).client,
      { tripId: TRIP, bookingIds: null, clientEventId: EVENT, clientTs: TS },
      new AbortController().signal,
    );
    expect(early.error).toMatchObject({ code: 'confirm_early_required' });
    const opens = await reportArrival(
      rpcClient(refused('too_early', 409, { opens_at: '2026-12-18T05:20:00+00:00' })).client,
      { tripId: TRIP, bookingIds: null, clientEventId: EVENT, clientTs: TS },
      new AbortController().signal,
    );
    expect(opens.error).toMatchObject({
      code: 'too_early',
      params: { opens_at: '2026-12-18T05:20:00+00:00' },
    });
    const state = await reportArrival(
      rpcClient(refused('invalid_state', 409, { field: 'trip', state: 'scheduled' })).client,
      { tripId: TRIP, bookingIds: null, clientEventId: EVENT, clientTs: TS },
      new AbortController().signal,
    );
    expect(state.error).toMatchObject({ code: 'invalid_state', params: { state: 'scheduled' } });
  });
});

describe('confirmArrival', () => {
  const answer = {
    booking_id: BOOKING,
    status: 'completed',
    trip_status: 'arrived',
    release_at: null,
  };

  it("sends the booking, the key and the device's time", async () => {
    const { client, sent } = rpcClient(ok(answer));
    const signal = new AbortController().signal;
    const result = await confirmArrival(
      client,
      { bookingId: BOOKING, clientEventId: EVENT, clientTs: TS },
      signal,
    );
    expect(sent).toEqual([
      {
        name: 'confirm_arrival',
        args: { p_booking_id: BOOKING, p_client_event_id: EVENT, p_client_ts: TS },
        signal,
      },
    ]);
    expect(result).toEqual({
      data: { bookingId: BOOKING, status: 'completed', tripStatus: 'arrived', releaseAt: null },
      error: null,
    });
  });

  it('sends no time when the caller has none', async () => {
    const { client, sent } = rpcClient(ok(answer));
    await confirmArrival(
      client,
      { bookingId: BOOKING, clientEventId: EVENT },
      new AbortController().signal,
    );
    expect(sent[0]?.args).toEqual({ p_booking_id: BOOKING, p_client_event_id: EVENT });
  });

  it('refuses the answer for another booking', async () => {
    const { client } = rpcClient(ok({ ...answer, booking_id: OTHER }));
    const result = await confirmArrival(
      client,
      { bookingId: BOOKING, clientEventId: EVENT },
      new AbortController().signal,
    );
    expect(result).toEqual({ data: null, error: MALFORMED });
  });

  it("keeps the server's refusal", async () => {
    const result = await confirmArrival(
      rpcClient(refused('too_early', 409, { opens_at: '2026-12-18T05:20:00+00:00' })).client,
      { bookingId: BOOKING, clientEventId: EVENT },
      new AbortController().signal,
    );
    expect(result.error).toMatchObject({ code: 'too_early' });
  });
});

describe('interruptTrip', () => {
  const answer = {
    trip_id: TRIP,
    status: 'cancelled',
    cancelled_booking_ids: [],
    disputed_booking_ids: [BOOKING],
  };

  it('sends the reason, the note and the key', async () => {
    const { client, sent } = rpcClient(ok(answer));
    const signal = new AbortController().signal;
    const result = await interruptTrip(
      client,
      { tripId: TRIP, reason: 'breakdown', note: 'Flat tyre.', clientEventId: EVENT },
      signal,
    );
    expect(sent).toEqual([
      {
        name: 'interrupt_trip',
        args: {
          p_trip_id: TRIP,
          p_reason: 'breakdown',
          p_note: 'Flat tyre.',
          p_client_event_id: EVENT,
        },
        signal,
      },
    ]);
    expect(result).toEqual({
      data: {
        tripId: TRIP,
        status: 'cancelled',
        cancelledBookingIds: [],
        disputedBookingIds: [BOOKING],
      },
      error: null,
    });
  });

  it('sends no note when it is empty or only spaces (the server refuses an empty one)', async () => {
    for (const note of [undefined, '', '   ']) {
      const { client, sent } = rpcClient(ok(answer));
      await interruptTrip(
        client,
        { tripId: TRIP, reason: 'other', note, clientEventId: EVENT },
        new AbortController().signal,
      );
      expect(sent[0]?.args).toEqual({
        p_trip_id: TRIP,
        p_reason: 'other',
        p_note: null,
        p_client_event_id: EVENT,
      });
    }
  });

  it('refuses the answer for another trip', async () => {
    const { client } = rpcClient(ok({ ...answer, trip_id: OTHER }));
    const result = await interruptTrip(
      client,
      { tripId: TRIP, reason: 'accident', clientEventId: EVENT },
      new AbortController().signal,
    );
    expect(result).toEqual({ data: null, error: MALFORMED });
  });

  it('keeps invalid_state with the trip state', async () => {
    const result = await interruptTrip(
      rpcClient(refused('invalid_state', 409, { field: 'trip', state: 'arrived' })).client,
      { tripId: TRIP, reason: 'emergency', clientEventId: EVENT },
      new AbortController().signal,
    );
    expect(result.error).toMatchObject({ code: 'invalid_state', params: { state: 'arrived' } });
  });
});

describe('openContest', () => {
  const answer = { dispute_id: DISPUTE, booking_id: BOOKING, status: 'disputed' };

  it('sends the booking, subject, reason, note and the key', async () => {
    const { client, sent } = rpcClient(ok(answer));
    const signal = new AbortController().signal;
    const result = await openContest(
      client,
      {
        bookingId: BOOKING,
        subject: 'passenger_no_show',
        reasonCode: 'i_was_there',
        note: 'I waited at the pharmacy.',
        clientRequestId: EVENT,
      },
      signal,
    );
    expect(sent).toEqual([
      {
        name: 'open_contest',
        args: {
          p_booking_id: BOOKING,
          p_subject: 'passenger_no_show',
          p_reason_code: 'i_was_there',
          p_note: 'I waited at the pharmacy.',
          p_client_request_id: EVENT,
        },
        signal,
      },
    ]);
    expect(result).toEqual({
      data: { disputeId: DISPUTE, bookingId: BOOKING, status: 'disputed' },
      error: null,
    });
  });

  it('sends no note when there is none', async () => {
    const { client, sent } = rpcClient(ok(answer));
    await openContest(
      client,
      {
        bookingId: BOOKING,
        subject: 'driver_no_show',
        reasonCode: 'other_side_absent',
        clientRequestId: EVENT,
      },
      new AbortController().signal,
    );
    expect(sent[0]?.args).toMatchObject({ p_note: null });
  });

  it('refuses the answer for another booking', async () => {
    const { client } = rpcClient(ok({ ...answer, booking_id: OTHER }));
    const result = await openContest(
      client,
      {
        bookingId: BOOKING,
        subject: 'driver_no_show',
        reasonCode: 'other',
        clientRequestId: EVENT,
      },
      new AbortController().signal,
    );
    expect(result).toEqual({ data: null, error: MALFORMED });
  });

  it('keeps too_late with the time the window closed', async () => {
    const result = await openContest(
      rpcClient(refused('too_late', 409, { closed_at: '2026-12-18T05:00:00+00:00' })).client,
      {
        bookingId: BOOKING,
        subject: 'passenger_no_show',
        reasonCode: 'i_was_there',
        clientRequestId: EVENT,
      },
      new AbortController().signal,
    );
    expect(result.error).toMatchObject({
      code: 'too_late',
      params: { closed_at: '2026-12-18T05:00:00+00:00' },
    });
  });
});

describe('withdrawContest', () => {
  const answer = { dispute_id: DISPUTE, status: 'withdrawn', booking_status: 'no_show' };

  it('sends the dispute and reads the booking state it went back to', async () => {
    const { client, sent } = rpcClient(ok(answer));
    const signal = new AbortController().signal;
    const result = await withdrawContest(client, DISPUTE, signal);
    expect(sent).toEqual([{ name: 'withdraw_contest', args: { p_dispute_id: DISPUTE }, signal }]);
    expect(result).toEqual({
      data: { disputeId: DISPUTE, status: 'withdrawn', bookingStatus: 'no_show' },
      error: null,
    });
  });

  it('refuses the answer for another dispute', async () => {
    const { client } = rpcClient(ok({ ...answer, dispute_id: OTHER }));
    const result = await withdrawContest(client, DISPUTE, new AbortController().signal);
    expect(result).toEqual({ data: null, error: MALFORMED });
  });

  it("keeps the server's refusal", async () => {
    const result = await withdrawContest(
      rpcClient(refused('forbidden', 403, { field: 'dispute_id' })).client,
      DISPUTE,
      new AbortController().signal,
    );
    expect(result.error).toMatchObject({ code: 'forbidden' });
  });
});
