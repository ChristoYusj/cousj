// quotePublish (B15; 04): one call to the trip-quote Edge Function in mode `publish`, under the caller's abort
// signal; quoteInsert (B15 part 5b, for B33's M29): the same call in mode `insert`, the driver's quote for one
// pending request on their trip. The answer is parsed with @cousj/schemas. functions-js resolves and never rejects: a non-2xx comes
// back as an error with the unread Response, a network fault or an abort as an error without one (status 0:
// `network`, or `timeout` when the signal aborted). The function's error body has a PostgREST RPC error's
// shape, so it goes through the same parser (new codes pin_off_road and route_too_short).
import {
  parseInsertQuote,
  parsePublishQuote,
  type InsertQuote,
  type PublishQuote,
} from '@cousj/schemas';
import { settle, type RpcResult } from './first-run-reads.ts';

export type { InsertQuote, PublishQuote };

/** The caller rounds the pin before it is sent. */
export interface PublishQuoteInput {
  campusId: string;
  direction: 'to_campus' | 'from_campus';
  point: { lat: number; lng: number };
  departureAt: Date;
}

/** The part of a SupabaseClient quotePublish uses. */
export interface TripQuoteClient {
  functions: {
    invoke(
      name: 'trip-quote',
      options: { body: Record<string, unknown>; signal: AbortSignal },
    ): Promise<{ data: unknown; error: unknown; response?: Response }>;
  };
}

/** The error body: JSON when it is, else `{ message: <text> }` so a block page is told apart. */
async function bodyOf(response: Response): Promise<unknown> {
  let text: string;
  try {
    text = await response.text();
  } catch {
    return { message: '' };
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return { message: text };
  }
}

/**
 * The route quote for a trip to publish. Throws a RangeError when `departureAt` is an invalid Date (a
 * programming error: the screen holds a valid time); every other fault comes back as the result's error.
 */
export async function quotePublish(
  client: TripQuoteClient,
  input: PublishQuoteInput,
  signal: AbortSignal,
): Promise<RpcResult<PublishQuote>> {
  return invokeQuote(
    client,
    {
      mode: 'publish',
      campus_id: input.campusId,
      direction: input.direction,
      point: { lat: input.point.lat, lng: input.point.lng },
      departure_at: input.departureAt.toISOString(),
    },
    signal,
    parsePublishQuote,
  );
}

/**
 * The driver's quote for accepting one pending request (03 §4.3 insert): the server reads the trip, its stops
 * and the requester's pin itself, so the request id is all the app sends. A caller who is not the trip's
 * driver gets the request's `not_found`.
 */
export async function quoteInsert(
  client: TripQuoteClient,
  requestId: string,
  signal: AbortSignal,
): Promise<RpcResult<InsertQuote>> {
  return invokeQuote(client, { mode: 'insert', request_id: requestId }, signal, parseInsertQuote);
}

/** One call to trip-quote, its answer or error settled as an RPC's (the header). */
async function invokeQuote<T>(
  client: TripQuoteClient,
  body: Record<string, unknown>,
  signal: AbortSignal,
  parse: (answer: unknown) => T | null,
): Promise<RpcResult<T>> {
  const { data, error, response } = await client.functions.invoke('trip-quote', { body, signal });
  if (error !== null && error !== undefined) {
    if (response === undefined) return settle({ data: null, error, status: 0 }, signal, parse);
    return settle(
      { data: null, error: await bodyOf(response), status: response.status },
      signal,
      parse,
    );
  }
  // functions-js hands a body that is not JSON over as text: at 2xx that is a filter's page (05 §4.4).
  if (typeof data === 'string') {
    return settle({ data: null, error: { message: data }, status: 200 }, signal, parse);
  }
  return settle({ data, error: null, status: 200 }, signal, parse);
}
