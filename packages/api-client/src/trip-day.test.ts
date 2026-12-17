// B38's day actions (03 §4.7; 09 §2.6): startTrip, signalAtPickup, markBoarded, getPickupCode, submitPickupCode,
// markAbsent and reportDriverNoShow. Each is one call under the caller's abort signal, parsed with @cousj/schemas.
import { describe, expect, it } from 'vitest';
import {
  getPickupCode,
  markAbsent,
  markBoarded,
  reportDriverNoShow,
  signalAtPickup,
  startTrip,
  submitPickupCode,
  type TripDayClient,
} from '../index.ts';

type Answer = () => Promise<{ data: unknown; error: unknown; status: number }>;

const TRIP = '7a1d0c3e-5b2f-4c1a-9e8d-1f2a3b4c5d6e';
const BOOKING = '9f8e7d6c-5b4a-4f3e-8d2c-1b0a9f8e7d6c';
const OTHER = '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e';
const EVENT = '4d5e6f7a-8b9c-4d0e-9f1a-3b4c5d6e7f8a';
const AT = '2026-12-16T05:20:00+00:00';
const MALFORMED = { code: 'unknown', params: {}, hint: null };

function rpcClient(answer: Answer) {
  const sent: { name: string; args: unknown; signal: AbortSignal }[] = [];
  const client: TripDayClient = {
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
        hint: `errors.${code}`,
      },
      status,
    });

describe('startTrip', () => {
  it('sends the trip and nothing else, and reads the started trip', async () => {
    const { client, sent } = rpcClient(
      ok({ trip_id: TRIP, status: 'in_progress', started_at: AT }),
    );
    const signal = new AbortController().signal;
    const result = await startTrip(client, { tripId: TRIP }, signal);
    expect(sent).toEqual([{ name: 'start_trip', args: { p_trip_id: TRIP }, signal }]);
    expect(result).toEqual({
      data: { tripId: TRIP, status: 'in_progress', startedAt: AT },
      error: null,
    });
  });
  it('reads too_early with the instant it opens, and refuses the answer for another trip', async () => {
    const early = await startTrip(
      rpcClient(refused('too_early', 409, { opens_at: AT })).client,
      { tripId: TRIP },
      new AbortController().signal,
    );
    expect(early.error).toMatchObject({ code: 'too_early', params: { opens_at: AT } });
    const other = await startTrip(
      rpcClient(ok({ trip_id: OTHER, status: 'in_progress', started_at: AT })).client,
      { tripId: TRIP },
      new AbortController().signal,
    );
    expect(other).toEqual({ data: null, error: MALFORMED });
  });
});

describe('signalAtPickup and markBoarded', () => {
  it('send the booking and the event id, and read the booking', async () => {
    const at = rpcClient(ok({ booking_id: BOOKING, status: 'confirmed', at_pickup_at: AT }));
    const signal = new AbortController().signal;
    const atResult = await signalAtPickup(
      at.client,
      { bookingId: BOOKING, clientEventId: EVENT },
      signal,
    );
    expect(at.sent).toEqual([
      {
        name: 'signal_at_pickup',
        args: { p_booking_id: BOOKING, p_client_event_id: EVENT },
        signal,
      },
    ]);
    expect(atResult.data).toEqual({ bookingId: BOOKING, status: 'confirmed', atPickupAt: AT });

    const boarded = rpcClient(ok({ booking_id: BOOKING, status: 'boarded', boarded_at: AT }));
    const result = await markBoarded(
      boarded.client,
      { bookingId: BOOKING, clientEventId: EVENT },
      signal,
    );
    expect(boarded.sent[0]).toEqual({
      name: 'mark_boarded',
      args: { p_booking_id: BOOKING, p_client_event_id: EVENT },
      signal,
    });
    expect(result.data).toEqual({ bookingId: BOOKING, status: 'boarded', boardedAt: AT });
  });
  it('refuse the answer for another booking', async () => {
    const signal = new AbortController().signal;
    const input = { bookingId: BOOKING, clientEventId: EVENT };
    const a = await signalAtPickup(
      rpcClient(ok({ booking_id: OTHER, status: 'confirmed', at_pickup_at: AT })).client,
      input,
      signal,
    );
    const b = await markBoarded(
      rpcClient(ok({ booking_id: OTHER, status: 'boarded', boarded_at: AT })).client,
      input,
      signal,
    );
    expect(a).toEqual({ data: null, error: MALFORMED });
    expect(b).toEqual({ data: null, error: MALFORMED });
  });
  it('read invalid_state with the booking state as the error', async () => {
    const result = await markBoarded(
      rpcClient(refused('invalid_state', 409, { state: 'cancelled_by_driver' })).client,
      { bookingId: BOOKING, clientEventId: EVENT },
      new AbortController().signal,
    );
    expect(result.error).toMatchObject({
      code: 'invalid_state',
      params: { state: 'cancelled_by_driver' },
    });
  });
});

describe('getPickupCode', () => {
  it('sends the booking only and reads the code', async () => {
    const { client, sent } = rpcClient(
      ok({ booking_id: BOOKING, code: '0427', code_state: 'open', tries_left: 5 }),
    );
    const signal = new AbortController().signal;
    const result = await getPickupCode(client, { bookingId: BOOKING }, signal);
    expect(sent).toEqual([{ name: 'get_pickup_code', args: { p_booking_id: BOOKING }, signal }]);
    expect(result.data).toEqual({
      bookingId: BOOKING,
      code: '0427',
      codeState: 'open',
      triesLeft: 5,
    });
  });
  it('refuses the code of another booking and a code outside open', async () => {
    const signal = new AbortController().signal;
    const other = await getPickupCode(
      rpcClient(ok({ booking_id: OTHER, code: '0427', code_state: 'open', tries_left: 5 })).client,
      { bookingId: BOOKING },
      signal,
    );
    const shown = await getPickupCode(
      rpcClient(ok({ booking_id: BOOKING, code: '0427', code_state: 'locked', tries_left: 0 }))
        .client,
      { bookingId: BOOKING },
      signal,
    );
    expect(other).toEqual({ data: null, error: MALFORMED });
    expect(shown).toEqual({ data: null, error: MALFORMED });
  });
});

describe('submitPickupCode', () => {
  const answer = {
    booking_id: BOOKING,
    status: 'boarded',
    matched: true,
    tries_left: 5,
    pickup_code_at: AT,
    boarded_at: AT,
  };
  it('sends the booking, the code and the event id, and reads a match', async () => {
    const { client, sent } = rpcClient(ok(answer));
    const signal = new AbortController().signal;
    const result = await submitPickupCode(
      client,
      { bookingId: BOOKING, code: '0427', clientEventId: EVENT },
      signal,
    );
    expect(sent).toEqual([
      {
        name: 'submit_pickup_code',
        args: { p_booking_id: BOOKING, p_code: '0427', p_client_event_id: EVENT },
        signal,
      },
    ]);
    expect(result.data).toMatchObject({ matched: true, pickupCodeAt: AT, triesLeft: 5 });
  });
  it('reads a wrong code as an answer, not an error', async () => {
    const miss = {
      ...answer,
      status: 'confirmed',
      matched: false,
      tries_left: 4,
      pickup_code_at: null,
      boarded_at: null,
    };
    const result = await submitPickupCode(
      rpcClient(ok(miss)).client,
      { bookingId: BOOKING, code: '1111', clientEventId: EVENT },
      new AbortController().signal,
    );
    expect(result.error).toBeNull();
    expect(result.data).toMatchObject({ matched: false, triesLeft: 4, pickupCodeAt: null });
  });
  it('reads a locked code as invalid_state, and never puts the code in an error', async () => {
    const result = await submitPickupCode(
      rpcClient(refused('invalid_state', 409, { field: 'pickup_code', state: 'locked' })).client,
      { bookingId: BOOKING, code: '1111', clientEventId: EVENT },
      new AbortController().signal,
    );
    expect(result.error).toMatchObject({ code: 'invalid_state' });
    expect(JSON.stringify(result)).not.toContain('1111');
  });
  it('refuses the answer for another booking', async () => {
    const result = await submitPickupCode(
      rpcClient(ok({ ...answer, booking_id: OTHER })).client,
      { bookingId: BOOKING, code: '0427', clientEventId: EVENT },
      new AbortController().signal,
    );
    expect(result).toEqual({ data: null, error: MALFORMED });
  });
});

describe('markAbsent and reportDriverNoShow', () => {
  it('send the booking and the event id, and read the mark', async () => {
    const signal = new AbortController().signal;
    const absent = rpcClient(ok({ booking_id: BOOKING, status: 'no_show', outcome: 'no_show' }));
    const a = await markAbsent(absent.client, { bookingId: BOOKING, clientEventId: EVENT }, signal);
    expect(absent.sent).toEqual([
      { name: 'mark_absent', args: { p_booking_id: BOOKING, p_client_event_id: EVENT }, signal },
    ]);
    expect(a.data?.outcome).toBe('no_show');
    const report = rpcClient(
      ok({ booking_id: BOOKING, status: 'driver_no_show', outcome: 'driver_no_show' }),
    );
    const r = await reportDriverNoShow(
      report.client,
      { bookingId: BOOKING, clientEventId: EVENT },
      signal,
    );
    expect(report.sent[0]).toEqual({
      name: 'report_driver_no_show',
      args: { p_booking_id: BOOKING, p_client_event_id: EVENT },
      signal,
    });
    expect(r.data?.outcome).toBe('driver_no_show');
  });
  it('read a clash of two claims as a dispute', async () => {
    const dispute = {
      booking_id: BOOKING,
      status: 'disputed',
      outcome: 'disputed',
      dispute_id: OTHER,
    };
    const signal = new AbortController().signal;
    const input = { bookingId: BOOKING, clientEventId: EVENT };
    const a = await markAbsent(rpcClient(ok(dispute)).client, input, signal);
    const r = await reportDriverNoShow(rpcClient(ok(dispute)).client, input, signal);
    expect(a.data).toMatchObject({ outcome: 'disputed', disputeId: OTHER });
    expect(r.data).toMatchObject({ outcome: 'disputed', disputeId: OTHER });
  });
  it('refuse the report for another booking', async () => {
    const result = await reportDriverNoShow(
      rpcClient(ok({ booking_id: OTHER, status: 'driver_no_show', outcome: 'driver_no_show' }))
        .client,
      { bookingId: BOOKING, clientEventId: EVENT },
      new AbortController().signal,
    );
    expect(result).toEqual({ data: null, error: MALFORMED });
  });
  it('compare ids without regard to case', async () => {
    const result = await markAbsent(
      rpcClient(ok({ booking_id: BOOKING.toUpperCase(), status: 'no_show', outcome: 'no_show' }))
        .client,
      { bookingId: BOOKING, clientEventId: EVENT },
      new AbortController().signal,
    );
    expect(result.error).toBeNull();
    expect(result.data?.outcome).toBe('no_show');
  });
  it('refuse the answer for another booking and read too_early as an error', async () => {
    const signal = new AbortController().signal;
    const input = { bookingId: BOOKING, clientEventId: EVENT };
    const other = await markAbsent(
      rpcClient(ok({ booking_id: OTHER, status: 'no_show', outcome: 'no_show' })).client,
      input,
      signal,
    );
    const early = await reportDriverNoShow(
      rpcClient(refused('too_early', 409, { opens_at: AT })).client,
      input,
      signal,
    );
    expect(other).toEqual({ data: null, error: MALFORMED });
    expect(early.error).toMatchObject({ code: 'too_early', params: { opens_at: AT } });
  });
});
