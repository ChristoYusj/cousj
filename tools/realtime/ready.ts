// Realtime's readiness for database broadcasts (issue #100). The red commit's STUB: the query is the real one,
// but waitForReplication returns at once, so the planted cold start of the harness fails as CI did; the next
// commit makes it wait.
export const SLOT_PREFIX = 'supabase_realtime_messages_replication_slot_';

export const READY_QUERY = `select count(*) from pg_replication_slots where slot_name like '${SLOT_PREFIX.replaceAll('_', '\\_')}%' and active;`;

export const READY_DEADLINE_MS = 30_000;

export interface ReadyOptions {
  activeSlots: () => number | Promise<number>;
  deadlineMs?: number;
  intervalMs?: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

export function parseActiveSlots(text: string): number {
  return Number(text.trim());
}

export function waitForReplication(
  options: ReadyOptions,
): Promise<{ waitedMs: number; polls: number }> {
  return Promise.resolve({ waitedMs: options.deadlineMs ?? 0, polls: 0 });
}
