// The quick replies of 05 §13.4: a code shared with the server, a set per side of the ride, and words the
// recipient's app writes for the sender's side ("I'm at the pickup point" from the driver).
import en from '@cousj/i18n/en.json';
import { quickReplyKey, quickReplySet } from '../quick-replies';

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
