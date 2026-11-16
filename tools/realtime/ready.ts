// Realtime's readiness for database broadcasts (issue #100). On a cold tenant, Realtime (v2.147.1) answers the
// first private join once its database pool is up, before the replication connection has made its slot
// (connect.ex: get_status is ok while replication_conn is nil), and the slot is made TEMPORARY with
// NOEXPORT_SNAPSHOT, so it streams only what is written after it exists: a broadcast sent in that window is lost
// for good. The integration suite therefore waits, with a bound, until the slot is active, and fails loudly
// when it is not. Realtime's own comment allows up to about 30 s for the replication connection to start.
// tools/realtime/user-topic.int.test.ts runs the queries in the database container; this module holds the logic,
// and every probe command is bounded (round 1 of the review).
import { execFileSync } from 'node:child_process';

/** The name Realtime gives its broadcast replication slot, before the per-node suffix. */
export const SLOT_PREFIX = 'supabase_realtime_messages_replication_slot_';

/** psql's count of the active slots of that name; `_` is a LIKE wildcard, so each is escaped. */
export const READY_QUERY = `select count(*) from pg_replication_slots where slot_name like '${SLOT_PREFIX.replaceAll('_', '\\_')}%' and active;`;

/** The bound of the wait: Realtime's "(up to ~30s) synchronous connect" of the replication connection. */
export const READY_DEADLINE_MS = 30_000;

const INTERVAL_MS = 250;

export interface ReadyOptions {
  activeSlots: () => number | Promise<number>;
  deadlineMs?: number;
  intervalMs?: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

/** The count psql printed for READY_QUERY; anything else is an error, never a zero. */
export function parseActiveSlots(text: string): number {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) throw new Error(`ready: psql printed "${trimmed}", not a count`);
  return Number(trimmed);
}

/** Polls until a slot is active; throws at the deadline, and at the probe's first error. */
export async function waitForReplication(
  options: ReadyOptions,
): Promise<{ waitedMs: number; polls: number }> {
  const {
    activeSlots,
    deadlineMs = READY_DEADLINE_MS,
    intervalMs = INTERVAL_MS,
    now = () => performance.now(),
    sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
  } = options;
  const start = now();
  for (let polls = 1; ; polls += 1) {
    if ((await activeSlots()) > 0) return { waitedMs: now() - start, polls };
    if (now() - start >= deadlineMs) {
      throw new Error(
        `Realtime replication not ready after ${String(deadlineMs / 1000)} s (no active ${SLOT_PREFIX}* slot)`,
      );
    }
    await sleep(intervalMs);
  }
}

/** The bound of one probe command (round 1 of the review): a docker exec or psql that hangs fails, never blocks. */
export const PROBE_TIMEOUT_MS = 5000;

/**
 * Runs one probe command and returns its output. The command is killed at the bound and the probe fails, naming
 * it: a synchronous call blocks the event loop, so no timer of the wait or of Vitest could end it otherwise.
 */
export function probe(file: string, args: readonly string[], timeoutMs = PROBE_TIMEOUT_MS): string {
  if (!(timeoutMs > 0)) throw new Error('probe: the bound must be a positive number of ms');
  try {
    return execFileSync(file, args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: timeoutMs,
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ETIMEDOUT') {
      throw new Error(
        `probe: ${[file, ...args].join(' ')} gave no answer within ${String(timeoutMs / 1000)} s`,
        { cause: error },
      );
    }
    throw error;
  }
}

/** psql's counts of Realtime's tenant backends (its pool, then its replication connection), `|`-separated. */
export const BACKENDS_QUERY =
  "select count(*) filter (where application_name = 'realtime_connect'), count(*) filter (where application_name = 'realtime_replication_connection') from pg_stat_activity;";

/**
 * How the tenant stood before the readiness join: cold (no pool, so the join starts the tenant's database
 * connection, CI's case after a db reset), its replication connection down (the planted cold start), or warm.
 */
export type Start = 'cold' | 'replication down' | 'warm';

/** The start, from psql's counts for BACKENDS_QUERY; anything that is not two counts is an error. */
export function startOf(text: string): Start {
  const counts = /^(\d+)\|(\d+)$/.exec(text.trim());
  if (counts === null) throw new Error(`ready: psql printed "${text.trim()}", not two counts`);
  if (Number(counts[1]) === 0) return 'cold';
  return Number(counts[2]) === 0 ? 'replication down' : 'warm';
}

const START: Record<Start, string> = {
  cold: 'a cold start (no realtime_connect backend before the join)',
  'replication down':
    'the replication connection down before the join (realtime_connect up, no realtime_replication_connection)',
  warm: 'a warm start (realtime_replication_connection up before the join)',
};

/** The harness's readiness line: the start the join met, the wait for the slot, and the whole round trip. */
export function readyReport(report: {
  start: Start;
  waitedMs: number;
  polls: number;
  totalMs: number;
}): string {
  return `realtime ready: ${START[report.start]}; a slot active after ${report.waitedMs.toFixed(0)} ms (${String(report.polls)} polls), the round trip done after ${report.totalMs.toFixed(0)} ms`;
}
