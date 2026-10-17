import { describe, expect, it } from 'vitest';
import { checkFsCoverage, countTodos } from './check.ts';

const f = (id: string, rcm: string[]): Record<string, unknown> => ({
  id,
  slug: id.toLowerCase(),
  rcm,
});

describe('checkFsCoverage (design 09 §9.4)', () => {
  const rcmIds = new Set(['F-01', 'ADD-DOC-FEAT']);
  const has = (path: string): boolean => path !== 'docs/fs/FS-02-fs-02.md';

  it('accepts features with a card and known rows', () => {
    expect(checkFsCoverage([f('FS-01', ['F-01'])], rcmIds, has)).toEqual([]);
  });

  it('refuses a feature without its card, without a row, or naming an unknown row', () => {
    expect(checkFsCoverage([f('FS-02', ['F-01'])], rcmIds, has)).toHaveLength(1);
    expect(checkFsCoverage([f('FS-01', [])], rcmIds, has)).toHaveLength(1);
    expect(checkFsCoverage([f('FS-01', ['F-99'])], rcmIds, has)).toHaveLength(1);
  });

  it('refuses duplicate feature ids', () => {
    expect(checkFsCoverage([f('FS-01', ['F-01']), f('FS-01', ['F-01'])], rcmIds, has)).toHaveLength(
      1,
    );
  });
});

describe('countTodos', () => {
  it('counts the TODO(docs) stub markers', () => {
    expect(countTodos('a TODO(docs): x\nTODO(docs): y\nTODO: not counted')).toBe(2);
  });
});
