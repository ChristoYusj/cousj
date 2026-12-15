// The find feature's memory between its pages (05 M22 → M23 → M26; B30, B31): the search M22 asked, which M23
// reads, and the rows M23 showed, which M26 and M35 read for a trip the member has not asked to join yet (get_trip
// answers not_found to a prospect, and search_trips sends no driver id: 03 §4.4 as built, "M35 opens from the
// cached row by the trip id"). It is personal data (the pin) and other members' names: kept in memory only, never
// stored or logged, replaced by each new search and dropped by forgetFind.
import type { SearchTrip, SearchTripsQuery } from '@cousj/api-client';
import type { FindPlace } from './form';

/** One search, as M22 asked it. */
export interface FindSearch {
  query: SearchTripsQuery;
  /** The searched campus, from the campuses table. */
  campus: { shortName: string; code: string };
  /** The pickup or drop-off point, with its label, for the request (M27). */
  place: FindPlace;
}

/** A trip M23 showed, with what M26 and M27 need around it. */
export interface Prospect {
  trip: SearchTrip;
  campus: { shortName: string; code: string };
  place: FindPlace;
}

let current: FindSearch | null = null;
const shown = new Map<string, Prospect>();

/** M22's Search: this search replaces the last one, and the last one's rows. */
export function startSearch(search: FindSearch): void {
  current = { ...search, place: { ...search.place } };
  shown.clear();
}

export function currentSearch(): FindSearch | null {
  return current;
}

/** M23's rows for `search`, kept by trip id until the next search. */
export function rememberResults(search: FindSearch, trips: readonly SearchTrip[]): void {
  if (search !== current) return;
  shown.clear();
  for (const trip of trips) {
    shown.set(trip.tripId.toLowerCase(), { trip, campus: search.campus, place: search.place });
  }
}

/** A trip of the last results, or null. */
export function prospectTrip(tripId: string): Prospect | null {
  return shown.get(tripId.toLowerCase()) ?? null;
}

/** Drops the search and its rows (on sign-out). */
export function forgetFind(): void {
  current = null;
  shown.clear();
}
