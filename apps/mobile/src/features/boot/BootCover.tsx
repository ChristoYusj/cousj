// M01's cover over the routes (05 M01, S0-73, S0-82; issue #208). The root Stack stays mounted (expo-router
// needs its navigator, and the auth callback must keep running), so M01's states are drawn over it:
// - the first boot (no state yet): the splash, USJ's logo alone, then "Starting…" once the native splash's
//   3 s have passed (05 M01: "if the calls are slow, an in-app boot screen that repeats the splash");
// - unreachable: "We can't reach CoUSJ right now." with Try again (useBoot().retry) and Get help. While Try
//   again runs (the state is null again) the same page stays, its button busy.
// A later run that a page starts (M06's Continue) does not cover that page: the page shows its own busy state.
// The unguarded paths (auth/callback, help, legal, emergency) are never covered, so Get help reaches help.
// Under the cover, the routes are hidden from screen readers. A UX layer only: RLS and the RPCs' caller
// checks protect the data whatever is drawn.
import { usePathname, useRouter } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useBoot } from './BootProvider';
import type { BootState } from './boot-machine';
import { isUnguarded } from './boot-href';
import { Splash } from './components/Splash';
import { BootUnreachableScreen } from './screens/BootUnreachableScreen';

/** 05 M01: the native splash shows for at most 3 s; after that the boot screen says "Starting…". */
export const SLOW_START_MS = 3000;

type Cover = 'splash' | 'unreachable' | 'retrying' | null;

/** What covers the routes, from the state now and the last state the boot gave (null before the first). */
export function coverFor(state: BootState | null, last: BootState | null, path: string): Cover {
  if (isUnguarded(path)) return null;
  if (state !== null) return state.kind === 'unreachable' ? 'unreachable' : null;
  if (last === null) return 'splash';
  return last.kind === 'unreachable' ? 'retrying' : null;
}

export function BootCover({ children }: { children: ReactNode }) {
  const { state, retry } = useBoot();
  const { t } = useTranslation();
  const pathname = usePathname();
  const router = useRouter();
  const [last, setLast] = useState<BootState | null>(null);
  const [slow, setSlow] = useState(false);
  // The last state the boot gave is kept while a run is going (state null).
  const known = state ?? last;
  if (state !== null && state !== last) setLast(state);
  const cover = coverFor(state, known, pathname);
  const starting = cover === 'splash';

  useEffect(() => {
    if (!starting) return;
    const timer = setTimeout(() => setSlow(true), SLOW_START_MS);
    return () => clearTimeout(timer);
  }, [starting]);

  const covered = cover !== null;
  return (
    <View style={{ flex: 1 }}>
      <View
        style={{ flex: 1 }}
        accessibilityElementsHidden={covered}
        importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}
      >
        {children}
      </View>
      {covered ? (
        <View style={StyleSheet.absoluteFill}>
          {cover === 'splash' ? (
            // The text is there from the start, empty, so the live region announces "Starting…" once.
            <Splash text={slow ? t('boot.starting') : ''} testID="boot.splash" />
          ) : (
            <BootUnreachableScreen
              retrying={cover === 'retrying'}
              onRetry={() => void retry()}
              onHelp={() => router.push('/help')}
            />
          )}
        </View>
      ) : null}
    </View>
  );
}
