// B23 part IE1 (design 02 §14.4, demo script §8.1 and §8.2): the demo seed's rides layer. Who sits on which trip,
// who has asked for a seat, and what the chats say. Fictitious people only, dates relative to the reset.
import { describe, expect, it } from 'vitest';
import { beirutClock, demoPlan, demoSql, nearestKm } from './seed.ts';
import { ridesPlan, ridesSql } from './seed-rides.ts';

// Wed 2 Dec 2026, 10:00 in Beirut (UTC+2 in winter).
const WED = new Date('2026-12-02T08:00:00.000Z');
const plan = demoPlan(WED);
const rides = ridesPlan(plan, WED);
const trip = (key: string) => {
  const found = plan.trips.find((t) => t.key === key);
  if (found === undefined) throw new Error(`no trip ${key}`);
  return found;
};

describe('the rides layer follows the trips it sits on', () => {
  it('seats only members who are not the driver, once per trip, inside the seats and the line', () => {
    const seen = new Set<string>();
    for (const b of rides.bookings) {
      const t = trip(b.trip);
      expect(b.passenger, b.key).not.toBe(t.driver);
      expect(seen.has(`${b.trip}/${b.passenger}`), b.key).toBe(false);
      seen.add(`${b.trip}/${b.passenger}`);
      expect(nearestKm(t.line, [b.pickup.lon, b.pickup.lat]), b.key).toBeLessThan(0.05);
    }
    for (const t of plan.trips) {
      const n = rides.bookings.filter((b) => b.trip === t.key).length;
      expect(n, t.key).toBeLessThanOrEqual(t.seats);
    }
  });

  it('keeps a trip without a completed booking free of completed rides, and the other way round', () => {
    for (const t of plan.trips) {
      const done = rides.bookings.filter((b) => b.trip === t.key && b.status === 'completed');
      expect(done.map((b) => b.passenger).sort(), t.key).toEqual([...t.passengers].sort());
      if (t.status !== 'completed') expect(done, t.key).toEqual([]);
    }
    for (const b of rides.bookings.filter((x) => x.status === 'confirmed')) {
      expect(trip(b.trip).status, b.key).toBe('scheduled');
    }
  });

  it('numbers each trip’s pickups in the order of its line, between the origin and the campus', () => {
    for (const t of plan.trips) {
      const mine = rides.bookings.filter((b) => b.trip === t.key);
      const seqs = mine.map((b) => b.pickup.seq).sort((a, b) => a - b);
      expect(seqs, t.key).toEqual(mine.map((_, i) => i + 1));
      const ordered = [...mine].sort((a, b) => a.pickup.seq - b.pickup.seq);
      for (const [i, b] of ordered.entries()) {
        if (i > 0)
          expect(b.pickup.offsetS).toBeGreaterThanOrEqual(ordered[i - 1]?.pickup.offsetS ?? 0);
        expect(b.pickup.offsetS).toBeLessThanOrEqual(t.durationS);
      }
    }
  });

  it('never asks for a seat twice on one day and direction, nor over a seat already held', () => {
    const held = new Set(
      rides.bookings.map((b) => `${b.passenger}/${trip(b.trip).occurrenceDate}`),
    );
    for (const r of rides.requests) {
      const t = trip(r.trip);
      expect(t.status, r.trip).toBe('scheduled');
      expect(held.has(`${r.passenger}/${t.occurrenceDate}`), `${r.passenger} on ${r.trip}`).toBe(
        false,
      );
      expect(r.passenger).not.toBe(t.driver);
    }
    const keys = rides.requests.map((r) => `${r.trip}/${r.passenger}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('the scenes’ preconditions (demo script §8)', () => {
  it('DS-04: Karim has exactly two pending requests, Léa’s and Jad’s, both on T1', () => {
    const karims = rides.requests.filter((r) => r.driver === 'karim.haddad');
    expect(karims.map((r) => `${r.trip}/${r.passenger}`).sort()).toEqual([
      'T1/jad.tannous',
      'T1/lea.azar',
    ]);
  });

  it('DS-05 and DS-07: Maya is booked on T1 and on Karim’s trip today, picked up at Kaslik exit, with a chat', () => {
    for (const key of ['T1', 'TODAY']) {
      const b = rides.bookings.find((x) => x.trip === key && x.passenger === 'maya.khoury');
      expect(b?.status, key).toBe('confirmed');
      expect(b?.pickup.label, key).toBe('Kaslik exit');
      expect(b?.messages.length, key).toBeGreaterThanOrEqual(3);
    }
  });

  it('DS-06: the CSH trip leaves Kesrouan on a Wednesday and passes within 3 km of Kaslik exit', () => {
    const csh = trip('U06');
    expect(csh.campus).toBe('CSH');
    expect(csh.start.label).toBe('Kaslik exit');
    expect(beirutClock(csh.departureAt).weekday).toBe(3);
    expect(beirutClock(csh.departureAt).time).toBe('07:30');
    expect(nearestKm(csh.line, trip('T1').line[0] ?? [0, 0])).toBeLessThan(3);
    // about 08:00 at the campus (02 §14.4; demo script §8.2 (2))
    expect(beirutClock(csh.plannedArrivalAt).time >= '07:50').toBe(true);
    expect(beirutClock(csh.plannedArrivalAt).time <= '08:10').toBe(true);
    expect(Date.parse(csh.plannedArrivalAt)).toBeLessThanOrEqual(
      Date.parse(csh.latestArrivalAt ?? ''),
    );
  });

  it('DS-08: Maya’s past ride has a driver message that asks for cash on top of the share', () => {
    const b = rides.bookings.find((x) => x.trip === 'MAYA_RIDE');
    expect(b?.status).toBe('completed');
    const driverTexts = (b?.messages ?? []).filter((m) => m.from === 'driver').map((m) => m.body);
    expect(driverTexts.some((text) => /cash/i.test(text))).toBe(true);
  });

  it('DS-07: the booking on today’s trip keeps its planned arrival inside the promise', () => {
    const today = trip('TODAY');
    expect(Date.parse(today.plannedArrivalAt)).toBeLessThanOrEqual(
      Date.parse(today.latestArrivalAt ?? ''),
    );
    expect(today.seats - rides.bookings.filter((b) => b.trip === 'TODAY').length).toBe(2);
  });
});

describe('the chats', () => {
  it('give each booking 3 to 8 messages, in time order, none after the reset and none before the booking', () => {
    for (const b of rides.bookings) {
      expect(b.messages.length, b.key).toBeGreaterThanOrEqual(3);
      expect(b.messages.length, b.key).toBeLessThanOrEqual(8);
      let last = Date.parse(b.confirmedAt);
      for (const m of b.messages) {
        expect(Date.parse(m.at), b.key).toBeGreaterThan(last);
        last = Date.parse(m.at);
      }
      expect(last, b.key).toBeLessThan(WED.getTime());
      expect(Date.parse(b.confirmedAt), b.key).toBeLessThanOrEqual(WED.getTime() - 3_600_000);
    }
  });

  it('uses a quick reply’s code as its body, and clean one-line English text otherwise', () => {
    for (const m of rides.bookings.flatMap((b) => b.messages)) {
      if (m.kind === 'quick_reply') expect(m.body).toBe(m.code);
      else {
        expect(m.code).toBeNull();
        expect(m.body).toMatch(/^[\x20-\x7E]{1,300}$/);
      }
    }
  });
});

describe('the SQL of the rides layer', () => {
  it('is part of the demo layer, deterministic, and with no e-mail or phone number in it', () => {
    expect(demoSql(WED)).toContain(ridesSql(plan, WED));
    expect(ridesSql(plan, WED)).toBe(ridesSql(demoPlan(WED), new Date(WED.getTime())));
    expect(ridesSql(plan, WED)).not.toMatch(/@|\+961|\b\d{8}\b/);
  });

  it('switches the demo profile on before it asks for any seat', () => {
    const sql = ridesSql(plan, WED);
    expect(sql).toContain("'profile'");
    expect(sql.indexOf("'profile'")).toBeLessThan(sql.indexOf('create_ride_request'));
  });

  it('asks for seats as the passenger, through the RPC, and puts the role back', () => {
    const sql = ridesSql(plan, WED);
    expect(sql).toContain('set local role authenticated');
    expect(sql).toContain('reset role');
    expect(sql.match(/public\.create_ride_request/g)?.length).toBeGreaterThanOrEqual(1);
  });
});
