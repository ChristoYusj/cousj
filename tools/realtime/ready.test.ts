// Issue #100: Realtime answers the first private join of a cold tenant before its replication slot exists, so a
// database broadcast sent then is lost. The integration suite waits, with a bound, until the slot is active.
import { describe, expect, it } from 'vitest';
import {
  BACKENDS_QUERY,
  PROBE_TIMEOUT_MS,
  READY_DEADLINE_MS,
  READY_QUERY,
  SLOT_PREFIX,
  parseActiveSlots,
  probe,
  readyReport,
  startOf,
  waitForReplication,
} from './ready.ts';

/** A clock that moves only when the wait sleeps. */
function clock(): { now: () => number; sleep: (ms: number) => Promise<void>; slept: number[] } {
  let time = 0;
  const slept: number[] = [];
  return {
    now: () => time,
    sleep: (ms) => {
      slept.push(ms);
      time += ms;
      return Promise.resolve();
    },
    slept,
  };
}

describe('the readiness query', () => {
  it("counts the active slots of Realtime's broadcast replication, by the name Realtime gives them", () => {
    expect(SLOT_PREFIX).toBe('supabase_realtime_messages_replication_slot_');
    expect(READY_QUERY).toBe(
      "select count(*) from pg_replication_slots where slot_name like 'supabase\\_realtime\\_messages\\_replication\\_slot\\_%' and active;",
    );
    expect(READY_DEADLINE_MS).toBe(30_000);
  });

  it("reads psql's count, and refuses anything that is not one", () => {
    expect(parseActiveSlots('1\n')).toBe(1);
    expect(parseActiveSlots('0')).toBe(0);
    expect(() => parseActiveSlots('')).toThrow(/not a count/);
    expect(() => parseActiveSlots('psql: error')).toThrow(/not a count/);
  });
});

describe('waitForReplication', () => {
  it('returns at once when a slot is already active', async () => {
    const time = clock();
    await expect(
      waitForReplication({ activeSlots: () => 1, now: time.now, sleep: time.sleep }),
    ).resolves.toEqual({ waitedMs: 0, polls: 1 });
    expect(time.slept).toEqual([]);
  });

  it('polls until the slot is active, and says how long it took', async () => {
    const time = clock();
    const answers = [0, 0, 0, 1];
    await expect(
      waitForReplication({
        activeSlots: () => answers.shift() ?? 0,
        now: time.now,
        sleep: time.sleep,
      }),
    ).resolves.toEqual({ waitedMs: 750, polls: 4 });
    expect(time.slept).toEqual([250, 250, 250]);
  });

  it('fails loudly at the deadline, never later and never quietly', async () => {
    const time = clock();
    let polls = 0;
    await expect(
      waitForReplication({
        activeSlots: () => {
          polls += 1;
          return 0;
        },
        deadlineMs: 1000,
        now: time.now,
        sleep: time.sleep,
      }),
    ).rejects.toThrow(
      'Realtime replication not ready after 1 s (no active supabase_realtime_messages_replication_slot_* slot)',
    );
    expect(polls).toBe(5);
    expect(time.now()).toBe(1000);
  });

  it('stops at the first error of the probe', async () => {
    const time = clock();
    await expect(
      waitForReplication({
        activeSlots: () => Promise.reject(new Error('docker: no such container')),
        now: time.now,
        sleep: time.sleep,
      }),
    ).rejects.toThrow('docker: no such container');
  });
});

// Round 1 of the review (issue #100): one probe ran with no bound. A docker exec or psql that hangs blocks the
// worker's event loop, so neither the 30 s deadline nor Vitest's hook timeout could fire: each probe is bounded.
describe('probe', () => {
  it('returns what the command printed', () => {
    expect(probe(process.execPath, ['-e', 'process.stdout.write("1\\n")'])).toBe('1\n');
    expect(PROBE_TIMEOUT_MS).toBe(5000);
  });

  it('kills a command that hangs at its bound and fails, naming the bound', () => {
    const started = performance.now();
    expect(() => probe(process.execPath, ['-e', 'setTimeout(() => {}, 3000)'], 300)).toThrow(
      /^probe: .* gave no answer within 0\.3 s$/,
    );
    expect(performance.now() - started).toBeLessThan(2000);
  });

  it("passes the command's own error through", () => {
    expect(() => probe(process.execPath, ['-e', 'process.exit(3)'])).toThrow(/Command failed/);
  });
});

// Round 1 of the review (issue #100): tenant.ts's refused first probe does not mean the tenant is cold, since
// Realtime's connection can still be up from an earlier run. The harness reads Realtime's backends before its
// readiness join, so every run says which start it met.
describe('the start before the readiness join', () => {
  it("counts Realtime's pool and its replication connection, as supabase_admin sees them", () => {
    expect(BACKENDS_QUERY).toBe(
      "select count(*) filter (where application_name = 'realtime_connect'), count(*) filter (where application_name = 'realtime_replication_connection') from pg_stat_activity;",
    );
  });

  it('tells a cold tenant, a replication connection that is down and a warm tenant apart', () => {
    expect(startOf('0|0\n')).toBe('cold');
    expect(startOf('3|0')).toBe('replication down');
    expect(startOf('3|1')).toBe('warm');
  });

  it('refuses anything that is not two counts', () => {
    expect(() => startOf('')).toThrow(/not two counts/);
    expect(() => startOf('3')).toThrow(/not two counts/);
    expect(() => startOf('psql: error')).toThrow(/not two counts/);
  });

  it('names the start in the readiness line', () => {
    const times = { waitedMs: 5296.4, polls: 14, totalMs: 5338.2 };
    expect(readyReport({ start: 'cold', ...times })).toBe(
      'realtime ready: a cold start (no realtime_connect backend before the join); a slot active after 5296 ms (14 polls), the round trip done after 5338 ms',
    );
    expect(readyReport({ start: 'replication down', ...times })).toMatch(
      /^realtime ready: the replication connection down before the join \(realtime_connect up, no realtime_replication_connection\); a slot active after 5296 ms/,
    );
    expect(readyReport({ start: 'warm', ...times })).toMatch(
      /^realtime ready: a warm start \(realtime_replication_connection up before the join\); a slot active/,
    );
  });
});
