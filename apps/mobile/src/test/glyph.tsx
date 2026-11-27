// The glyph AppIcon draws for a semantic name, for a screen's test to pin its icon: a file outside
// src/ui may not import the icon set (07 §11.4), so the glyph is read from AppIcon itself.
import type { AppIconName } from '@cousj/design-tokens/icons';
import { screen } from '@testing-library/react-native';
import { AppIcon } from '../ui';
import { renderWithI18n } from './render';

export async function glyphOf(name: AppIconName): Promise<string> {
  const { unmount } = await renderWithI18n(<AppIcon name={name} testID="glyph-probe" />);
  const probe = screen.getByTestId('glyph-probe', { includeHiddenElements: true });
  // The icon font's Text holds the glyph first, then the children it was given (none).
  const glyph = String([(probe.props as { children: unknown }).children].flat()[0]);
  await unmount();
  // One character of the icon font's private-use area.
  expect(glyph).toMatch(/^\p{Co}$/u);
  return glyph;
}
