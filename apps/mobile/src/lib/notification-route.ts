// Which screen a tap on a notification opens: design 05 §11's table, for the member types of 03 §3.20's
// catalogue. `type` and `ids` are untrusted (a push's `data`, an inbox row's `type` and `ctx`):
// - a type of the table whose id is missing, or is not a lower-case UUID v4, is `invalid`;
// - a type outside the table (a staff event, a type a newer server sends) opens the inbox, where every
//   notification has its row (05 M43);
// - the answer holds a route and its ids only, never the type or anything else of the input.
// 05 §2 places this table in `packages/domain`; that package does not exist yet, and the app is its only
// reader, so it lives beside `links.ts` for now.
import { isLinkId, type LinkResult, type LinkRoute } from './links';

/** The route of one type, from the notification's ids; null when it cannot be told. */
type Target = (id: (name: string) => string | null) => LinkRoute | null;

const fixed =
  (route: LinkRoute): Target =>
  () =>
    route;

const withId =
  (name: string, to: (id: string) => LinkRoute): Target =>
  (id) => {
    const value = id(name);
    return value === null ? null : to(value);
  };

const trip = withId('trip_id', (tripId) => ({ pathname: '/trip/[tripId]', params: { tripId } }));
const day = withId('trip_id', (tripId) => ({ pathname: '/trip/[tripId]/day', params: { tripId } }));
const changes = withId('trip_id', (tripId) => ({
  pathname: '/trip/[tripId]/changes',
  params: { tripId },
}));
const wrapUp = withId('trip_id', (tripId) => ({
  pathname: '/trip/[tripId]/wrap-up',
  params: { tripId },
}));
const request = withId('request_id', (requestId) => ({
  pathname: '/request/[requestId]',
  params: { requestId },
}));
const series = withId('series_id', (id) => ({ pathname: '/series/[id]', params: { id } }));
const seat = withId('series_booking_id', (id) => ({
  pathname: '/series-booking/[id]',
  params: { id },
}));
const history = fixed({ pathname: '/requests', params: { box: 'history' } });
const inbox = fixed({ pathname: '/notifications' });
const restricted = fixed({ pathname: '/restricted' });
const reports = fixed({ pathname: '/profile/reports' });
// 05 §11 gives `/wallet/…` for every wallet type and no id name: the wallet's own page until X6 is built.
const wallet = fixed({ pathname: '/wallet' });

// 05 §11 names one route per side and no way to tell the side: the passenger's notification carries the
// weekly seat's id, the driver's the series' id, and one that carries both is refused.
const seatOrSeries: Target = (id) => {
  const asPassenger = seat(id);
  const asDriver = series(id);
  return asPassenger !== null && asDriver !== null ? null : (asPassenger ?? asDriver);
};

// 05 §11, row by row.
const TABLE: ReadonlyMap<string, Target> = new Map<string, Target>([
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
  ['series_booking.ended', seatOrSeries],
  ['reminder.t60', day],
  ['reminder.t15', day],
  [
    'message.new',
    withId('conversation_id', (conversationId) => ({
      pathname: '/chat/[conversationId]',
      params: { conversationId },
    })),
  ],
  ['noshow.marked', wrapUp],
  ['driver_no_show.reported', wrapUp],
  ['arrival.recorded', wrapUp],
  ['contest.opened', wrapUp],
  ['contest.resolved', wrapUp],
  // 05 §11 gives `/notifications` / `/restricted` for the four: the two that restrict the account open M09.
  ['moderation.warned', inbox],
  ['moderation.lifted', inbox],
  ['moderation.suspended', restricted],
  ['moderation.banned', restricted],
  ['content.removed', inbox],
  ['report.received', reports],
  ['report.closed', reports],
  ['export.ready', fixed({ pathname: '/privacy/export' })],
  ['live.started', day],
  ['late_arrival.marked', wrapUp],
  ['vehicle.review_decided', fixed({ pathname: '/profile/vehicles' })],
  [
    'rating.requested',
    withId('booking_id', (bookingId) => ({ pathname: '/rate/[bookingId]', params: { bookingId } })),
  ],
  ['rating.revealed', fixed({ pathname: '/profile/ratings' })],
  ['wallet.topup_completed', wallet],
  ['wallet.topup_failed', wallet],
  ['wallet.hold_created', wallet],
  ['wallet.released', wallet],
  ['wallet.refunded', wallet],
  ['wallet.release_blocked', wallet],
  ['wallet.withdrawal_completed', wallet],
  ['wallet.withdrawal_failed', wallet],
  ['wallet.disabled', wallet],
  [
    'saved_search.match',
    withId('saved_search_id', (saved) => ({ pathname: '/find/results', params: { saved } })),
  ],
]);

/** The member types that have a route of their own (03 §3.20, 05 §11). */
export const NOTIFICATION_TYPES: readonly string[] = [...TABLE.keys()];

/** Never throws. `type` is the notification's type; `ids` holds its ids by name (`trip_id`, …). */
export function notificationRoute(type: unknown, ids: unknown): LinkResult {
  if (typeof type !== 'string') return { kind: 'invalid' };
  const target = TABLE.get(type);
  if (target === undefined) return { kind: 'route', route: { pathname: '/notifications' } };

  const route = target((name) => {
    if (typeof ids !== 'object' || ids === null || !Object.hasOwn(ids, name)) return null;
    const value: unknown = (ids as Record<string, unknown>)[name];
    return isLinkId(value) ? value : null;
  });
  return route === null ? { kind: 'invalid' } : { kind: 'route', route };
}
