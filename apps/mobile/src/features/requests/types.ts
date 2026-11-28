// What the Requests tab (M13) shows, as typed props: the rows of `list_ride_requests` for the boxes
// to_answer, sent and history (05 M13), already mapped by the caller. Every instant is an ISO timestamp from
// the server; the screen writes it in Beirut time. The other member carries only the full name and the
// boolean `verified` (S0-35): no role, no e-mail.
import type { TripDirection } from '../../ui';

export interface OtherMember {
  /** The full name from the IdP (05 §4.3 Names). */
  name: string;
  verified: boolean;
}

export interface TripRef {
  /** The trip's departure, which gives its day. */
  departureAt: string;
  /** The campus code from the campuses table ("CST"). */
  campusCode: string;
  /** The campus's short name ("CST Mar Roukoz"), for the spoken line. */
  campus: string;
  direction: TripDirection;
}

/** A request on my trip (I drive) or an invite to me (I ride): the row opens M29 (S0-107). */
export type ToAnswerItem =
  | {
      kind: 'request';
      id: string;
      otherMember: OtherMember;
      trip: TripRef;
      /** The detour the stop adds, in whole minutes. */
      extraMinutes: number;
      /** The new arrival at the campus with the stop. */
      campusEtaAt: string;
      /** Set when the stop breaks the driver's promise (`breaks_promise`). */
      lateRisk?: { minutes: number; promiseAt: string };
    }
  | {
      kind: 'invite';
      id: string;
      otherMember: OtherMember;
      trip: TripRef;
      pickupFrom: string;
      pickupTo: string;
      arrivesBy: string;
    };

/** What I sent: my ride request pin (S0-99) or a request to a driver (S0-107). */
export type SentItem =
  | {
      kind: 'rideRequest';
      id: string;
      /** The pin's area label ("Jal el Dib"). */
      area: string;
      /** The campus's short name ("CST Mar Roukoz"). */
      campus: string;
      direction: TripDirection;
      /** Arrive by (to the campus) or leave at (from it). */
      at: string;
    }
  | { kind: 'request'; id: string; otherMember: OtherMember; trip: TripRef };

/** A request or invite of the last 7 days that is closed. */
export interface HistoryItem {
  id: string;
  otherMember: OtherMember;
  /**
   * `acceptedByThem`: the other member accepted my request (the one accepted line the copy has words
   * for); `withdrawnAuto`: my request, withdrawn when another was accepted. What I accepted myself (an
   * invite, a request on my trip) waits for its sentence (decisions log, B33).
   */
  outcome: 'acceptedByThem' | 'expired' | 'withdrawnAuto';
  at: string;
}

export type RequestsState =
  | { status: 'loading' }
  | { status: 'error'; retrying?: boolean }
  | {
      status: 'ready';
      toAnswer: readonly ToAnswerItem[];
      sent: readonly SentItem[];
      history: readonly HistoryItem[];
    };
