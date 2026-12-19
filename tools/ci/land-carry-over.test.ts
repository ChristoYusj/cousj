// The lander and a carried-over critique (the student's audit of Thu 17 Dec 2026, item 2; #367 landed on a critique of
// an older head because the landed head's SHA appeared later in the same Critique line). A Critique line counts for the
// landed head only when the FIRST SHA in it is the landed head (the head it reviewed). A critique of an older head
// counts only through its own line "carry-over: <merge of main | rename | comment-only> diff since <reviewed SHA>",
// and only when the lander has checked that diff with GitHub's compare API (`verifyCarryOver`, part 2 of 2: until it
// lands, `gather` checks nothing and no carry-over counts; part 1 pins the rules `decide` applies to a checked one).
import { describe, expect, it } from 'vitest';
import { type Facts, decide, parseCarryOvers } from './land.ts';

const SHA = 'a'.repeat(40);
const OLD = 'b'.repeat(40);
const MAIN_TIP = 'c'.repeat(40);
const OWNER = { association: 'OWNER', login: 'ChristoYusj', userId: 232510318 } as const;

const owner = (body: string): Facts['comments'][number] => ({ ...OWNER, body });
const facts = (comments: string[], carryOvers: Facts['carryOvers'] = []): Facts => ({
  number: 7,
  pr: {
    state: 'open',
    draft: false,
    merged: false,
    base: 'main',
    head: SHA,
    labels: [],
    sameRepo: true,
    bot: false,
    ...OWNER,
    body: 'Author: Sonnet',
  },
  runs: [{ id: 1, status: 'completed', conclusion: 'success', createdAt: '2026-12-17T10:00:00Z' }],
  ciOk: { status: 'completed', conclusion: 'success' },
  labeler: [
    { id: 2, status: 'completed', conclusion: 'success', createdAt: '2026-12-17T10:00:00Z' },
  ],
  e2e: [],
  carryOvers,
  comments: comments.map(owner),
});
const ok = (since: string, kinds: string[]): Facts['carryOvers'][number] => ({
  since,
  kinds,
  ok: true,
});

const notReviewedHead = `an owner Critique line names ${SHA} but not as the head it reviewed (the first SHA in the line): record a carry-over as its own line, "carry-over: <merge of main | rename | comment-only> diff since <reviewed SHA>"`;
const carryInLine = `an owner Critique line on ${SHA} also describes a carry-over: a Critique line names the head it reviewed, and a carry-over is its own line, "carry-over: <merge of main | rename | comment-only> diff since <reviewed SHA>"`;
const carriedNotClean = `an owner Critique line on ${OLD} (carried over) does not say clean: land only a head with no open high or medium finding`;
const missing = `no owner comment line "Critique: <model>, clean, on head ${SHA}" by a model other than the author (sonnet)`;

describe('a Critique line is about the first SHA it names', () => {
  it('refuses the #367 line: the older head first, the landed head only in the carry-over words', () => {
    // The exact shape of the last Critique comment on #367 (the lander passed it before this change).
    const line = `Critique: Opus, clean, on head ${OLD}; carry-over: doc and test-type-only diff from ${OLD} to ${SHA} (one line of docs/notes/b27-pin-location.md)`;
    expect(decide(SHA, facts([line]))).toEqual([missing, notReviewedHead]);
  });

  it('refuses a line that names the landed head after another SHA, whatever the words', () => {
    expect(decide(SHA, facts([`Critique: Opus, clean, on head ${OLD}, now on ${SHA}`]))).toEqual([
      missing,
      notReviewedHead,
    ]);
  });

  it('refuses a line whose reviewed head is a short or upper-case id before the landed one', () => {
    for (const line of [
      `Critique: Opus, clean, on head f5d7daa; ${SHA} only adds type annotations`,
      `Critique: Opus, clean, reviewed ${OLD.toUpperCase()}, fine for ${SHA}`,
      `Critique: Opus, clean, on head ${OLD.slice(0, 12)}1 then ${SHA}`,
    ]) {
      expect(decide(SHA, facts([line]))).toEqual([missing, notReviewedHead]);
    }
  });

  it('does not take a word made of hex letters for a commit id', () => {
    expect(decide(SHA, facts([`Critique: Opus, clean, defaced nothing, on head ${SHA}`]))).toEqual(
      [],
    );
  });

  it('refuses a head when a not-clean line names it by a short or upper-case id', () => {
    const head = '1a2b3c4d'.repeat(5);
    const f = facts([`Critique: Opus, clean, on head ${head}`]);
    for (const id of [head.slice(0, 7), head.slice(0, 20), head.toUpperCase()]) {
      f.comments = [
        owner(`Critique: Opus, clean, on head ${head}`),
        owner(`Critique: Sonnet, not clean, medium open, on head ${id}`),
      ];
      expect(decide(head, { ...f, pr: { ...f.pr, head } })).toEqual([
        `an owner Critique line on ${head} does not say clean: land only a head with no open high or medium finding`,
      ]);
    }
  });

  it('refuses a carry-over when a not-clean line names the carried head by a short, upper-case or later id', () => {
    const old = '1b2c3d4e'.repeat(5);
    const carry = `carry-over: comment-only diff since ${old}`;
    for (const bad of [old.slice(0, 7), old.toUpperCase(), `${SHA}..${old}`]) {
      const f = facts(
        [`Critique: Opus, clean, on head ${old}`, carry, `Critique: Sonnet, not clean, on ${bad}`],
        [ok(old, ['comment-only'])],
      );
      expect(decide(SHA, f)).toContain(
        `an owner Critique line on ${old} (carried over) does not say clean: land only a head with no open high or medium finding`,
      );
    }
  });

  it('refuses a head when a targeted check that names it later, as a range, is not clean', () => {
    expect(
      decide(
        SHA,
        facts([
          `Critique: Opus, clean, on head ${SHA}`,
          `Critique: Opus, targeted check of ${OLD}..${SHA}, not clean: medium finding open`,
        ]),
      ),
    ).toEqual([
      `an owner Critique line on ${SHA} does not say clean: land only a head with no open high or medium finding`,
    ]);
  });

  it('still lands the plain line, and a line whose first SHA is the landed head with other SHAs after it', () => {
    expect(decide(SHA, facts([`Critique: Opus, clean, on head ${SHA}`]))).toEqual([]);
    // #363's form: a full review on an older head, then a delta check of this one, first SHA the landed head.
    expect(
      decide(
        SHA,
        facts([
          `Critique: Opus 5.5, clean, on head ${SHA} (full review on ${OLD}; delta check of ${SHA}: a header comment and one test row)`,
        ]),
      ),
    ).toEqual([]);
  });

  it('refuses a Critique line on the landed head that tells of a carry-over (#373): that is its own line', () => {
    for (const words of [
      'carry-over from the reviewed head',
      'Carry over of the review',
      'carried over from before',
    ]) {
      const line = `Critique: Opus, clean, on head ${SHA}; ${words} ${OLD}, whose diff to this head is two docs lines`;
      expect(decide(SHA, facts([line]))).toEqual([missing, carryInLine]);
    }
  });

  it('keeps the not-clean refusal for such a line', () => {
    const reasons = decide(SHA, facts([`Critique: Opus, not clean, on head ${SHA}`]));
    expect(reasons).toContain(
      `an owner Critique line on ${SHA} does not say clean: land only a head with no open high or medium finding`,
    );
  });
});

describe('the carry-over line, exactly: carry-over: <kind> diff since <reviewed SHA>', () => {
  it.each([
    ['comment-only', `carry-over: comment-only diff since ${OLD}`, ['comment-only']],
    ['merge of main', `carry-over: merge of main diff since ${OLD}`, ['merge of main']],
    ['rename', `carry-over: rename diff since ${OLD}`, ['rename']],
    [
      'two kinds',
      `carry-over: rename + merge of main diff since ${OLD}`,
      ['merge of main', 'rename'],
    ],
    [
      'full stop, bold label, bullet',
      `- **Carry-over:** comment-only diff since ${OLD}.`,
      ['comment-only'],
    ],
  ])('reads %s', (_name, line, kinds) => {
    expect(parseCarryOvers([line])).toEqual([{ since: OLD, kinds }]);
  });

  it.each([
    ['an unknown kind', `carry-over: doc and test-type-only diff since ${OLD}`],
    ['a short SHA', `carry-over: comment-only diff since ${OLD.slice(0, 8)}`],
    ['text after the SHA', `carry-over: comment-only diff since ${OLD} (head ${SHA})`],
    ['text before the label', `Critique clean; carry-over: comment-only diff since ${OLD}`],
    ['"from … to …"', `carry-over: comment-only diff from ${OLD} to ${SHA}`],
    ['a longer SHA', `carry-over: comment-only diff since ${OLD}0`],
    ['an upper-case SHA', `carry-over: comment-only diff since ${OLD.toUpperCase()}`],
  ])('refuses %s', (_name, line) => {
    expect(parseCarryOvers([line])).toEqual([]);
  });

  it('reads each distinct carry-over once', () => {
    const line = `carry-over: comment-only diff since ${OLD}`;
    expect(parseCarryOvers([line, line])).toHaveLength(1);
  });
});

describe('decide: a critique of an older head counts through a verified carry-over line', () => {
  const critique = `Critique: Opus, clean, on head ${OLD}`;
  const carry = `carry-over: comment-only diff since ${OLD}`;

  it('lands a verified carry-over of the other model critique', () => {
    expect(decide(SHA, facts([critique, carry], [ok(OLD, ['comment-only'])]))).toEqual([]);
  });

  it('refuses one the lander could not verify, and says why', () => {
    expect(
      decide(
        SHA,
        facts(
          [critique, carry],
          [{ since: OLD, kinds: ['comment-only'], ok: false, why: 'src/a.ts changes code' }],
        ),
      ),
    ).toEqual([missing, `the carry-over since ${OLD} does not hold: src/a.ts changes code`]);
  });

  it('refuses one the lander never checked', () => {
    expect(decide(SHA, facts([critique, carry]))).toEqual([
      missing,
      `the carry-over since ${OLD} does not hold: it was not checked`,
    ]);
  });

  it('needs a carry-over line for the reviewed head of that critique', () => {
    const other = `carry-over: comment-only diff since ${MAIN_TIP}`;
    expect(decide(SHA, facts([critique, other], [ok(MAIN_TIP, ['comment-only'])]))).toEqual([
      missing,
    ]);
    // No carry-over line at all: the critique of the older head counts for nothing (as before).
    expect(decide(SHA, facts([critique], [ok(OLD, ['comment-only'])]))).toEqual([missing]);
  });

  it('needs the carried critique clean, by a model other than the author', () => {
    expect(
      decide(
        SHA,
        facts([`Critique: Opus, not clean, on head ${OLD}`, carry], [ok(OLD, ['comment-only'])]),
      ),
    ).toEqual([carriedNotClean, missing]);
    expect(
      decide(
        SHA,
        facts([`Critique: Sonnet, clean, on head ${OLD}`, carry], [ok(OLD, ['comment-only'])]),
      ),
    ).toEqual([missing]);
  });

  it('refuses a carry-over while any critique line of the reviewed head is not clean (a later finding)', () => {
    expect(
      decide(
        SHA,
        facts(
          [critique, `Critique: Opus, high finding open, on head ${OLD}`, carry],
          [ok(OLD, ['comment-only'])],
        ),
      ),
    ).toEqual([carriedNotClean]);
  });

  it('counts only the lander (a stranger carry-over line is no record)', () => {
    const all = facts([critique], [ok(OLD, ['comment-only'])]);
    all.comments.push({ association: 'NONE', login: 'someone', userId: 1, body: carry });
    expect(decide(SHA, all)).toEqual([missing]);
  });

  it('does not let a failed carry-over block a head that has its own clean critique', () => {
    expect(
      decide(
        SHA,
        facts(
          [critique, carry, `Critique: Opus, clean, on head ${SHA}`],
          [{ since: OLD, kinds: ['comment-only'], ok: false, why: 'x' }],
        ),
      ),
    ).toEqual([]);
  });
});
