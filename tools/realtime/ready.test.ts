// Issue #100: Realtime answers the first private join of a cold tenant before its replication slot exists, so a
// database broadcast sent then is lost. The integration suite waits, with a bound, until the slot is active.
import { describe, expect, it } from 'vitest';
import {
  READY_DEADLINE_MS,
  READY_QUERY,
  SLOT_PREFIX,
  parseActiveSlots,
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
