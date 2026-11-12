// Avatar (07 §5.13, 05 §4.6): Paper's Avatar.Text with the initials of a full name on primaryContainer,
// 32 / 40 / 64 dp; it sits beside the name, so the screen reader skips it.
import { tokens } from '@cousj/design-tokens';
import { isHiddenFromAccessibility, screen } from '@testing-library/react-native';
import { renderWithI18n } from '../test/render';
import { Avatar, initials } from './Avatar';

const { sys } = tokens.color;

describe('Avatar (07 §5.13)', () => {
  it.each([
    ['Karim Haddad', 'KH'],
    ['Léa Azar', 'LA'],
    ['Maya Khoury', 'MK'],
    ['  jad   tannous ', 'JT'],
    ['Marie-Joëlle Abou Jaoudé', 'MJ'],
    ['Élie Saad', 'ÉS'],
    ['Yara', 'Y'],
    ['', ''],
  ])('takes the initials of %p: %p', (name, expected) => {
    expect(initials(name)).toBe(expected);
  });

  it.each([
    ['sm', tokens.size.avatarSm],
    ['md', tokens.size.avatarMd],
    ['lg', tokens.size.avatarLg],
  ] as const)('draws size %s at %d dp, navy tint with navy initials', async (size, dp) => {
    await renderWithI18n(<Avatar name="Maya Khoury" size={size} testID="avatar" />);
    expect(screen.getByTestId('avatar', { includeHiddenElements: true })).toHaveStyle({
      width: dp,
      height: dp,
      backgroundColor: sys.primaryContainer,
    });
    expect(screen.getByText('MK', { includeHiddenElements: true })).toHaveStyle({
      color: sys.onPrimaryContainer,
    });
  });

  it('is 40 dp by default and hidden from the screen reader', async () => {
    await renderWithI18n(<Avatar name="Maya Khoury" testID="avatar" />);
    const avatar = screen.getByTestId('avatar', { includeHiddenElements: true });
    expect(avatar).toHaveStyle({ width: tokens.size.avatarMd });
    expect(isHiddenFromAccessibility(avatar)).toBe(true);
    expect(screen.queryByText('MK')).toBeNull();
  });
});
