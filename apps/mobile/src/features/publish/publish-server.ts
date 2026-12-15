// What the publish pages send to the server (05 M16 to M20; 03 §4.2, §4.3; B28 part 2b): the settings the
// phone checks the times with, the publish_trip input built from the draft, and the quote's port. The phone
// cannot read `trip.publish_min_lead`, `trip.local_time_window` or `trip.max_promise_span` (their visibility is
// `staff`, 02 §5.3), so it mirrors their defaults and the server checks again (decisions log, B28 part 3).
// trip-quote's client arrives with B15's Edge Function (packages/api-client's quotePublish, another lane):
// until it lands, the quote answers `unknown`, so the drive time stays hidden and Publish shows an error,
// and the route passes the real call the day it lands.
import type { PublishTripInput, PublishWeeklyTripInput, RpcResult } from '@cousj/api-client';
import type { PublishRules } from './draft';
import type { PublishForm } from './form';
import type { PublishQuote, PublishQuoter } from './quote';
import { beirutInstant, isoWeekday } from './when';

/** 03 §1.6's defaults of the publish settings. */
export const DEFAULT_PUBLISH_RULES: PublishRules = {
  minLeadMinutes: 30,
  localTimeWindow: { start: '05:00', end: '22:59' },
  maxPromiseSpanHours: 3,
};

const NO_QUOTE: RpcResult<PublishQuote> = {
  data: null,
  error: { code: 'unknown', params: {}, hint: null },
};

/** The quote's port until trip-quote's client lands: no quote. */
export const publishQuoter: PublishQuoter = () => Promise.resolve(NO_QUOTE);

/** publish_trip's one-off input for a complete draft, with the quote and the key; null while a part is missing. */
export function tripInput(
  form: PublishForm,
  quoteId: string,
  clientRequestId: string,
): PublishTripInput | null {
  const { campusId, place, leaveAt, arriveBy, direction, day } = form;
  if (form.weekly || campusId === null || place === null || leaveAt === null) return null;
  const toCampus = direction === 'to_campus';
  if (toCampus && arriveBy === null) return null;
  return {
    direction,
    campusId,
    pin: { lat: place.lat, lng: place.lng, label: place.label },
    departureAt: beirutInstant(day, leaveAt),
    latestArrivalAt: toCampus && arriveBy !== null ? beirutInstant(day, arriveBy) : null,
    seats: form.seats,
    routeQuoteId: quoteId,
    clientRequestId,
  };
}

/**
 * publish_trip's weekly input (B29): the chosen day's weekday from that day, at the times typed; null for a
 * one-off draft or while a part is missing.
 */
export function weeklyTripInput(
  form: PublishForm,
  quoteId: string,
  clientRequestId: string,
): PublishWeeklyTripInput | null {
  const { campusId, place, leaveAt, arriveBy, direction, day } = form;
  if (!form.weekly || campusId === null || place === null || leaveAt === null) return null;
  const toCampus = direction === 'to_campus';
  if (toCampus && arriveBy === null) return null;
  return {
    direction,
    campusId,
    pin: { lat: place.lat, lng: place.lng, label: place.label },
    repeat: {
      weekday: isoWeekday(day),
      startsOn: day,
      leaveAt,
      arriveBy: toCampus ? arriveBy : null,
    },
    seats: form.seats,
    routeQuoteId: quoteId,
    clientRequestId,
  };
}
