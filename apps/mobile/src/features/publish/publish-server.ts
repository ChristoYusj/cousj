// What the publish pages send to the server (05 M16 to M20; 03 §4.2, §4.3; B28 part 2b): the settings the
// phone checks the times with, the publish_trip input built from the draft, and the quote's port. The phone
// cannot read `trip.publish_min_lead`, `trip.local_time_window` or `trip.max_promise_span` (their visibility is
// `staff`, 02 §5.3), so it mirrors their defaults and the server checks again (decisions log, B28 part 3).
// The quote's port is B15's `quotePublish` (trip-quote, mode `publish`) through the app's one Supabase client, under
// the caller's abort signal: it sends the campus, the direction, the point and the departure, never a price
// (extra 3). The server needs a departure, so before one is chosen no call is made and the answer is
// `invalid_input` (the drive time stays hidden); a refusal or a fault passes through unchanged.
import { quotePublish, type PublishTripInput, type RpcResult } from '@cousj/api-client';
import { getSupabase } from '../../lib/supabase';
import type { PublishRules } from './draft';
import type { PublishForm } from './form';
import type { PublishQuote, PublishQuoter } from './quote';
import { beirutInstant } from './when';

/** 03 §1.6's defaults of the publish settings. */
export const DEFAULT_PUBLISH_RULES: PublishRules = {
  minLeadMinutes: 30,
  localTimeWindow: { start: '05:00', end: '22:59' },
  maxPromiseSpanHours: 3,
};

const NO_DEPARTURE: RpcResult<PublishQuote> = {
  data: null,
  error: { code: 'invalid_input', params: {}, hint: null },
};

/** The quote's port: B15's quotePublish for the request, mapped to what M16 to M20 need. */
export const publishQuoter: PublishQuoter = async (request, signal) => {
  const { departureAt } = request;
  if (departureAt === null) return NO_DEPARTURE;
  const result = await quotePublish(
    getSupabase(),
    { campusId: request.campusId, direction: request.direction, point: request.point, departureAt },
    signal,
  );
  if (result.error !== null) return result;
  const { quoteId, durationS, expiresAt, route } = result.data;
  return { data: { quoteId, durationS, expiresAt, route }, error: null };
};

/** publish_trip's input for a complete draft, with the quote and the key; null while a part is missing. */
export function tripInput(
  form: PublishForm,
  quoteId: string,
  clientRequestId: string,
): PublishTripInput | null {
  const { campusId, place, leaveAt, arriveBy, direction, day } = form;
  if (campusId === null || place === null || leaveAt === null) return null;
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
