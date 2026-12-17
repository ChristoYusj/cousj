// The driver's live `pos` message (B38a; 04 §5.4, 08 L-1; review 17 Dec L4): the one shape that may go on the
// private live: topic. Anything else, an extra key, free text, an unrounded coordinate, is refused.
import { describe, expect, it } from 'vitest';
import { parseLivePos } from './live-pos.ts';

const eta = { stops: [{ seq: 1, s: 300 }], campus_s: 900, src: 'model' };
const moving = {
  v: 2,
  seq: 4,
  ts: 1_800_000_000_000,
  status: 'moving',
  lat: 33.9012,
  lng: 35.5199,
  acc: 20,
  hdg: 90,
  eta,
};
const starting = { v: 2, seq: 1, ts: 1, status: 'starting', eta: { stops: [], src: 'pace' } };

describe('parseLivePos', () => {
  it('accepts the messages 04 §5.4 describes, and answers a copy', () => {
    for (const pos of [moving, starting, { ...moving, status: 'arrived' }]) {
      const parsed = parseLivePos(pos);
      expect(parsed).toEqual(pos);
      expect(parsed).not.toBe(pos);
    }
  });

  it('accepts a moving message without heading or accuracy, and an eta without campus_s', () => {
    const bare = { ...moving, hdg: undefined, acc: undefined };
    expect(parseLivePos({ ...bare, eta: { stops: [], src: 'traffic' } })).not.toBeNull();
  });

  it.each([null, undefined, [], 'pos', 1, true])('refuses %s', (value) => {
    expect(parseLivePos(value)).toBeNull();
  });

  it.each([
    ['an extra key', { ...moving, speed: 12 }],
    ['an extra key in eta', { ...moving, eta: { ...eta, note: 'hi' } }],
    [
      'an extra key in a stop',
      { ...moving, eta: { ...eta, stops: [{ seq: 1, s: 3, name: 'x' }] } },
    ],
    ['a free text status', { ...moving, status: 'on my way!' }],
    ['a free text key', { ...moving, text: 'hello passengers' }],
    ['the wrong version', { ...moving, v: 1 }],
    ['a missing eta', { ...moving, eta: undefined }],
    ['an unknown eta source', { ...moving, eta: { ...eta, src: 'guess' } }],
    [
      'more than 4 stops',
      { ...moving, eta: { ...eta, stops: [1, 2, 3, 4, 5].map((seq) => ({ seq, s: 60 })) } },
    ],
    ['a negative eta', { ...moving, eta: { ...eta, campus_s: -1 } }],
    ['an eta of a day or more', { ...moving, eta: { ...eta, campus_s: 86_400 } }],
    ['a stop seq of 0', { ...moving, eta: { ...eta, stops: [{ seq: 0, s: 1 }] } }],
    ['a fractional time', { ...moving, ts: 1_800_000_000_000.5 }],
    ['a fractional eta', { ...moving, eta: { ...eta, campus_s: 12.5 } }],
    ['a fractional stop eta', { ...moving, eta: { ...eta, stops: [{ seq: 1, s: 1.5 }] } }],
    [
      'stops with a repeated seq',
      {
        ...moving,
        eta: {
          ...eta,
          stops: [
            { seq: 1, s: 1 },
            { seq: 1, s: 2 },
          ],
        },
      },
    ],
    [
      'stops out of route order',
      {
        ...moving,
        eta: {
          ...eta,
          stops: [
            { seq: 2, s: 1 },
            { seq: 1, s: 2 },
          ],
        },
      },
    ],
    ['a non-integer seq', { ...moving, seq: 1.5 }],
    ['a negative seq', { ...moving, seq: -1 }],
    ['a time that is not finite', { ...moving, ts: Number.NaN }],
    ['a latitude with 5 decimals', { ...moving, lat: 33.90123 }],
    ['a longitude with 5 decimals', { ...moving, lng: 35.51999 }],
    ['a latitude over 90', { ...moving, lat: 90.0001 }],
    ['a longitude over 180', { ...moving, lng: -180.0001 }],
    ['an accuracy not in 10 m steps', { ...moving, acc: 25 }],
    ['an accuracy over 100 m', { ...moving, acc: 110 }],
    ['a heading not in 15° steps', { ...moving, hdg: 91 }],
    ['a heading of 360', { ...moving, hdg: 360 }],
    ['a moving message without a coordinate', { ...moving, lat: undefined }],
    ['a moving message with a latitude only', { ...moving, lng: undefined }],
    ['a coordinate while starting', { ...starting, lat: 33.9, lng: 35.5 }],
    ['an accuracy while starting', { ...starting, acc: 10 }],
    ['a heading while starting', { ...starting, hdg: 15 }],
  ])('refuses %s', (_name, value) => {
    expect(parseLivePos(value)).toBeNull();
  });

  it('refuses a coordinate that is a string or a boolean', () => {
    expect(parseLivePos({ ...moving, lat: '33.9012' })).toBeNull();
    expect(parseLivePos({ ...moving, lng: true })).toBeNull();
  });

  it('keeps nothing of a refused input in its answer', () => {
    expect(JSON.stringify(parseLivePos({ ...moving, text: 'secret' }))).toBe('null');
  });
});
