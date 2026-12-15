// list_my_consents()'s answer (B43 part a; 05 M59; 08 §20.8): the caller's consents, one entry per purpose in
// the page's order, each with the latest row's state, version and time and the purpose's current version. A
// malformed answer is null, never a partial list.
import { describe, expect, it } from 'vitest';
import { parseConsents } from './consents.ts';

const charter = {
  purpose: 'charter',
  state: 'granted',
  version: 'charter@v1',
  at: '2026-12-01T08:00:00+00:00',
  current_version: 'charter@v2',
  up_to_date: false,
};
const pins = {
  purpose: 'location_pin',
  state: 'none',
  version: null,
  at: null,
  current_version: 'location_pin@v1',
  up_to_date: false,
};

describe('parseConsents', () => {
  it('reads each entry, keeping the server order', () => {
    expect(parseConsents([charter, pins])).toEqual([
      {
        purpose: 'charter',
        state: 'granted',
        version: 'charter@v1',
        at: '2026-12-01T08:00:00+00:00',
        currentVersion: 'charter@v2',
        upToDate: false,
      },
      {
        purpose: 'location_pin',
        state: 'none',
        version: null,
        at: null,
        currentVersion: 'location_pin@v1',
        upToDate: false,
      },
    ]);
    expect(parseConsents([])).toEqual([]);
  });

  it('keeps a current version that is null (no text published yet)', () => {
    expect(
      parseConsents([{ ...pins, purpose: 'wallet_terms', current_version: null }])?.[0],
    ).toMatchObject({ purpose: 'wallet_terms', currentVersion: null });
  });

  it('refuses an unknown purpose or state, a missing field, a bad time or a repeated purpose', () => {
    expect(parseConsents([{ ...charter, purpose: 'terms' }])).toBeNull();
    expect(parseConsents([{ ...charter, state: 'given' }])).toBeNull();
    const partial: Record<string, unknown> = { ...charter };
    delete partial['up_to_date'];
    expect(parseConsents([partial])).toBeNull();
    expect(parseConsents([{ ...charter, at: 'yesterday' }])).toBeNull();
    expect(parseConsents([charter, charter])).toBeNull();
    expect(parseConsents({ charter })).toBeNull();
    expect(parseConsents(null)).toBeNull();
  });

  it('refuses a granted or withdrawn entry with no version or time, and a none entry with one', () => {
    expect(parseConsents([{ ...charter, version: null }])).toBeNull();
    expect(parseConsents([{ ...charter, at: null }])).toBeNull();
    expect(parseConsents([{ ...pins, version: 'location_pin@v1' }])).toBeNull();
  });

  // Review round 1: up_to_date holds only for a grant of the current version, as the server computes it.
  it('refuses up_to_date on anything but a grant of the current version', () => {
    expect(parseConsents([{ ...pins, up_to_date: true }])).toBeNull();
    expect(
      parseConsents([
        { ...charter, state: 'withdrawn', current_version: 'charter@v1', up_to_date: true },
      ]),
    ).toBeNull();
    expect(parseConsents([{ ...charter, up_to_date: true }])).toBeNull();
    expect(parseConsents([{ ...charter, current_version: null, up_to_date: true }])).toBeNull();
    expect(
      parseConsents([{ ...charter, current_version: 'charter@v1', up_to_date: true }])?.[0]
        ?.upToDate,
    ).toBe(true);
  });
});
