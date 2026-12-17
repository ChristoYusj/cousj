// B27's two pin picker reads (05 M17): listPlaces(campusId) and getMyRecentPins(). Each is one call under the
// caller's abort signal; the answer is parsed with @cousj/schemas, a server error comes back parsed, a malformed
// answer is the `unknown` error, and a fault on the way is told apart as for the first run's reads.
import { describe, expect, it } from 'vitest';
import { getMyRecentPins, listPlaces, type PlacesClient, type RecentPinsClient } from '../index.ts';

const campusId = '0d000000-0000-4000-8000-000000000001';
const placeId = '50000000-0000-4000-8000-000000000001';

type Answer = () => Promise<{ data: unknown; error: unknown; status: number }>;

function rpcClient(answer: Answer) {
  const calls: { name: string; args: unknown; signal: AbortSignal }[] = [];
  const call = (name: string, args?: unknown) => ({
    abortSignal: (signal: AbortSignal) => {
      calls.push({ name, args, signal });
      return answer();
    },
  });
  const client: PlacesClient & RecentPinsClient = { rpc: call };
  return { client, calls };
}

const ok =
  (data: unknown): Answer =>
  () =>
    Promise.resolve({ data, error: null, status: 200 });
const failing =
  (error: unknown, status: number): Answer =>
  () =>
    Promise.resolve({ data: null, error, status });
const unknownError = { code: 'unknown', params: {}, hint: null };
const notFound = {
  code: 'PT404',
  message: 'not_found',
  details: null,
  hint: 'errors.not_found',
};

const place = {
  id: placeId,
  name: 'Kaslik exit, Jounieh highway',
  kind: 'highway_exit',
  locality: 'Kaslik',
  district: 'Kesrouan',
  point: { lat: 33.9788, lng: 35.6179 },
};
const recent = {
  label: 'Jounieh – Kaslik',
  point: { lat: 33.979, lng: 35.6195 },
  last_used_at: '2026-12-16T07:20:00+00:00',
};

describe('listPlaces', () => {
  it('calls list_places once with the campus as its only argument and parses the rows', async () => {
    const { client, calls } = rpcClient(ok([place]));
    expect(await listPlaces(client, campusId, new AbortController().signal)).toEqual({
      data: [
        {
          id: placeId,
          name: 'Kaslik exit, Jounieh highway',
          kind: 'highway_exit',
          point: place.point,
        },
      ],
      error: null,
    });
    expect(calls.map(({ name, args }) => ({ name, args }))).toEqual([
      { name: 'list_places', args: { p_campus_id: campusId } },
    ]);
  });

  it('answers [] for a campus with no place', async () => {
    const result = await listPlaces(
      rpcClient(ok([])).client,
      campusId,
      new AbortController().signal,
    );
    expect(result).toEqual({ data: [], error: null });
  });

  it("returns the server's parsed error, which wins beside an answer that would parse", async () => {
    const signal = new AbortController().signal;
    const expected = {
      data: null,
      error: { code: 'not_found', params: {}, hint: 'errors.not_found' },
    };
    expect(await listPlaces(rpcClient(failing(notFound, 404)).client, campusId, signal)).toEqual(
      expected,
    );
    const both = rpcClient(() => Promise.resolve({ data: [place], error: notFound, status: 404 }));
    expect(await listPlaces(both.client, campusId, signal)).toEqual(expected);
  });

  it('returns the unknown error on a malformed answer, keeping nothing the server sent', async () => {
    const signal = new AbortController().signal;
    for (const data of [
      null,
      {},
      [{ ...place, kind: 'campus_gate' }],
      [place, { ...place, id: 'x' }],
    ]) {
      expect(await listPlaces(rpcClient(ok(data)).client, campusId, signal)).toEqual({
        data: null,
        error: unknownError,
      });
    }
  });

  it('returns a timeout when the caller aborts, and passes the abort signal to the call', async () => {
    const controller = new AbortController();
    controller.abort();
    const aborted = rpcClient(() =>
      Promise.resolve({ data: null, error: { message: '' }, status: 0 }),
    );
    expect(await listPlaces(aborted.client, campusId, controller.signal)).toMatchObject({
      data: null,
      error: { code: 'timeout' },
    });
    expect(aborted.calls).toHaveLength(1);
    expect(aborted.calls[0]?.signal).toBe(controller.signal);
  });
});

describe('getMyRecentPins', () => {
  it('calls get_my_recent_pins() once with no argument and keeps the server order', async () => {
    const older = { ...recent, label: 'Zouk Mosbeh', last_used_at: '2026-12-10T08:00:00+00:00' };
    const { client, calls } = rpcClient(ok([recent, older]));
    expect(await getMyRecentPins(client, new AbortController().signal)).toEqual({
      data: [
        { label: 'Jounieh – Kaslik', point: recent.point, lastUsedAt: recent.last_used_at },
        { label: 'Zouk Mosbeh', point: recent.point, lastUsedAt: older.last_used_at },
      ],
      error: null,
    });
    expect(calls.map(({ name, args }) => ({ name, args }))).toEqual([
      { name: 'get_my_recent_pins', args: undefined },
    ]);
  });

  it('answers [] for a member with no point yet', async () => {
    const result = await getMyRecentPins(rpcClient(ok([])).client, new AbortController().signal);
    expect(result).toEqual({ data: [], error: null });
  });

  it("returns the server's error, and the unknown error on a malformed answer", async () => {
    const signal = new AbortController().signal;
    const inactive = {
      code: 'PT403',
      message: 'account_inactive',
      details: '{"reason":"suspended"}',
      hint: 'errors.account_inactive',
    };
    expect(await getMyRecentPins(rpcClient(failing(inactive, 403)).client, signal)).toEqual({
      data: null,
      error: {
        code: 'account_inactive',
        params: { reason: 'suspended' },
        hint: 'errors.account_inactive',
      },
    });
    for (const data of [
      null,
      recent,
      [recent, recent, recent, recent],
      [{ ...recent, label: '' }],
    ]) {
      expect(await getMyRecentPins(rpcClient(ok(data)).client, signal)).toEqual({
        data: null,
        error: unknownError,
      });
    }
  });

  it('returns a timeout when the caller aborts, and passes the abort signal to the call', async () => {
    const controller = new AbortController();
    controller.abort();
    const aborted = rpcClient(() =>
      Promise.resolve({ data: null, error: { message: '' }, status: 0 }),
    );
    expect(await getMyRecentPins(aborted.client, controller.signal)).toMatchObject({
      data: null,
      error: { code: 'timeout' },
    });
    expect(aborted.calls[0]?.signal).toBe(controller.signal);
  });
});
