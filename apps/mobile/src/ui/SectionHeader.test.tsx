// SectionHeader (07 §5.13; B31): a section's title in the titleSmall role (sectionTitle on Android), from
// a string the caller has translated, in onSurfaceVariant as every board draws its section titles (S6, S8,
// S11), with a 16 dp logical start padding from the space tokens, read as a header. Queried by role and name.
import { tokens } from '@cousj/design-tokens';
import { screen } from '@testing-library/react-native';
import { Platform, StyleSheet, type TextStyle } from 'react-native';
import { renderWithI18n } from '../test/render';
import { textStyle } from './AppText';
import { SectionHeader } from './SectionHeader';

// A caller's translated string; the lint refuses a literal in a visible prop, so it comes as a constant.
const TITLE = 'Riding with you';

describe('SectionHeader (07 §5.13)', () => {
  it('is a header named by its title', async () => {
    await renderWithI18n(<SectionHeader title={TITLE} />);
    expect(screen.getByRole('header', { name: TITLE })).toBeOnTheScreen();
    expect(screen.getAllByRole('header')).toHaveLength(1);
  });

  it('draws the title in the sectionTitle role (titleSmall on Android), in onSurfaceVariant like the boards', async () => {
    await renderWithI18n(<SectionHeader title={TITLE} />);
    const os = Platform.OS === 'ios' ? 'ios' : 'android';
    expect(screen.getByText(TITLE)).toHaveStyle({
      ...textStyle('sectionTitle', os),
      color: tokens.color.sys.onSurfaceVariant,
    });
    expect(textStyle('sectionTitle', 'android')).toMatchObject({ fontSize: 14, lineHeight: 20 });
  });

  it('pads 16 dp at the start from the space tokens, a logical value, never paddingLeft', async () => {
    await renderWithI18n(<SectionHeader title={TITLE} testID="section" />);
    const header = screen.getByTestId('section');
    expect(tokens.space['4']).toBe(16);
    expect(header).toHaveStyle({ paddingStart: tokens.space['4'] });
    // The keys are read as strings: the lint refuses a physical key in an object literal (09 §2.6).
    expect(Object.keys(StyleSheet.flatten(header.props.style as TextStyle) ?? {})).not.toContain(
      'paddingLeft',
    );
  });
});
