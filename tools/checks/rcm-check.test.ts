import { describe, expect, it } from 'vitest';
import { checkRcm, rcmIdsOf } from './rcm-check.ts';

const exists = (path: string): boolean => path === 'docs/td/02-architecture.md';

const doc = (rows: unknown[]): unknown => ({ version: 1, rows });
const row = (over: Record<string, unknown>): Record<string, unknown> => ({
  id: 'F-01',
  source: 'brief',
  text: 'x',
  status: 'planned',
  steps: ['B07'],
  evidence: [],
  ...over,
});

describe('checkRcm (design 09 §9.4, §9.2)', () => {
  it('accepts planned rows without evidence', () => {
    expect(checkRcm(doc([row({})]), exists).findings).toEqual([]);
  });

  it('refuses a missing or unknown status, source or field', () => {
    expect(checkRcm(doc([row({ status: 'maybe' })]), exists).findings).toHaveLength(1);
    expect(checkRcm(doc([row({ source: 'other' })]), exists).findings).toHaveLength(1);
    expect(checkRcm(doc([{ id: 'F-01' }]), exists).findings.length).toBeGreaterThan(0);
    expect(checkRcm({ version: 2, rows: [] }, exists).findings).toHaveLength(1);
  });

  it('refuses duplicate ids', () => {
    expect(checkRcm(doc([row({}), row({})]), exists).findings).toHaveLength(1);
  });

  it('refuses a done row without evidence, or with a path that does not exist', () => {
    expect(checkRcm(doc([row({ status: 'done' })]), exists).findings).toHaveLength(1);
    expect(
      checkRcm(doc([row({ status: 'done', evidence: ['nope.md'] })]), exists).findings,
    ).toHaveLength(1);
    expect(
      checkRcm(doc([row({ status: 'done', evidence: ['docs/td/02-architecture.md'] })]), exists)
        .findings,
    ).toEqual([]);
  });

  it('refuses an ADD-DOC row without an existing evidence path, whatever its status', () => {
    const add = { id: 'ADD-DOC-ARCH', source: 'addendum' };
    expect(checkRcm(doc([row(add)]), exists).findings).toHaveLength(1);
    expect(
      checkRcm(doc([row({ ...add, evidence: ['docs/td/02-architecture.md'] })]), exists).findings,
    ).toEqual([]);
  });

  it('lists every ADD row with its status', () => {
    const r = checkRcm(doc([row({}), row({ id: 'ADD-AUTH', source: 'addendum' })]), exists);
    expect(r.addRows).toEqual([{ id: 'ADD-AUTH', status: 'planned' }]);
  });
});

describe('checkRcm with the step list', () => {
  it('refuses a step id that is not a step', () => {
    const steps = new Set(['B07', 'B08']);
    expect(checkRcm(doc([row({ steps: ['B07', 'B7O'] })]), exists, steps).findings).toEqual([
      'F-01: unknown step B7O',
    ]);
  });

  it('still lists an ADD row whose evidence is malformed', () => {
    const result = checkRcm(doc([row({ id: 'ADD-DOC', evidence: 'docs' })]), exists);
    expect(result.addRows).toEqual([{ id: 'ADD-DOC', status: 'planned' }]);
  });
});

describe('rcmIdsOf (Codex, B01b)', () => {
  it('skips rows that are not objects instead of crashing, so docs:check can report them', () => {
    expect(rcmIdsOf({ version: 1, rows: [null, { id: 'F-01' }, 'x'] })).toEqual(new Set(['F-01']));
    expect(rcmIdsOf(null)).toEqual(new Set());
  });
});

describe('checkRcm, more malformed input (B02c coverage)', () => {
  it('reports an empty file and an empty row', () => {
    expect(checkRcm(null, () => true).findings).toEqual([
      'docs/rcm.yaml: version must be 1',
      'docs/rcm.yaml: rows must be a list',
    ]);
    expect(checkRcm({ version: 1, rows: [null] }, () => true).findings).toEqual([
      'docs/rcm.yaml row 1: id "" is missing or malformed',
    ]);
  });
});
