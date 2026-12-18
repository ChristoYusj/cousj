// The trip: topic's trip.updated event (B38 part 1d; 02 §7.2; 05 §8): the trip's id and its two counters, nothing
// else. A malformed or padded payload is null, so the app never acts on a payload it did not expect.
import { describe, expect, it } from 'vitest';
import { parseTripTopicUpdated } from './trip-topic.ts';

const TRIP = '6f1c2d3e-4b5a-4c6d-8e7f-9a0b1c2d3e4f';

describe('parseTripTopicUpdated', () => {
  it('keeps the trip id and the two counters', () => {
    expect(parseTripTopicUpdated({ trip_id: TRIP, edit_seq: 3, route_version: 2 })).toEqual({
      tripId: TRIP,
      editSeq: 3,
      routeVersion: 2,
    });
  });

  it('accepts zero and the largest counter the server sends', () => {
    expect(
      parseTripTopicUpdated({ trip_id: TRIP, edit_seq: 0, route_version: 2_147_483_647 }),
    ).toEqual({ tripId: TRIP, editSeq: 0, routeVersion: 2_147_483_647 });
  });

  it.each([
    ['a payload that is not an object', 'trip.updated'],
    ['a missing counter', { trip_id: TRIP, edit_seq: 3 }],
    ['a counter as text', { trip_id: TRIP, edit_seq: '3', route_version: 2 }],
    ['a negative counter', { trip_id: TRIP, edit_seq: -1, route_version: 2 }],
    ['a fractional counter', { trip_id: TRIP, edit_seq: 1.5, route_version: 2 }],
    ['a counter past 2^31 - 1', { trip_id: TRIP, edit_seq: 2_147_483_648, route_version: 2 }],
    ['an id that is not a UUID', { trip_id: 'user:1', edit_seq: 3, route_version: 2 }],
    ['a field the event never carries', { trip_id: TRIP, edit_seq: 3, route_version: 2, lat: 1 }],
  ])('refuses %s', (_name, payload) => {
    expect(parseTripTopicUpdated(payload)).toBeNull();
  });
});
