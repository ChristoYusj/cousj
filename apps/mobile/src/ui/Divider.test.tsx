// Divider (07 §5.13; B31): Paper's Divider in outlineVariant, decorative, so the screen reader skips it.
import { tokens } from '@cousj/design-tokens';
import { screen } from '@testing-library/react-native';
import { renderWithI18n } from '../test/render';
import { Divider } from './Divider';

describe('Divider (07 §5.13)', () => {
  it('draws a line in outlineVariant', async () => {
    await renderWithI18n(<Divider testID="line" />);
    expect(screen.getByTestId('line', { includeHiddenElements: true })).toHaveStyle({
      backgroundColor: tokens.color.sys.outlineVariant,
    });
  });

  it('is hidden from the screen reader', async () => {
    await renderWithI18n(<Divider testID="line" />);
    expect(screen.getByTestId('line', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByTestId('line')).toBeNull();
  });

  it('is named "divider" by default', async () => {
    await renderWithI18n(<Divider />);
    expect(screen.getByTestId('divider', { includeHiddenElements: true })).toBeTruthy();
  });
});
