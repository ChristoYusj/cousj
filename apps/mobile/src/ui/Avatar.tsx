// Avatar (07 §5.13, 05 §4.6): Paper's Avatar.Text, the initials of a member's full name in the navy ink on
// the navy tint (primaryContainer / onPrimaryContainer), 32, 40 or 64 dp. It always sits beside the name,
// so the screen reader skips it. The photo of X1 (Avatar.Image, the initials as its fallback) comes with X1.
import { Avatar as PaperAvatar } from 'react-native-paper';
import { useAppTheme } from '../theme/theme';

const SIZE = { sm: 'avatarSm', md: 'avatarMd', lg: 'avatarLg' } as const;

/** The first letter of the first and of the last word of a name, upper case ("Léa Azar" → "LA"). */
export function initials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/u)
    .filter((word) => word !== '');
  const first = words[0];
  if (first === undefined) return '';
  const last = words.length > 1 ? words[words.length - 1] : undefined;
  // Array.from takes a letter by its code point, so an accented capital stays whole.
  const letter = (word: string | undefined) => (word === undefined ? '' : Array.from(word)[0]);
  return `${letter(first) ?? ''}${letter(last) ?? ''}`.toLocaleUpperCase();
}

export interface AvatarProps {
  /** The member's full name, shown beside the avatar. */
  name: string;
  size?: keyof typeof SIZE;
  testID?: string;
}

export function Avatar({ name, size = 'md', testID = 'avatar' }: AvatarProps) {
  const theme = useAppTheme();
  return (
    <PaperAvatar.Text
      label={initials(name)}
      size={theme.size[SIZE[size]]}
      color={theme.colors.onPrimaryContainer}
      style={{ backgroundColor: theme.colors.primaryContainer }}
      testID={testID}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
