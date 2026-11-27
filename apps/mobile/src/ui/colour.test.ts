// withAlpha (07 §3.8): a `#RRGGBB` theme colour at an opacity, for the state layers Paper draws from a content
// colour. Any other form (a short hex, an rgba token, a keyword) comes back as it is (the retro review's
// `#RRGGBB`-only note, B01b). These pin code that exists: the step's proof is a planted fault.
import { tokens } from '@cousj/design-tokens';
import { withAlpha } from './colour';

describe('withAlpha (07 §3.8)', () => {
  it('writes a #RRGGBB colour as rgba, each channel in its place, at the opacity', () => {
    expect(withAlpha('#232C69', 0.12)).toBe('rgba(35,44,105,0.12)');
  });

  it('reads a lower-case hex as the upper-case one', () => {
    expect(withAlpha('#232c69', 0.12)).toBe('rgba(35,44,105,0.12)');
  });

  it('takes the two ends of the opacity, 0 and 1', () => {
    expect(withAlpha('#232C69', 0)).toBe('rgba(35,44,105,0)');
    expect(withAlpha('#232C69', 1)).toBe('rgba(35,44,105,1)');
  });

  it.each([
    ['a short hex', '#FFF'],
    ['an rgba token', tokens.color.sys.surfaceDisabled],
    ['a keyword', 'transparent'],
  ])('gives %s back unchanged', (_form, colour) => {
    expect(withAlpha(colour, 0.12)).toBe(colour);
  });

  it('reads the rgba token as an rgba(...) string, so the case above is a real one', () => {
    expect(tokens.color.sys.surfaceDisabled).toMatch(/^rgba\(/u);
  });
});
