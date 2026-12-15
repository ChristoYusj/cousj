// What M20 sends (03 §4.2; B28, B29): a one-off draft becomes publish_trip's one-off input with its two
// instants; a weekly draft (05 M16's "Every week", S0-101) becomes the weekly input, its one weekday the chosen
// day's, its first day that day, the times as the driver typed them, and no one-off instant.
import { initialPublishForm, type PublishForm } from '../form';
import { tripInput, weeklyTripInput } from '../publish-server';

const NOW = new Date('2026-12-15T06:00:00Z');
const form = (patch: Partial<PublishForm> = {}): PublishForm => ({
  ...initialPublishForm(NOW, 'cst'),
  place: { label: 'Zouk Mosbeh', lat: 33.95123, lng: 35.62456 },
  day: '2026-12-16',
  leaveAt: '07:30',
  arriveBy: '07:55',
  ...patch,
});

describe('tripInput (a one-off trip)', () => {
  it('is null for a weekly draft, which weeklyTripInput sends', () => {
    expect(tripInput(form({ weekly: true }), 'q1', 'k1')).toBeNull();
    expect(tripInput(form(), 'q1', 'k1')?.departureAt).toEqual(new Date('2026-12-16T05:30:00Z'));
  });
});

describe('weeklyTripInput (B29)', () => {
  it("repeats the chosen day's weekday from that day, with the typed times", () => {
    expect(weeklyTripInput(form({ weekly: true }), 'q1', 'k1')).toEqual({
      direction: 'to_campus',
      campusId: 'cst',
      pin: { lat: 33.95123, lng: 35.62456, label: 'Zouk Mosbeh' },
      repeat: { weekday: 3, startsOn: '2026-12-16', leaveAt: '07:30', arriveBy: '07:55' },
      seats: 3,
      routeQuoteId: 'q1',
      clientRequestId: 'k1',
    });
  });

  it('has no promise from the campus', () => {
    const from = weeklyTripInput(
      form({ weekly: true, direction: 'from_campus', arriveBy: '08:00' }),
      'q1',
      'k1',
    );
    expect(from?.repeat).toEqual({
      weekday: 3,
      startsOn: '2026-12-16',
      leaveAt: '07:30',
      arriveBy: null,
    });
  });

  it('is null for a one-off draft or one missing a part', () => {
    expect(weeklyTripInput(form(), 'q1', 'k1')).toBeNull();
    expect(weeklyTripInput(form({ weekly: true, leaveAt: null }), 'q1', 'k1')).toBeNull();
    expect(weeklyTripInput(form({ weekly: true, arriveBy: null }), 'q1', 'k1')).toBeNull();
    expect(weeklyTripInput(form({ weekly: true, place: null }), 'q1', 'k1')).toBeNull();
  });
});
