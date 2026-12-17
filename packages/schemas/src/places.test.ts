// B27's two pin picker lists (02 §6.2.2, §7.1; 05 M17), as 20261215220000_b27_places_pins.sql and
// 20261217019000_b32_recent_pins.sql build them: list_places' rows and get_my_recent_pins' rows. A malformed answer
// is null; a row keeps the fields M17 shows and drops the others; the server's order is kept.
import { describe, expect, it } from 'vitest';
import { parsePlaces, parseRecentPins } from '../index.ts';

const placeId = '50000000-0000-4000-8000-000000000001';
const otherPlaceId = '50000000-0000-4000-8000-000000000002';

// The shape list_places builds, with a fictitious place.
const place = {
  id: placeId,
  name: 'Kaslik exit, Jounieh highway',
  kind: 'highway_exit',
  locality: 'Kaslik',
  district: 'Kesrouan',
  point: { lat: 33.9788, lng: 35.6179 },
};

describe('parsePlaces', () => {
  it('keeps id, name, kind and point, drops the locality, the district and unknown keys, and keeps the order', () => {
    const second = { ...place, id: otherPlaceId, name: 'Zouk Mosbeh', kind: 'landmark', extra: 1 };
    expect(parsePlaces([second, place])).toEqual([
      { id: otherPlaceId, name: 'Zouk Mosbeh', kind: 'landmark', point: place.point },
      {
        id: placeId,
        name: 'Kaslik exit, Jounieh highway',
        kind: 'highway_exit',
        point: place.point,
      },
    ]);
  });

  it('accepts every kind a member can pick and an empty list', () => {
    expect(parsePlaces([])).toEqual([]);
    for (const kind of ['landmark', 'highway_exit', 'meeting_point']) {
      expect(parsePlaces([{ ...place, kind }])?.[0]?.kind).toBe(kind);
    }
  });

  it('is null as a whole when one row is malformed', () => {
    expect(parsePlaces([place, { ...place, id: 'not-a-uuid' }])).toBeNull();
    expect(parsePlaces([{ ...place, name: '' }])).toBeNull();
    expect(parsePlaces([{ ...place, name: 'x'.repeat(121) }])).toBeNull();
    expect(parsePlaces([{ ...place, point: { lat: 91, lng: 35.6 } }])).toBeNull();
    expect(parsePlaces([{ ...place, point: { lat: 33.9, lng: 181 } }])).toBeNull();
    expect(parsePlaces([{ ...place, point: { lat: 33.9 } }])).toBeNull();
    expect(parsePlaces([{ ...place, point: null }])).toBeNull();
    expect(parsePlaces([{ ...place, point: { ...place.point, extra: 1 } }])).toBeNull();
  });

  it('refuses a campus gate (the server never sends one), an unknown kind and a repeated id', () => {
    expect(parsePlaces([{ ...place, kind: 'campus_gate' }])).toBeNull();
    expect(parsePlaces([{ ...place, kind: 'cafe' }])).toBeNull();
    expect(parsePlaces([place, { ...place, name: 'Again' }])).toBeNull();
  });

  it('is null for anything but an array', () => {
    for (const answer of [null, undefined, place, 'x', 3]) {
      expect(parsePlaces(answer)).toBeNull();
    }
  });
});

// The shape get_my_recent_pins builds: the label, the point and the date last used (timestamptz as jsonb).
const recent = {
  label: 'Jounieh – Kaslik',
  point: { lat: 33.979, lng: 35.6195 },
  last_used_at: '2026-12-16T07:20:00.123456+00:00',
};

describe('parseRecentPins', () => {
  it('maps label, point and last_used_at, drops unknown keys and keeps the server order', () => {
    const older = {
      label: 'Zouk Mosbeh',
      point: { lat: 33.9561, lng: 35.6044 },
      last_used_at: '2026-12-10T08:00:00+02:00',
      trip_id: 'never kept',
    };
    expect(parseRecentPins([recent, older])).toEqual([
      { label: 'Jounieh – Kaslik', point: recent.point, lastUsedAt: recent.last_used_at },
      { label: 'Zouk Mosbeh', point: older.point, lastUsedAt: '2026-12-10T08:00:00+02:00' },
    ]);
  });

  it('accepts none, and up to three (05 M17), and refuses four', () => {
    expect(parseRecentPins([])).toEqual([]);
    expect(parseRecentPins([recent, recent, recent])).toHaveLength(3);
    expect(parseRecentPins([recent, recent, recent, recent])).toBeNull();
  });

  it('is null as a whole when one row is malformed', () => {
    expect(parseRecentPins([recent, { ...recent, label: '' }])).toBeNull();
    expect(parseRecentPins([{ ...recent, label: 'x'.repeat(121) }])).toBeNull();
    expect(parseRecentPins([{ ...recent, point: { lat: 95, lng: 35.6 } }])).toBeNull();
    expect(parseRecentPins([{ ...recent, point: { lat: 33.9, lng: -181 } }])).toBeNull();
    expect(parseRecentPins([{ ...recent, point: undefined }])).toBeNull();
    expect(parseRecentPins([{ ...recent, last_used_at: 'yesterday' }])).toBeNull();
    expect(parseRecentPins([{ ...recent, last_used_at: '2026-12-16T07:20:00' }])).toBeNull();
    expect(parseRecentPins([{ ...recent, last_used_at: null }])).toBeNull();
  });

  it('is null for anything but an array', () => {
    for (const answer of [null, undefined, recent, 'x', 3]) {
      expect(parseRecentPins(answer)).toBeNull();
    }
  });
});
