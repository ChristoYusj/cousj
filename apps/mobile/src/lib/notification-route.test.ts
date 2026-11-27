// Which screen a tap on a notification opens (design 05 §11's table; the types are 03 §3.20's catalogue).
// Every id is fictitious.
import type { LinkResult, LinkRoute } from './links';
import { NOTIFICATION_TYPES, notificationRoute } from './notification-route';

const TRIP = '20000000-0000-4000-8000-000000000001';
const REQUEST = '20000000-0000-4000-8000-000000000002';
const SERIES = '20000000-0000-4000-8000-000000000003';
const SEAT = '20000000-0000-4000-8000-000000000004';
const CHAT = '20000000-0000-4000-8000-000000000005';
const BOOKING = '20000000-0000-4000-8000-000000000006';
const SAVED = '20000000-0000-4000-8000-000000000007';

const IDS = {
  trip_id: TRIP,
  request_id: REQUEST,
  series_id: SERIES,
  conversation_id: CHAT,
  booking_id: BOOKING,
  saved_search_id: SAVED,
};

const trip: LinkRoute = { pathname: '/trip/[tripId]', params: { tripId: TRIP } };
const day: LinkRoute = { pathname: '/trip/[tripId]/day', params: { tripId: TRIP } };
const changes: LinkRoute = { pathname: '/trip/[tripId]/changes', params: { tripId: TRIP } };
const wrapUp: LinkRoute = { pathname: '/trip/[tripId]/wrap-up', params: { tripId: TRIP } };
const request: LinkRoute = { pathname: '/request/[requestId]', params: { requestId: REQUEST } };
const history: LinkRoute = { pathname: '/requests', params: { box: 'history' } };
const series: LinkRoute = { pathname: '/series/[id]', params: { id: SERIES } };
const inbox: LinkRoute = { pathname: '/notifications' };
const wallet: LinkRoute = { pathname: '/wallet' };
const reports: LinkRoute = { pathname: '/profile/reports' };

const table: [type: string, route: LinkRoute][] = [
  ['request.created', request],
  ['request.accepted', trip],
  ['request.declined', trip],
  ['request.expired', history],
  ['request.cancelled', history],
  ['request.withdrawn', history],
  ['request.auto_withdrawn', history],
  ['request.needs_funds', request],
  ['invite.created', request],
  ['invite.accepted', trip],
  ['invite.declined', trip],
  ['invite.expired', trip],
  ['trip.edited', changes],
  ['trip.route_changed', changes],
  ['trip.cancelled', trip],
  ['trip.security_cancelled', trip],
  ['trip.started', day],
  ['driver.at_pickup', day],
  ['trip.materialised', series],
  ['trip.holiday_prompt', series],
  ['series.holiday_skipped', series],
  ['series.conflict_skipped', series],
  ['booking.cancelled_by_passenger', trip],
  ['booking.removed_by_driver', trip],
  ['booking.renewed', trip],
  ['booking.renewal_needs_funds', trip],
  ['series_booking.ended', series],
  ['reminder.t60', day],
  ['reminder.t15', day],
  ['message.new', { pathname: '/chat/[conversationId]', params: { conversationId: CHAT } }],
  ['noshow.marked', wrapUp],
  ['driver_no_show.reported', wrapUp],
  ['arrival.recorded', wrapUp],
  ['contest.opened', wrapUp],
  ['contest.resolved', wrapUp],
  ['moderation.warned', inbox],
  ['moderation.lifted', inbox],
  ['moderation.suspended', { pathname: '/restricted' }],
  ['moderation.banned', { pathname: '/restricted' }],
  ['content.removed', inbox],
  ['report.received', reports],
  ['report.closed', reports],
  ['export.ready', { pathname: '/privacy/export' }],
  ['live.started', day],
  ['late_arrival.marked', wrapUp],
  ['vehicle.review_decided', { pathname: '/profile/vehicles' }],
  ['rating.requested', { pathname: '/rate/[bookingId]', params: { bookingId: BOOKING } }],
  ['rating.revealed', { pathname: '/profile/ratings' }],
  ['wallet.topup_completed', wallet],
  ['wallet.topup_failed', wallet],
  ['wallet.hold_created', wallet],
  ['wallet.released', wallet],
  ['wallet.refunded', wallet],
  ['wallet.release_blocked', wallet],
  ['wallet.withdrawal_completed', wallet],
  ['wallet.withdrawal_failed', wallet],
  ['wallet.disabled', wallet],
  ['saved_search.match', { pathname: '/find/results', params: { saved: SAVED } }],
];

const ok = (route: LinkRoute): LinkResult => ({ kind: 'route', route });

describe('notificationRoute', () => {
  it.each(table)('%s opens its screen', (type, route) => {
    expect(notificationRoute(type, IDS)).toStrictEqual(ok(route));
  });

  it('covers the 58 member types of 03 §3.20 and 05 §11, and no other', () => {
    expect([...NOTIFICATION_TYPES].sort()).toStrictEqual(table.map(([type]) => type).sort());
    expect(NOTIFICATION_TYPES).toHaveLength(58);
  });

  it('series_booking.ended opens the weekly seat for the passenger, who gets its id alone', () => {
    expect(notificationRoute('series_booking.ended', { series_booking_id: SEAT })).toStrictEqual(
      ok({ pathname: '/series-booking/[id]', params: { id: SEAT } }),
    );
  });

  it('series_booking.ended with both ids does not guess the side', () => {
    const both = { series_booking_id: SEAT, series_id: SERIES };
    expect(notificationRoute('series_booking.ended', both)).toStrictEqual({ kind: 'invalid' });
  });

  it.each([
    'staff.report_new',
    'staff.wallet_invariants_red',
    'trip.renamed_later',
    '',
    'toString',
    '__proto__',
    'constructor',
  ])('the type "%s" is not in the table and opens the inbox', (type) => {
    expect(notificationRoute(type, IDS)).toStrictEqual(ok(inbox));
  });

  it.each<[string, unknown]>([
    ['no ids', undefined],
    ['null for the ids', null],
    ['a string for the ids', TRIP],
    ['another id only', { request_id: REQUEST }],
    ['an id that is no uuid', { trip_id: '1' }],
    ['an app path for an id', { trip_id: `${TRIP}/../../wallet` }],
    ['an id in capitals', { trip_id: TRIP.replace('2', 'A') }],
    ['a number for an id', { trip_id: 1 }],
    ['an id in a list', { trip_id: [TRIP] }],
  ])('a type that needs the trip id is invalid with %s', (_title, ids) => {
    expect(notificationRoute('trip.cancelled', ids)).toStrictEqual({ kind: 'invalid' });
  });

  it('reads an id only from the object itself, not from its prototype', () => {
    const inherited: unknown = Object.create({ trip_id: TRIP });
    expect(notificationRoute('trip.cancelled', inherited)).toStrictEqual({ kind: 'invalid' });
  });

  it.each<[string, unknown]>([
    ['a number', 7],
    ['null', null],
    ['a list', ['trip.cancelled']],
  ])('a type that is %s is invalid', (_title, type) => {
    expect(notificationRoute(type, IDS)).toStrictEqual({ kind: 'invalid' });
  });

  it('a type that needs no id ignores the ids', () => {
    expect(notificationRoute('export.ready', null)).toStrictEqual(
      ok({ pathname: '/privacy/export' }),
    );
  });
});
