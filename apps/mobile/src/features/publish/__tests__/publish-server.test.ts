// The publish quote's port (05 M16; 03 §4.3 mode `publish`; B28 part 2b, wired in B28 part 3): publishQuoter sends
// trip-quote only the campus, the direction, the point and the departure (never a price: extra 3), under the
// caller's abort signal, and answers what M16 to M20 need. A refusal or a fault passes through unchanged. Without a
// departure there is nothing to ask: the server needs one, so no call is made. The client is a fake that answers as
// functions-js does.
import { publishQuoter } from '../publish-server';
import type { PublishQuoteRequest } from '../quote';

type Reply = { data: unknown; error: unknown; response?: Response };
type Call = { name: string; body: Record<string, unknown>; signal: AbortSignal };

const mockCalls: Call[] = [];
let mockReply: () => Promise<Reply>;

jest.mock('../../../lib/supabase', () => ({
  getSupabase: () => ({
    functions: {
      invoke: (name: string, options: { body: Record<string, unknown>; signal: AbortSignal }) => {
        mockCalls.push({ name, body: options.body, signal: options.signal });
        return mockReply();
      },
    },
  }),
}));

const CAMPUS = '8f0c1c52-8a57-4d0e-9a52-0d5d3a1f7b22';
const QUOTE_ID = '3f0c1c52-8a57-4d0e-9a52-0d5d3a1f7b11';
const SERVER_ANSWER = {
  quote_id: QUOTE_ID,
  expires_at: '2026-12-20T08:15:00+02:00',
  distance_m: 12345,
  duration_s: 1500,
  arrival_at: '2026-12-20T08:40:00+02:00',
  campus_eta_at: '2026-12-20T08:40:00+02:00',
  estimated: false,
  route: '_p~iF~ps|U',
};
const request = (patch: Partial<PublishQuoteRequest> = {}): PublishQuoteRequest => ({
  campusId: CAMPUS,
  direction: 'to_campus',
  point: { lat: 33.97512, lng: 35.61234 },
  departureAt: new Date('2026-12-20T05:00:00.000Z'),
  ...patch,
});

beforeEach(() => {
  mockCalls.length = 0;
  mockReply = () => Promise.resolve({ data: SERVER_ANSWER, error: null });
});

describe('publishQuoter', () => {
  it('asks trip-quote in mode publish with the points and the time, under the caller signal', async () => {
    const controller = new AbortController();
    await publishQuoter(request(), controller.signal);
    expect(mockCalls).toHaveLength(1);
    expect(mockCalls[0]?.name).toBe('trip-quote');
    expect(mockCalls[0]?.body).toEqual({
      mode: 'publish',
      campus_id: CAMPUS,
      direction: 'to_campus',
      point: { lat: 33.97512, lng: 35.61234 },
      departure_at: '2026-12-20T05:00:00.000Z',
    });
    expect(mockCalls[0]?.signal).toBe(controller.signal);
  });

  it('sends no price and no fuel figure (extra 3)', async () => {
    await publishQuoter(request(), new AbortController().signal);
    const keys = Object.keys(mockCalls[0]?.body ?? {});
    expect(keys.filter((key) => /price|fuel|cost|fare/i.test(key))).toEqual([]);
  });

  it('answers the quote id, the usual drive, the expiry and the route', async () => {
    const result = await publishQuoter(request(), new AbortController().signal);
    expect(result).toEqual({
      data: {
        quoteId: QUOTE_ID,
        durationS: 1500,
        expiresAt: '2026-12-20T08:15:00+02:00',
        route: '_p~iF~ps|U',
      },
      error: null,
    });
  });

  it('passes a parsed refusal through unchanged', async () => {
    mockReply = () =>
      Promise.resolve({
        data: null,
        error: new Error('Edge Function returned a non-2xx status code'),
        response: new Response(
          JSON.stringify({ code: 'PT400', message: 'pin_out_of_area', details: '{}' }),
          { status: 400 },
        ),
      });
    const result = await publishQuoter(request(), new AbortController().signal);
    expect(result.data).toBeNull();
    expect(result.error?.code).toBe('pin_out_of_area');
  });

  it('answers a network fault as the network error', async () => {
    mockReply = () => Promise.resolve({ data: null, error: new Error('Failed to fetch') });
    const result = await publishQuoter(request(), new AbortController().signal);
    expect(result.data).toBeNull();
    expect(result.error?.code).toBe('network');
  });

  it('answers a timeout when the caller aborted', async () => {
    const controller = new AbortController();
    mockReply = () => {
      controller.abort();
      return Promise.resolve({ data: null, error: new Error('The operation was aborted') });
    };
    const result = await publishQuoter(request(), controller.signal);
    expect(result.error?.code).toBe('timeout');
  });

  it('answers a malformed answer as an error, not a quote', async () => {
    mockReply = () => Promise.resolve({ data: { quote_id: 'nope' }, error: null });
    const result = await publishQuoter(request(), new AbortController().signal);
    expect(result.data).toBeNull();
    expect(result.error).not.toBeNull();
  });

  it('makes no call before the departure is chosen and answers invalid_input', async () => {
    const result = await publishQuoter(
      request({ departureAt: null }),
      new AbortController().signal,
    );
    expect(mockCalls).toHaveLength(0);
    expect(result.data).toBeNull();
    expect(result.error?.code).toBe('invalid_input');
  });
});
