// VerifiedBadge (07 §5.7, S0-35, S0-38): the earned mark. Inline, the check icon alone named "Verified";
// on the person card, the check and the word with its explainer line. When `verified` is false it renders
// nothing at all: no "New" tag, no grey icon, no space kept.
import { tokens } from '@cousj/design-tokens';
import { icons } from '@cousj/design-tokens/icons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { screen } from '@testing-library/react-native';
import { renderWithI18n, visibleTexts } from '../test/render';
import { VerifiedBadge } from './VerifiedBadge';

const { ext, sys } = tokens.color;
const CHECK = String.fromCodePoint(
  (MaterialCommunityIcons.glyphMap as Record<string, number>)[icons.verified.mdi] ?? 0,
);

describe('VerifiedBadge (07 §5.7)', () => {
  it('inline: the 18 dp teal check, an image named "Verified"', async () => {
    await renderWithI18n(<VerifiedBadge verified variant="inline" />);
    const check = screen.getByRole('image', { name: 'Verified' });
    expect(check).toHaveStyle({ fontSize: tokens.size.iconSm, color: ext.success });
    expect(visibleTexts().filter((text) => text !== CHECK)).toEqual([]);
  });

  it('inline inside a row that is read as one: the check is hidden', async () => {
    await renderWithI18n(<VerifiedBadge verified variant="inline" decorative />);
    expect(screen.queryByRole('image', { name: 'Verified' })).toBeNull();
    expect(screen.getByText(CHECK, { includeHiddenElements: true })).toBeTruthy();
  });

  it('card: the check, the word and the explainer line', async () => {
    await renderWithI18n(<VerifiedBadge verified variant="card" />);
    expect(screen.getByText('Verified')).toHaveStyle({ color: ext.success });
    expect(screen.getByText('Has completed a trip on CoUSJ')).toHaveStyle({
      color: sys.onSurfaceVariant,
    });
    expect(screen.getByText(CHECK, { includeHiddenElements: true })).toHaveStyle({
      color: ext.success,
    });
  });

  it.each(['inline', 'card'] as const)(
    '%s, not earned: nothing renders, no "Verified" and no "New"',
    async (variant) => {
      await renderWithI18n(<VerifiedBadge verified={false} variant={variant} />);
      expect(visibleTexts()).toEqual([]);
      expect(screen.queryAllByLabelText(/Verified|New/, { includeHiddenElements: true })).toEqual(
        [],
      );
      expect(screen.queryAllByText(/Verified|New/, { includeHiddenElements: true })).toEqual([]);
    },
  );
});
