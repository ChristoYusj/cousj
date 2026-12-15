// The find session (B30, B31): the last search and its rows, in memory only, dropped when the member signs out,
// so another member on the same phone never sees them (review, Tue 15 Dec 2026).
import type { SearchTrip } from '@cousj/api-client';
import {
  currentSearch,
  forgetFind,
  prospectTrip,
  rememberResults,
  startSearch,
  type FindSearch,
} from '../session';

let mockAuthListener: ((event: string) => void) | null = null;
jest.mock('../../../lib/supabase', () => ({
  getSupabase: () => ({
    auth: {
      onAuthStateChange: (callback: (event: string) => void) => {
        mockAuthListener = callback;
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      },
    },
  }),
}));

const SEARCH: FindSearch = {
  query: {
    direction: 'to_campus',
    campusId: '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d',
    pin: { lat: 33.96512, lng: 35.61234 },
    localDate: '2026-12-16',
    localTime: '07:55',
  },
  campus: { shortName: 'CXA North Hill', code: 'CXA' },
  place: { label: 'Zouk Mosbeh, main road', lat: 33.96512, lng: 35.61234 },
};
const TRIP = { tripId: '7a1d0c3e-5b2f-4c1a-9e8d-1f2a3b4c5d6e' } as SearchTrip;

describe('the find session', () => {
  beforeEach(() => forgetFind());

  it('keeps the rows of the current search only, by trip id', () => {
    startSearch(SEARCH);
    const search = currentSearch();
    if (search === null) throw new Error('no search');
    rememberResults(search, [TRIP]);
    expect(prospectTrip(TRIP.tripId.toUpperCase())?.trip).toBe(TRIP);
    // An older search's late rows are not kept.
    startSearch({ ...SEARCH });
    rememberResults(search, [TRIP]);
    expect(prospectTrip(TRIP.tripId)).toBeNull();
  });

  it('drops the search and its rows when the member signs out', () => {
    startSearch(SEARCH);
    const search = currentSearch();
    if (search === null) throw new Error('no search');
    rememberResults(search, [TRIP]);
    mockAuthListener?.('TOKEN_REFRESHED');
    expect(currentSearch()).not.toBeNull();
    mockAuthListener?.('SIGNED_OUT');
    expect(currentSearch()).toBeNull();
    expect(prospectTrip(TRIP.tripId)).toBeNull();
  });

  it('drops them when another account signs in', () => {
    startSearch(SEARCH);
    mockAuthListener?.('SIGNED_IN');
    expect(currentSearch()).toBeNull();
  });
});
