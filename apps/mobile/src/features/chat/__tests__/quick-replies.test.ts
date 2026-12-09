// The quick replies of 05 §13.4: a code shared with the server, a set per side of the ride, and words the
// recipient's app writes for the sender's side ("I'm at the pickup point" from the driver).
import en from '@cousj/i18n/en.json';
import { quickRepliesOpen, quickReplyKey, quickReplySet } from '../quick-replies';

const catalogue: Record<string, string> = en;

describe('quick replies (05 §13.4)', () => {
  it("gives the passenger's set, in the board's order", () => {
    expect(quickReplySet('passenger')).toEqual([
      'at_pickup',
      'running_5_late',
      'on_my_way',
      'running_10_late',
      'boarded',
      'cant_find_you',
    ]);
  });

  it("gives the driver's set, without I'm in the car", () => {
    expect(quickReplySet('driver')).toEqual([
      'at_pickup',
      'running_5_late',
      'on_my_way',
      'running_10_late',
      'cant_find_you',
    ]);
  });

  it("writes the driver's at_pickup in the driver's words", () => {
    expect(quickReplyKey('at_pickup', 'driver')).toBe('chat.quickReply.at_pickup.driver');
    expect(quickReplyKey('at_pickup', 'passenger')).toBe('chat.quickReply.at_pickup');
    expect(quickReplyKey('on_my_way', 'driver')).toBe('chat.quickReply.on_my_way');
  });

  it('has English words for every code of both sets', () => {
    const missing = (['passenger', 'driver'] as const).flatMap((side) =>
      quickReplySet(side)
        .map((code) => quickReplyKey(code, side))
        .filter((key) => catalogue[key] === undefined),
    );
    expect(missing).toEqual([]);
  });
});

// B35, the conversation screen: the chips show only on trip day, from T−60 until arrival (05 M42, S0-120 Q2).
describe('quickRepliesOpen (05 M42, S0-120)', () => {
  const departureAt = new Date('2026-10-12T04:30:00Z'); // Mon 12 Oct, 07:30 in Beirut
  const at = (iso: string) => new Date(iso);

  it('is closed before T−60', () => {
    expect(quickRepliesOpen({ departureAt, arrived: false, now: at('2026-10-12T03:29:59Z') })).toBe(
      false,
    );
  });

  it('opens at T−60 exactly', () => {
    expect(quickRepliesOpen({ departureAt, arrived: false, now: at('2026-10-12T03:30:00Z') })).toBe(
      true,
    );
  });

  it('stays open after departure until the arrival', () => {
    expect(quickRepliesOpen({ departureAt, arrived: false, now: at('2026-10-12T05:10:00Z') })).toBe(
      true,
    );
  });

  it('closes once the ride has arrived', () => {
    expect(quickRepliesOpen({ departureAt, arrived: true, now: at('2026-10-12T05:10:00Z') })).toBe(
      false,
    );
  });
});
