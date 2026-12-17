// B23 part IE2 (design 02 §14.4 "Safety" and "Marks", demo script DS-08 and DS-10): the reports, the no-show seats
// and the one dispute of the demo seed. Fictitious people only, dates relative to the reset.
import { describe, expect, it } from 'vitest';
import { demoPlan, demoSql } from './seed.ts';
import { ridesPlan } from './seed-rides.ts';
import { safetyPlan, safetySql } from './seed-safety.ts';

// Wed 2 Dec 2026, 10:00 in Beirut (UTC+2 in winter).
const WED = new Date('2026-12-02T08:00:00.000Z');
const plan = demoPlan(WED);
const safety = safetyPlan(plan, WED);
const trip = (key: string) => {
  const found = plan.trips.find((t) => t.key === key);
  if (found === undefined) throw new Error(`no trip ${key}`);
  return found;
};

describe('the no-show seats', () => {
  it('sit on completed past trips, never on the driver, and never beside a completed seat of the same member', () => {
    const done = ridesPlan(plan, WED).bookings.filter((b) => b.status === 'completed');
    for (const n of safety.noShows) {
      const t = trip(n.trip);
      expect(t.status, n.trip).toBe('completed');
      expect(n.passenger, n.trip).not.toBe(t.driver);
      expect(
        done.some((b) => b.trip === n.trip && b.passenger === n.passenger),
        n.trip,
      ).toBe(false);
    }
  });

  it('has Léa’s confirmed no-show on T4 and one contested one, with its reason and note', () => {
    expect(safety.noShows.find((n) => n.passenger === 'lea.azar')).toMatchObject({
      trip: 'T4',
      state: 'confirmed',
    });
    const disputed = safety.noShows.filter((n) => n.state === 'disputed');
    expect(disputed).toHaveLength(1);
    expect(disputed[0]?.reason).toBe('other_side_absent');
    expect(disputed[0]?.note?.length).toBeGreaterThan(10);
  });
});

describe('the reports', () => {
  it('has one open, one in review and one dismissed, each with a note, a category and a reporter who met the target', () => {
    expect(safety.reports.map((r) => r.state).sort()).toEqual(['dismissed', 'in_review', 'open']);
    const seats = ridesPlan(plan, WED).bookings;
    for (const r of safety.reports) {
      expect(r.note.length, r.category).toBeGreaterThan(10);
      const t = r.trip === undefined ? undefined : trip(r.trip);
      const target = r.member ?? t?.driver;
      expect(r.reporter).not.toBe(target);
      // a ride context: the reporter sat on a trip of the target
      expect(
        seats.some((b) => b.passenger === r.reporter && trip(b.trip).driver === target),
        r.category,
      ).toBe(true);
      if (r.state !== 'open') expect(r.moderator, r.category).toBe('lina.fares');
      if (r.state === 'dismissed') expect((r.reason ?? '').length).toBeGreaterThanOrEqual(10);
    }
  });

  it('never reports Karim or Maya, nor the driver of Maya’s past ride, whom she reports live in DS-08', () => {
    const rami = trip('MAYA_RIDE').driver;
    for (const r of safety.reports) {
      const t = r.trip === undefined ? undefined : trip(r.trip);
      const target = r.member ?? t?.driver;
      expect(['karim.haddad', 'maya.khoury', rami]).not.toContain(target);
      expect(['karim.haddad', 'maya.khoury']).not.toContain(r.reporter);
    }
  });

  it('puts the cash complaint on a chat that really holds a driver’s ask for cash', () => {
    const cash = safety.reports.find((r) => r.category === 'asked_for_cash_or_fare');
    const seat = ridesPlan(plan, WED).bookings.find(
      (b) => b.passenger === cash?.reporter && trip(b.trip).driver === cash?.member,
    );
    expect(seat?.messages.some((m) => m.from === 'driver' && /cash/i.test(m.body))).toBe(true);
  });
});

describe('the SQL of the safety layer', () => {
  it('is part of the demo layer, deterministic, with no e-mail or phone number in it', () => {
    expect(demoSql(WED)).toContain(safetySql(plan, WED));
    expect(safetySql(plan, WED)).toBe(safetySql(demoPlan(WED), new Date(WED.getTime())));
    expect(safetySql(plan, WED)).not.toMatch(/@|\+961|\b\d{8}\b/);
  });

  it('files each report and opens the contest through the database’s own functions, as the member', () => {
    const sql = safetySql(plan, WED);
    expect(sql).toContain('public.create_report');
    expect(sql).toContain('public.open_contest');
    expect(sql.indexOf('set local role authenticated')).toBeLessThan(
      sql.indexOf('public.create_report'),
    );
  });
});
