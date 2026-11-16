// Realtime's readiness for database broadcasts (issue #100). On a cold tenant, Realtime (v2.147.1) answers the
// first private join once its database pool is up, before the replication connection has made its slot
// (connect.ex: get_status is ok while replication_conn is nil), and the slot is made TEMPORARY with
// NOEXPORT_SNAPSHOT, so it streams only what is written after it exists: a broadcast sent in that window is lost
// for good. The integration suite therefore waits, with a bound, until the slot is active, and fails loudly
// when it is not. Realtime's own comment allows up to about 30 s for the replication connection to start.
// tools/realtime/user-topic.int.test.ts runs the query in the database container; this module holds the logic.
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

/** Runs one probe command and returns its output. (Red stub: no bound yet.) */
export function probe(file: string, args: readonly string[], timeoutMs = PROBE_TIMEOUT_MS): string {
  if (!(timeoutMs > 0)) throw new Error('probe: the bound must be a positive number of ms');
  return execFileSync(file, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

/** psql's counts of Realtime's tenant backends (its pool, then its replication connection), `|`-separated. */
export const BACKENDS_QUERY =
  "select count(*) filter (where application_name = 'realtime_connect'), count(*) filter (where application_name = 'realtime_replication_connection') from pg_stat_activity;";

/** How the tenant stood before the readiness join. */
export type Start = 'cold' | 'replication down' | 'warm';

/** The start, from psql's counts for BACKENDS_QUERY. (Red stub.) */
export function startOf(text: string): Start {
  if (text === '') throw new Error('ready: psql printed nothing, not two counts');
  return 'warm';
}

/** The harness's readiness line. (Red stub: the line of fd4f904, without the start.) */
export function readyReport(report: {
  start: Start;
  waitedMs: number;
  polls: number;
  totalMs: number;
}): string {
  return `realtime ready: a slot active after ${report.waitedMs.toFixed(0)} ms (${String(report.polls)} polls), the round trip done after ${report.totalMs.toFixed(0)} ms`;
}
