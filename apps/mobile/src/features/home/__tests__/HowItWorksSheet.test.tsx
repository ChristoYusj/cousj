// M11, the "How CoUSJ works" sheet's content (05 M11, S0-88; a11y-annotations M11 and P9; B24): the title,
// which is also the sheet's accessible name, three numbered steps in order, each title a header, and a
// filled "Got it", the only control (no Close: only Got it closes the sheet). The modal sheet around it
// comes with the Home screen. Every text is read through its i18n key.
import { tokens } from '@cousj/design-tokens';
import en from '@cousj/i18n/en.json';
import {
  fireEvent,
  isHiddenFromAccessibility,
  screen,
  within,
} from '@testing-library/react-native';
import { Dimensions, StyleSheet, type ViewStyle } from 'react-native';
import type { TestInstance } from 'test-renderer';
import { renderWithI18n, visibleTexts } from '../../../test/render';
import { expectTouchTarget } from '../../../test/touch-target';
import { HowItWorksSheet } from '../components/HowItWorksSheet';

const { sys } = tokens.color;
const catalogue: Record<string, string | undefined> = en;
/** The English text of a key; a key missing from the catalogue fails here, not as `undefined`. */
const text = (key: string): string => {
  const value = catalogue[key];
  if (value === undefined) throw new Error(`en.json has no ${key}`);
  return value;
};

const TITLE = 'home.howItWorks.title';
const STEPS = [
  ['home.howItWorks.step1.title', 'home.howItWorks.step1.body'],
  ['home.howItWorks.step2.title', 'home.howItWorks.step2.body'],
  ['home.howItWorks.step3.title', 'home.howItWorks.step3.body'],
] as const;
const GOT_IT = 'common.gotIt';

/** The words on screen, without the steps' numbers. */
const words = () => visibleTexts().filter((value) => !/^\d+$/.test(value));
const gotIt = () => screen.getByRole('button', { name: text(GOT_IT) });

describe('HowItWorksSheet (05 M11, S0-88)', () => {
  afterEach(() => jest.restoreAllMocks());

  it("has the title as a header, and the title is the sheet's accessible name", async () => {
    await renderWithI18n(<HowItWorksSheet onGotIt={jest.fn()} />);
    expect(screen.getByRole('header', { name: text(TITLE) })).toBeOnTheScreen();
    const sheet = screen.getByTestId('home.howItWorks');
    expect(sheet).toHaveProp('accessibilityLabel', text(TITLE));
    expect(sheet).toHaveStyle({ backgroundColor: sys.surface });
  });

  it('shows the three steps in order, numbered 1 to 3, each title a header, as a list', async () => {
    await renderWithI18n(<HowItWorksSheet onGotIt={jest.fn()} />);
    expect(words()).toEqual([text(TITLE), ...STEPS.flat().map(text), text(GOT_IT)]);
    const list = screen.getByTestId('home.howItWorks.steps');
    expect(list).toHaveProp('accessibilityRole', 'list');
    STEPS.forEach(([title], index) => {
      expect(within(list).getByRole('header', { name: text(title) })).toBeOnTheScreen();
      // The number is drawn, not read: the list gives the order.
      const number = screen.getByTestId(`home.howItWorks.step${index + 1}.number`, {
        includeHiddenElements: true,
      });
      expect(number).toHaveTextContent(String(index + 1));
      expect(isHiddenFromAccessibility(number)).toBe(true);
    });
  });

  it('has one control, a filled 48 dp Got it, which calls onGotIt once (no Close)', async () => {
    const onGotIt = jest.fn();
    await renderWithI18n(<HowItWorksSheet onGotIt={onGotIt} />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: text('common.close') })).toBeNull();
    expect(gotIt().parent).toHaveStyle({ backgroundColor: sys.primary });
    expectTouchTarget(gotIt());
    await fireEvent.press(gotIt());
    expect(onGotIt).toHaveBeenCalledTimes(1);
  });

  it('at 200 % text: it scrolls, and no text is cut to a line count or held in a fixed height', async () => {
    jest
      .spyOn(Dimensions, 'get')
      .mockReturnValue({ width: 320, height: 640, scale: 2, fontScale: 2 });
    await renderWithI18n(<HowItWorksSheet onGotIt={jest.fn()} />);
    const sheet = screen.getByTestId('home.howItWorks');
    expect(sheet.type).toBe('RCTScrollView');
    expect(words()).toHaveLength(8);
    const nodes: TestInstance[] = [sheet, ...sheet.findAll(() => true)];
    for (const node of nodes) {
      if (typeof node.type !== 'string') continue;
      const style: ViewStyle = StyleSheet.flatten(node.props['style'] as ViewStyle) ?? {};
      expect([node.type, style.height, style.maxHeight]).toEqual([node.type, undefined, undefined]);
      expect([node.type, style.overflow]).not.toEqual([node.type, 'hidden']);
      if (node.type === 'Text') expect(node.props['numberOfLines']).toBeUndefined();
    }
  });

  it('shows no hard-coded text under the pseudo-locale (05 §13.2)', async () => {
    await renderWithI18n(<HowItWorksSheet onGotIt={jest.fn()} />, { pseudo: true });
    expect(words()).toHaveLength(8);
    for (const value of words()) expect(value).toMatch(/^\[[^A-Za-z]*\]$/);
  });
});
