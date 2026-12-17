// admin_list_disputes() and admin_get_dispute() answers (B42; 06 §9.4, §10). The console shows only what is
// parsed here: a malformed answer is null (a fault, never a half-drawn page). Subject, status, decision and the
// timeline's kinds stay text, so an enum value a later step adds (late_arrival, X6's payment) draws a generic
// label rather than failing the page. The evidence keeps only its three buckets and nothing else the server
// might send, a coordinate included (02 DM-10, 06 §2); no e-mail or member role is read.
import { z } from 'zod';

export interface DisputeMember {
  id: string;
  displayName: string;
}

export interface DisputeRow {
  id: string;
  subject: string;
  status: string;
  decision: string | null;
  openedAt: string;
  windowEndsAt: string;
  overdue: boolean;
  openedRole: string;
  reasonCode: string | null;
  contester: DisputeMember | null;
  otherParty: DisputeMember | null;
  tripId: string;
  tripDate: string;
}

export interface DisputePage {
  rows: DisputeRow[];
  /** The server's cursor, as one opaque string for the table; decodeDisputeCursor reads it back. */
  nextCursor: string | null;
}

export interface DisputeHistory {
  opened: number;
  received: number;
  decidedFor: number;
  decidedAgainst: number;
}

export interface DisputeEvidence {
  distBucket?: string | number;
  accBucket?: string | number;
  dwellS?: string | number;
}

export interface DisputeTimelineEvent {
  kind: string;
  source: string;
  at: string | null;
  windowEndAt: string | null;
  flags: string[];
  evidence: DisputeEvidence;
}

export interface DisputeRelated {
  id: string;
  subject: string;
  status: string;
  decision: string | null;
  openedRole: string;
}

export interface DisputeDetail {
  id: string;
  subject: string;
  status: string;
  decision: string | null;
  openedAt: string;
  windowEndsAt: string;
  openedRole: string;
  reasonCode: string | null;
  note: string | null;
  resolvedAt: string | null;
  resolvedBy: DisputeMember | null;
  resolutionReason: string | null;
  contester: DisputeMember | null;
  otherParty: DisputeMember | null;
  contesterHistory: DisputeHistory | null;
  otherPartyHistory: DisputeHistory | null;
  trip: {
    id: string;
    direction: string;
    status: string;
    departureAt: string;
    latestArrivalAt: string | null;
    campusCode: string;
  };
  booking: {
    id: string;
    status: string;
    windowStartAt: string;
    windowEndAt: string;
    confirmedAt: string | null;
  } | null;
  reliabilityEvent: {
    kind: string;
    role: string;
    status: string;
    createdAt: string;
    contestUntil: string | null;
  } | null;
  /** 03 DL-1: did the driver's « I'm here » come before « Absent »? Null when no « Absent » was marked. */
  atPickupBeforeAbsent: boolean | null;
  timeline: DisputeTimelineEvent[];
  related: DisputeRelated[];
}

const time = z.iso.datetime({ offset: true });
const chip = z.object({ id: z.uuid(), display_name: z.string() }).nullable();
const bucket = z.union([z.string(), z.number()]);

const cursor = z.object({ opened_at: time, id: z.uuid() });
export type DisputeCursor = z.infer<typeof cursor>;

const listRow = z.object({
  id: z.uuid(),
  subject: z.string(),
  status: z.string(),
  decision: z.string().nullable(),
  opened_at: time,
  window_ends_at: time,
  overdue: z.boolean(),
  opened_role: z.string(),
  reason_code: z.string().nullable(),
  contester: chip,
  other_party: chip,
  trip_id: z.uuid(),
  trip_date: time,
});

const list = z.object({ rows: z.array(listRow), next_cursor: cursor.nullable() });

const history = z
  .object({
    opened: z.number(),
    received: z.number(),
    decided_for: z.number(),
    decided_against: z.number(),
  })
  .nullable();

const event = z.object({
  kind: z.string(),
  source: z.string(),
  at: time.nullable(),
  window_end_at: time.nullable().optional(),
  flags: z.array(z.string()).optional(),
  evidence: z
    .object({
      dist_bucket: bucket.optional(),
      acc_bucket: bucket.optional(),
      dwell_s: bucket.optional(),
    })
    .optional(),
});

const detail = z.object({
  id: z.uuid(),
  subject: z.string(),
  status: z.string(),
  decision: z.string().nullable(),
  opened_at: time,
  window_ends_at: time,
  opened_role: z.string(),
  reason_code: z.string().nullable(),
  note: z.string().nullable(),
  resolved_at: time.nullable(),
  resolved_by: chip,
  resolution_reason: z.string().nullable(),
  contester: chip,
  other_party: chip,
  contester_history: history,
  other_party_history: history,
  trip: z.object({
    id: z.uuid(),
    direction: z.string(),
    status: z.string(),
    departure_at: time,
    latest_arrival_at: time.nullable(),
    campus_code: z.string(),
  }),
  booking: z
    .object({
      id: z.uuid(),
      status: z.string(),
      window_start_at: time,
      window_end_at: time,
      confirmed_at: time.nullable(),
    })
    .nullable(),
  reliability_event: z
    .object({
      kind: z.string(),
      role: z.string(),
      status: z.string(),
      created_at: time,
      contest_until: time.nullable(),
    })
    .nullable(),
  at_pickup_before_absent: z.boolean().nullable(),
  timeline: z.array(event),
  related: z.array(
    z.object({
      id: z.uuid(),
      subject: z.string(),
      status: z.string(),
      decision: z.string().nullable(),
      opened_role: z.string(),
    }),
  ),
});

type Chip = z.infer<typeof chip>;
type History = z.infer<typeof history>;

function member(value: Chip): DisputeMember | null {
  return value === null ? null : { id: value.id, displayName: value.display_name };
}

function counts(value: History): DisputeHistory | null {
  return value === null
    ? null
    : {
        opened: value.opened,
        received: value.received,
        decidedFor: value.decided_for,
        decidedAgainst: value.decided_against,
      };
}

/** The cursor the table keeps for a page: the server's `{opened_at, id}` as text. */
export function encodeDisputeCursor(value: DisputeCursor): string {
  return JSON.stringify({ opened_at: value.opened_at, id: value.id });
}

/** The server's cursor back from the table's text; null when the text is not one. */
export function decodeDisputeCursor(text: string): DisputeCursor | null {
  try {
    const parsed = cursor.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function parseDisputeList(answer: unknown): DisputePage | null {
  const parsed = list.safeParse(answer);
  if (!parsed.success) return null;
  return {
    rows: parsed.data.rows.map((r) => ({
      id: r.id,
      subject: r.subject,
      status: r.status,
      decision: r.decision,
      openedAt: r.opened_at,
      windowEndsAt: r.window_ends_at,
      overdue: r.overdue,
      openedRole: r.opened_role,
      reasonCode: r.reason_code,
      contester: member(r.contester),
      otherParty: member(r.other_party),
      tripId: r.trip_id,
      tripDate: r.trip_date,
    })),
    nextCursor:
      parsed.data.next_cursor === null ? null : encodeDisputeCursor(parsed.data.next_cursor),
  };
}

export function parseDisputeDetail(answer: unknown): DisputeDetail | null {
  const parsed = detail.safeParse(answer);
  if (!parsed.success) return null;
  const d = parsed.data;
  return {
    id: d.id,
    subject: d.subject,
    status: d.status,
    decision: d.decision,
    openedAt: d.opened_at,
    windowEndsAt: d.window_ends_at,
    openedRole: d.opened_role,
    reasonCode: d.reason_code,
    note: d.note,
    resolvedAt: d.resolved_at,
    resolvedBy: member(d.resolved_by),
    resolutionReason: d.resolution_reason,
    contester: member(d.contester),
    otherParty: member(d.other_party),
    contesterHistory: counts(d.contester_history),
    otherPartyHistory: counts(d.other_party_history),
    trip: {
      id: d.trip.id,
      direction: d.trip.direction,
      status: d.trip.status,
      departureAt: d.trip.departure_at,
      latestArrivalAt: d.trip.latest_arrival_at,
      campusCode: d.trip.campus_code,
    },
    booking:
      d.booking === null
        ? null
        : {
            id: d.booking.id,
            status: d.booking.status,
            windowStartAt: d.booking.window_start_at,
            windowEndAt: d.booking.window_end_at,
            confirmedAt: d.booking.confirmed_at,
          },
    reliabilityEvent:
      d.reliability_event === null
        ? null
        : {
            kind: d.reliability_event.kind,
            role: d.reliability_event.role,
            status: d.reliability_event.status,
            createdAt: d.reliability_event.created_at,
            contestUntil: d.reliability_event.contest_until,
          },
    atPickupBeforeAbsent: d.at_pickup_before_absent,
    timeline: d.timeline.map((e) => ({
      kind: e.kind,
      source: e.source,
      at: e.at,
      windowEndAt: e.window_end_at ?? null,
      flags: e.flags ?? [],
      evidence: {
        ...(e.evidence?.dist_bucket === undefined ? {} : { distBucket: e.evidence.dist_bucket }),
        ...(e.evidence?.acc_bucket === undefined ? {} : { accBucket: e.evidence.acc_bucket }),
        ...(e.evidence?.dwell_s === undefined ? {} : { dwellS: e.evidence.dwell_s }),
      },
    })),
    related: d.related.map((r) => ({
      id: r.id,
      subject: r.subject,
      status: r.status,
      decision: r.decision,
      openedRole: r.opened_role,
    })),
  };
}
