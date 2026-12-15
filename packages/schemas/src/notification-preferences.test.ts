// B93 (X7-4; 05 M65, §4.5): the six push switches get_ and set_notification_preferences answer with, and the
// member feature flags the app reads from app_settings after sign-in. A malformed answer is null; a flag is on
// only when its value is exactly true.
import { describe, expect, it } from 'vitest';
import { parseMemberFlags, parseNotificationPreferences } from '../index.ts';

const answer = {
  requests: true,
  trip_changes: false,
  reminders: true,
  messages: false,
  saved_rides: true,
  wallet: true,
};

describe('parseNotificationPreferences', () => {
  it('maps the six switches to camel case', () => {
    expect(parseNotificationPreferences(answer)).toEqual({
      requests: true,
      tripChanges: false,
      reminders: true,
      messages: false,
      savedRides: true,
      wallet: true,
    });
  });

  it('is null when a switch is missing or not a boolean, or the answer is not an object', () => {
    const missing: Partial<typeof answer> = { ...answer };
    delete missing.wallet;
    for (const bad of [
      null,
      [],
      'on',
      missing,
      { ...answer, messages: 'false' },
      { ...answer, reminders: null },
    ]) {
      expect(parseNotificationPreferences(bad)).toBeNull();
    }
  });
});

describe('parseMemberFlags', () => {
  it('turns the features.* rows into names, on only for the value true', () => {
    expect(
      parseMemberFlags([
        { key: 'features.notification_preferences', value: true },
        { key: 'features.saved_searches', value: false },
        { key: 'features.group_chat', value: 'true' },
        { key: 'features.place_search', value: 1 },
      ]),
    ).toEqual({
      notification_preferences: true,
      saved_searches: false,
      group_chat: false,
      place_search: false,
    });
  });

  it('answers undefined for a name the rows lack, an Object member name included', () => {
    const flags = parseMemberFlags([{ key: 'features.wallet', value: true }]);
    expect(Object.getPrototypeOf(flags)).toBeNull();
    expect('constructor' in (flags ?? {})).toBe(false);
    expect(flags?.['wallet']).toBe(true);
  });

  it('keeps no row that is not a feature flag', () => {
    expect(parseMemberFlags([{ key: 'urgence.numbers', value: true }])).toEqual({});
    expect(parseMemberFlags([])).toEqual({});
  });

  it('is null when the answer is not a list of key and value rows', () => {
    for (const bad of [null, {}, 'rows', [{ value: true }], [{ key: 3, value: true }], [null]]) {
      expect(parseMemberFlags(bad)).toBeNull();
    }
  });
});
