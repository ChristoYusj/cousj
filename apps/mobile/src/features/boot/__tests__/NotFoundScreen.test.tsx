// M68 "Not found / unavailable" (05 §5 M68, §12.2): one sentence and "Go to Home", for bad deep links,
// `not_found` and blocked contexts; it never says why. A pure screen: Go to Home is a prop.
import { fireEvent, isHiddenFromAccessibility, screen } from '@testing-library/react-native';
import { glyphOf } from '../../../test/glyph';
import { renderWithI18n, visibleTexts } from '../../../test/render';
import { expectTouchTarget } from '../../../test/touch-target';
import { NotFoundScreen } from '../screens/NotFoundScreen';

const LINE = "This page isn't available. It may have been cancelled or you may not have access.";
const HOME = 'Go to Home';

/** The words on screen, without the icon font's glyphs (private-use characters). */
const words = () => visibleTexts().filter((text) => !/^\p{Co}+$/u.test(text));

describe('NotFoundScreen: M68', () => {
  it('shows the one sentence and one way forward, under a decorative icon tile', async () => {
    const info = await glyphOf('status.info');
    await renderWithI18n(<NotFoundScreen onGoHome={jest.fn()} />);
    expect(words()).toEqual([LINE, HOME]);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    const tile = screen.getByTestId('not-found-state-tile', { includeHiddenElements: true });
    expect(tile).toHaveTextContent(info);
    expect(isHiddenFromAccessibility(tile)).toBe(true);
  });

  it('never says "blocked" (05 §5 M68)', async () => {
    await renderWithI18n(<NotFoundScreen onGoHome={jest.fn()} />);
    expect(words().join(' ')).not.toMatch(/block/i);
  });

  it('"Go to Home" is a 48 dp button that calls onGoHome', async () => {
    const onGoHome = jest.fn();
    await renderWithI18n(<NotFoundScreen onGoHome={onGoHome} />);
    const home = screen.getByRole('button', { name: HOME });
    expectTouchTarget(home);
    await fireEvent.press(home);
    expect(onGoHome).toHaveBeenCalledTimes(1);
  });

  it('shows no hard-coded text under the pseudo-locale (05 §13.2)', async () => {
    await renderWithI18n(<NotFoundScreen onGoHome={jest.fn()} />, { pseudo: true });
    expect(words()).toHaveLength(2);
    for (const text of words()) expect(text).toMatch(/^\[[^A-Za-z]*\]$/);
  });
});
