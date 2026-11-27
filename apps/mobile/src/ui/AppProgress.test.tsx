// AppProgress (07 §5.10, §5.11 "Loading", §11.3; S0-73): Paper's ActivityIndicator in primary, the small
// spinner the "Signing you in…" screen draws beside its text. Beside a text it is decorative and hidden from
// the screen reader; alone, it is a progress bar with the name it is given, and busy. Indeterminate only.
import { tokens } from '@cousj/design-tokens';
import { isHiddenFromAccessibility, screen } from '@testing-library/react-native';
import { StyleSheet, type ViewStyle } from 'react-native';
import { renderWithI18n } from '../test/render';
import { AppProgress, type AppProgressProps } from './AppProgress';
import { hiddenFromAccessibility } from './state';

const LABEL = 'Signing you in';
const ID = 'app-progress';
const { sys } = tokens.color;

const box = () => screen.getByTestId(ID, { includeHiddenElements: true });
/** The arcs Paper draws: the views with a border in the given colour. */
const arcs = (colour: string) =>
  box().queryAll(
    (node) =>
      (StyleSheet.flatten(node.props['style'] as ViewStyle | undefined) ?? {}).borderColor ===
      colour,
  );

describe('AppProgress (07 §5.10, §5.11)', () => {
  it('draws the spinner in primary', async () => {
    await renderWithI18n(<AppProgress />);
    expect(arcs(sys.primary).length).toBeGreaterThan(0);
  });

  it('is the small spinner: 18 dp, as the Signing you in screen draws it (S0-73)', async () => {
    await renderWithI18n(<AppProgress />);
    expect(box()).toHaveStyle({ width: tokens.size.iconSm, height: tokens.size.iconSm });
  });

  it('is decorative with no label: hidden from the screen reader on both platforms', async () => {
    await renderWithI18n(<AppProgress />);
    expect(isHiddenFromAccessibility(box())).toBe(true);
    expect(box().props).toMatchObject(hiddenFromAccessibility);
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('is a busy progress bar with its name when it is given a label', async () => {
    await renderWithI18n(<AppProgress accessibilityLabel={LABEL} />);
    const progress = screen.getByRole('progressbar', { name: LABEL });
    expect(progress).toBeBusy();
    expect(isHiddenFromAccessibility(progress)).toBe(false);
  });

  it('is indeterminate only: its props take no progress value', () => {
    // @ts-expect-error -- no determinate form (07 §5.10)
    const determinate: AppProgressProps = { progress: 0.5 };
    expect(determinate).toEqual({ progress: 0.5 });
  });
});
