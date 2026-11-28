// Test helpers (05 §2, src/test): render with the app's i18n set-up, the theme of the root layout (B05b)
// and, as Expo Router's root does, a safe-area provider (no insets unless a test gives its own, B04d); and
// read every text on screen.
import type { AppIconName } from '@cousj/design-tokens/icons';
import en from '@cousj/i18n/en.json';
import { render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { I18nextProvider } from 'react-i18next';
import { SafeAreaProvider } from 'react-native-safe-area-context';
// The library's own test metrics: a 320 × 640 window with no insets.
import safeArea from 'react-native-safe-area-context/jest/mock';
import { createI18n } from '../lib/i18n';
import { AppThemeProvider } from '../theme/AppThemeProvider';
import { AppIcon } from '../ui';

export async function renderWithI18n(ui: ReactElement, options: { pseudo?: boolean } = {}) {
  const i18n = await createI18n(en, options);
  return render(
    <SafeAreaProvider initialMetrics={safeArea.initialWindowMetrics}>
      <AppThemeProvider>
        <I18nextProvider i18n={i18n}>{ui}</I18nextProvider>
      </AppThemeProvider>
    </SafeAreaProvider>,
  );
}

interface Node {
  type: string;
  children: (Node | string)[] | null;
}

/** Every string a Text element shows, in screen order. */
export function visibleTexts(): string[] {
  const texts: string[] = [];
  const visit = (node: Node | Node[] | string | null): void => {
    if (node === null || typeof node === 'string') return;
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (node.type === 'Text') {
      texts.push((node.children ?? []).filter((child) => typeof child === 'string').join(''));
    }
    // A Text nested in another shows its own words, so it is read as well (review round 1).
    (node.children ?? []).forEach(visit);
  };
  visit(screen.toJSON());
  return texts;
}

/** The strings a screen reader can reach, in screen order: no icon glyph or avatar initials (B26). */
export function spokenTexts(): string[] {
  return screen
    .queryAllByText(/[\s\S]/u)
    .map((node) => node.children.filter((child) => typeof child === 'string').join(''));
}

/**
 * The character AppIcon draws for a semantic name, read from AppIcon itself, so a screen's test can find an
 * icon without importing the icon set (the UI rails of packages/config/eslint.js). Renders and unmounts.
 */
export async function glyphOf(name: AppIconName): Promise<string> {
  await renderWithI18n(<AppIcon name={name} />);
  const icon = screen.getByText(/\p{Co}/u, { includeHiddenElements: true });
  const glyph = icon.children.filter((child) => typeof child === 'string').join('');
  await screen.unmount();
  return glyph;
}
