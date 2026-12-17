import { describe, expect, it } from 'vitest';
import { parsePinQuote } from './pin-quote.ts';

// trip-quote's answer in mode pin (B15 pin mode; supabase/functions/trip-quote/pin.ts `PinView`).
const PLACE = {
  place_id: '5b0c1c52-8a57-4d0e-9a52-0d5d3a1f7b66',
  name: 'Kaslik Highway Exit',
  point: { lat: 33.98101, lng: 35.61702 },
  distance_m: 450,
  drive_to_campus_s: 1320,
};

const answer = {
  snapped: { lat: 33.97812, lng: 35.6149 },
  snap_m: 62,
  place_label: 'Kaslik',
  drive_to_campus_s: 1380,
  drive_to_campus_m: 17250,
  estimated: false,
  places: [
    PLACE,
    { ...PLACE, place_id: '5b0c1c52-8a57-4d0e-9a52-0d5d3a1f7b77', drive_to_campus_s: null },
  ],
};

const expected = {
  snapped: { lat: 33.97812, lng: 35.6149 },
  snapM: 62,
  label: 'Kaslik',
  driveS: 1380,
  driveM: 17250,
  estimated: false,
  places: [
    {
      placeId: PLACE.place_id,
      name: PLACE.name,
      point: PLACE.point,
      distanceM: 450,
      driveS: 1320,
    },
    {
      placeId: '5b0c1c52-8a57-4d0e-9a52-0d5d3a1f7b77',
      name: PLACE.name,
      point: PLACE.point,
      distanceM: 450,
      driveS: null,
    },
  ],
};

describe('parsePinQuote', () => {
  it('reads the answer into camelCase; unknown keys stay behind', () => {
    const extra = {
      ...answer,
      requested_by: '9b0c1c52-8a57-4d0e-9a52-0d5d3a1f7b88',
      places: answer.places.map((p) => ({ ...p, campus_id: 'x' })),
    };
    const parsed = parsePinQuote(extra);
    expect(parsed).toStrictEqual(expected);
    expect(JSON.stringify(parsed)).not.toContain('requested_by');
    expect(JSON.stringify(parsed)).not.toContain('campus_id');
  });

  it('reads an estimate with no snap (OSRM did not answer) and no places', () => {
    expect(
      parsePinQuote({ ...answer, snapped: null, snap_m: null, estimated: true, places: [] }),
    ).toStrictEqual({ ...expected, snapped: null, snapM: null, estimated: true, places: [] });
  });

  it('keeps up to three nearby places, and refuses a fourth', () => {
    const three = [PLACE, PLACE, PLACE];
    expect(parsePinQuote({ ...answer, places: three })?.places).toHaveLength(3);
    expect(parsePinQuote({ ...answer, places: [...three, PLACE] })).toBeNull();
  });

  it.each([
    ['a missing drive time', { drive_to_campus_s: undefined }],
    ['a fractional drive time', { drive_to_campus_s: 12.5 }],
    ['a negative distance', { drive_to_campus_m: -1 }],
    ['a snap without its distance', { snap_m: null }],
    ['a distance without its snap', { snapped: null, estimated: true }],
    ['no snap that is not an estimate', { snapped: null, snap_m: null }],
    ['a snap off the globe', { snapped: { lat: 91, lng: 35 } }],
    ['a snap with a third key', { snapped: { lat: 33.9, lng: 35.6, alt: 1 } }],
    ['an empty label', { place_label: '' }],
    ['a label over 120 characters', { place_label: 'x'.repeat(121) }],
    ['places that are not a list', { places: null }],
    ['a place id that is not a uuid', { places: [{ ...PLACE, place_id: 'p1' }] }],
    ['a place with no name', { places: [{ ...PLACE, name: '' }] }],
    ['a place point off the globe', { places: [{ ...PLACE, point: { lat: 33, lng: 181 } }] }],
    ['a negative place time', { places: [{ ...PLACE, drive_to_campus_s: -5 }] }],
    ['estimated as text', { estimated: 'no' }],
    ['a fractional snap distance', { snap_m: 62.5 }],
    ['a fractional drive distance', { drive_to_campus_m: 17250.5 }],
    ['a snap below the globe', { snapped: { lat: -91, lng: 35 } }],
    ['a snap west of the globe', { snapped: { lat: 33.9, lng: -181 } }],
    [
      'a place point off the globe in latitude',
      { places: [{ ...PLACE, point: { lat: 91, lng: 35 } }] },
    ],
    ['a fractional place distance', { places: [{ ...PLACE, distance_m: 450.5 }] }],
    ['a place name over 120 characters', { places: [{ ...PLACE, name: 'x'.repeat(121) }] }],
    [
      'a distance without its snap, in an estimate with no place times',
      { snapped: null, estimated: true, places: [] },
    ],
    [
      'no snap that is not an estimate, with no places',
      { snapped: null, snap_m: null, places: [] },
    ],
  ])('refuses %s', (_label, over) => {
    expect(parsePinQuote({ ...answer, ...over })).toBeNull();
  });

  it('refuses a place drive time when OSRM did not answer', () => {
    expect(parsePinQuote({ ...answer, snapped: null, snap_m: null, estimated: true })).toBeNull();
  });

  it.each([null, undefined, 'text', 42, []])('refuses %j', (value) => {
    expect(parsePinQuote(value)).toBeNull();
  });
});
