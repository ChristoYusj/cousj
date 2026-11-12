// The theme at the app's root (07 §11.1): Paper's provider with cousjTheme, Paper's animations off while the
// OS asks for reduced motion, and Expo Router's navigation theme adapted from cousjTheme, so headers,
// backgrounds and transitions match.
//
// Paper 5.15.3's PaperProvider sets theme.animation.scale itself, to 1 whenever a theme is given (it listens
// for reduced motion only when it has no theme; PaperProvider.tsx), so the scale is set by an inner
// ThemeProvider of Paper's, which its components read. Listed in src/ui/OVERRIDES.md.
import { DefaultTheme, ThemeProvider as NavigationThemeProvider, type Theme } from 'expo-router';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { AccessibilityInfo } from 'react-native';
import { PaperProvider, ThemeProvider, adaptNavigationTheme } from 'react-native-paper';
import { cousjTheme } from './theme';

// Expo Router types its colours as ColorValue; its default theme's colours are plain strings, as Paper's
// adaptNavigationTheme asks.
const navigationBase = DefaultTheme as Omit<Theme, 'colors'> & {
  colors: { [K in keyof Theme['colors']]: string };
};
const { LightTheme: adapted } = adaptNavigationTheme({
  reactNavigationLight: navigationBase,
  materialLight: cousjTheme,
});
// Paper's return type drops the fonts it adapts; the spread keeps them and Expo Router's own keys.
const navigationTheme: Theme = { ...DefaultTheme, ...adapted };

/** Whether the OS asks for reduced motion, kept up to date while the app runs. */
function useReduceMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let live = true;
    let heard = false; // a change heard before the first answer wins over it
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      heard = true;
      setReduced(enabled);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (live && !heard) setReduced(enabled);
    });
    return () => {
      live = false;
      subscription.remove();
    };
  }, []);
  return reduced;
}

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const reduceMotion = useReduceMotion();
  const theme = useMemo(
    () => ({ ...cousjTheme, animation: { ...cousjTheme.animation, scale: reduceMotion ? 0 : 1 } }),
    [reduceMotion],
  );
  return (
    <PaperProvider theme={cousjTheme}>
      <ThemeProvider theme={theme}>
        <NavigationThemeProvider value={navigationTheme}>{children}</NavigationThemeProvider>
      </ThemeProvider>
    </PaperProvider>
  );
}
