// The shared state values (07 §3.8, §3.3; B05b part 5a): the ripple, the disabled opacity, React Native's
// "no cap" and the props that hide a node from the screen reader live in state.ts, and the rail below keeps
// every other file of src/ui, sub-folders included, from writing its own copy of the ripple, the no-cap
// constant or the hidden props.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DISABLED, NO_CAP, RIPPLE, hiddenFromAccessibility, hiddenIf } from './state';

describe('the shared state values (07 §3.8)', () => {
  it('holds the ripple at 12 % of the content colour', () => {
    expect(RIPPLE).toBe(0.12);
  });

  it('holds disabled content at 38 %', () => {
    expect(DISABLED).toBe(0.38);
  });

  it('holds React Native\'s "no cap" for maxFontSizeMultiplier (07 §3.3)', () => {
    expect(NO_CAP).toBe(0);
  });

  it('hides a decorative node with the three props, for both platforms', () => {
    expect(hiddenFromAccessibility).toEqual({
      accessible: false,
      accessibilityElementsHidden: true,
      importantForAccessibility: 'no-hide-descendants',
    });
  });
});

describe('hiddenIf: a node hidden behind a flag', () => {
  it('hides the node on both platforms when the flag is true', () => {
    expect(hiddenIf(true)).toEqual(hiddenFromAccessibility);
  });

  it('leaves the node to the screen reader when the flag is false', () => {
    expect(hiddenIf(false)).toEqual({
      accessible: true,
      accessibilityElementsHidden: false,
      importantForAccessibility: 'yes',
    });
  });
});

describe('the rail: state.ts is the only file of src/ui that writes these values', () => {
  const COPIES: [string, RegExp][] = [
    ["the ripple's 0.12", /\b0\.12\b/u],
    ["'no-hide-descendants'", /no-hide-descendants/u],
    ['accessibilityElementsHidden', /accessibilityElementsHidden/u],
    ['a local NO_CAP', /\bconst NO_CAP\b/u],
  ];

  /** Every source file of src/ui but state.ts; the tests are not sources. */
  const sources = readdirSync(__dirname, { recursive: true, encoding: 'utf8' })
    .filter((name) => /\.tsx?$/u.test(name) && !/\.test\.tsx?$/u.test(name) && name !== 'state.ts')
    .sort();

  it('reads the components of src/ui', () => {
    expect(sources).toEqual(expect.arrayContaining(['AppButton.tsx', 'Card.tsx', 'colour.ts']));
    expect(sources).not.toContain('state.ts');
  });

  it('finds no copy in any other file', () => {
    const copies = sources.flatMap((name) => {
      const text = readFileSync(join(__dirname, name), 'utf8');
      return COPIES.filter(([, pattern]) => pattern.test(text)).map(([what]) => `${name}: ${what}`);
    });
    expect(copies).toEqual([]);
  });
});
