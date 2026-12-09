// TabSpec (05 §3.3, 07 §5.7 and §5.12, S0-62; ADR 0011): the one table both tab bars are drawn from, and
// its pure rules: the badge's text (nothing at 0, "9+" above 9) and the tab's accessible label, read once
// with its count ("Requests, 2 to answer").
import en from '@cousj/i18n/en.json';
import type { TFunction } from 'i18next';
import { createI18n } from '../lib/i18n';
import {
  NO_COUNTS,
  TABS,
  badgeText,
  tabAccessibilityLabel,
  tabCount,
  tabGlyphs,
  tabTestID,
} from './tab-spec';

let t: TFunction;

beforeAll(async () => {
  t = (await createI18n(en)).t;
});

const tab = (name: string) => {
  const found = TABS.find((each) => each.name === name);
  if (found === undefined) throw new Error(`no tab ${name}`);
  return found;
};

describe('TABS: the five tabs of 05 §3.3, in order', () => {
  it('are Home, Trips, Requests, Chats and Profile, labelled from the catalogue', () => {
    expect(TABS.map((each) => each.name)).toEqual([
      'index',
      'trips',
      'requests',
      'chats',
      'profile',
    ]);
    expect(TABS.map((each) => t(each.label))).toEqual([
      'Home',
      'Trips',
      'Requests',
      'Chats',
      'Profile',
    ]);
  });

  it('take the outline glyph of 07 §4 and the filled one when selected', () => {
    expect(TABS.map((each) => tabGlyphs(each))).toEqual([
      { outline: 'home-outline', filled: 'home' },
      { outline: 'calendar-outline', filled: 'calendar' },
      { outline: 'inbox-outline', filled: 'inbox' },
      { outline: 'message-text-outline', filled: 'message-text' },
      { outline: 'account-circle-outline', filled: 'account-circle' },
    ]);
  });
});

describe('tabTestID: the <screen>.<element> form of 05 §4.8', () => {
  it('names each tab by its name, not its route file', () => {
    expect(TABS.map((each) => tabTestID(each))).toEqual([
      'tabs.home',
      'tabs.trips',
      'tabs.requests',
      'tabs.chats',
      'tabs.profile',
    ]);
  });
});

describe('tabCount: only Trips, Requests and Chats have a count', () => {
  const counts = { trips: 1, requests: 2, chats: 3 };

  it('reads the tab’s own count', () => {
    expect(TABS.map((each) => tabCount(each.name, counts))).toEqual([0, 1, 2, 3, 0]);
  });

  it('is 0 with no counts yet, and never below 0', () => {
    expect(TABS.map((each) => tabCount(each.name, NO_COUNTS))).toEqual([0, 0, 0, 0, 0]);
    expect(tabCount('requests', { ...counts, requests: -4 })).toBe(0);
  });
});

describe('badgeText (07 §5.7): the number, "9+" at most, nothing at 0', () => {
  it.each([
    [0, undefined],
    [1, '1'],
    [9, '9'],
    [10, '9+'],
    [42, '9+'],
  ])('shows %d as %p', (count, shown) => {
    expect(badgeText(count, t)).toBe(shown);
  });
});

describe('tabAccessibilityLabel (05 §3.3): the tab read once, with its count', () => {
  it('reads the count with the tab, the real number above 9', () => {
    expect(tabAccessibilityLabel(tab('requests'), 2, t)).toBe('Requests, 2 to answer');
    expect(tabAccessibilityLabel(tab('requests'), 12, t)).toBe('Requests, 12 to answer');
    expect(tabAccessibilityLabel(tab('trips'), 1, t)).toBe('Trips, 1 to review');
    expect(tabAccessibilityLabel(tab('chats'), 3, t)).toBe('Chats, 3 unread');
  });

  it('is the label alone at 0 and on a tab with no badge', () => {
    expect(tabAccessibilityLabel(tab('requests'), 0, t)).toBe('Requests');
    expect(tabAccessibilityLabel(tab('index'), 5, t)).toBe('Home');
    expect(tabAccessibilityLabel(tab('profile'), 0, t)).toBe('Profile');
  });
});
