import { Text, View } from 'react-native';
import { render } from '@testing-library/react-native';
import { cousjTheme, useAppTheme } from '../theme/theme';
import { glyphOf, renderWithI18n, spokenTexts, visibleTexts } from './render';

const OUTER = 'Outer words';
const INNER = 'Inner words';

describe('visibleTexts: every string on screen (review round 1)', () => {
  it('sees the text of a Text nested inside another', async () => {
    await render(
      <Text>
        {OUTER}
        <Text>{INNER}</Text>
      </Text>,
    );
    expect(visibleTexts()).toEqual([OUTER, INNER]);
  });
});

describe('spokenTexts: the strings a screen reader reaches (B26)', () => {
  it('leaves out a text hidden from the screen reader', async () => {
    await render(
      <View>
        <Text>{OUTER}</Text>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Text>{INNER}</Text>
        </View>
      </View>,
    );
    expect(visibleTexts()).toEqual([OUTER, INNER]);
    expect(spokenTexts()).toEqual([OUTER]);
  });
});

describe('glyphOf: the character AppIcon draws (B26)', () => {
  it('gives one private-use character per name, a different one for each', async () => {
    const check = await glyphOf('verified');
    const lock = await glyphOf('held');
    expect(check).toMatch(/^\p{Co}$/u);
    expect(lock).toMatch(/^\p{Co}$/u);
    expect(check).not.toBe(lock);
  });
});

describe('renderWithI18n: the providers of the root layout (B05b)', () => {
  it('provides cousjTheme, as the root layout does (07 §11.1)', async () => {
    const seen: { theme?: ReturnType<typeof useAppTheme> } = {};
    function Probe() {
      seen.theme = useAppTheme();
      return null;
    }
    await renderWithI18n(<Probe />);
    expect(seen.theme?.colors).toEqual(cousjTheme.colors);
    expect(seen.theme?.fonts).toEqual(cousjTheme.fonts);
    expect(seen.theme?.radius).toBe(cousjTheme.radius);
  });
});
