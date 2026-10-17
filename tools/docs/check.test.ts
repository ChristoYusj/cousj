import { describe, expect, it } from 'vitest';
import { checkFsCoverage, countTodos, orphanCards } from './check.ts';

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

describe('orphanCards', () => {
  it('refuses an FS card that no docs/features.yaml entry generates', () => {
    const generated = new Set(['docs/fs/FS-01-sign-in.md']);
    const paths = ['docs/fs/FS-01-sign-in.md', 'docs/fs/FS-02-old-name.md', 'docs/fs/_template.md'];
    expect(orphanCards(paths, generated)).toEqual([
      'docs/fs/FS-02-old-name.md: no docs/features.yaml entry generates this card (rename or delete it)',
    ]);
  });
});

describe('countTodos', () => {
  it('counts the TODO(docs) stub markers', () => {
    expect(countTodos('a TODO(docs): x\nTODO(docs): y\nTODO: not counted')).toBe(2);
  });
});
