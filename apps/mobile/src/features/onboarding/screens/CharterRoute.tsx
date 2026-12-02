// M06 "Before you start" wired to the server (05 §5 M06, S0-78; §6.1; B24): what the `(onboarding)/charter`
// route shows. While the texts load, a progress bar read "Loading Before you start"; a read that failed is
// ErrorState with lib/errors.ts's sentence and Try again; a member with nothing to accept (the first run
// already done) goes to the index. Loaded, it is CharterScreen with the published texts, each body split into
// paragraphs on its blank lines: a plain interim until the legal renderer (lib/markdown-lite.ts) is on main.
// Continue accepts the texts shown and confirms 18+, then goes to the index, where the boot gate decides the
// next page; a refusal is a snackbar with its sentence, and the boxes unlock as they were. Sign out ends the
// session on this phone and goes to the index.
import type { LegalDocument } from '@cousj/api-client';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { errorText, type ErrorText } from '../../../lib/errors';
import { useAppTheme } from '../../../theme/theme';
import { AppProgress, AppSnackbar, ErrorState } from '../../../ui';
import { useAcceptFirstRun, useFirstRunTexts, useSignOut } from '../queries';
import { CharterScreen, type LegalText } from './CharterScreen';

/** The code errors.unknown shows: the page's ID, the one reference this page has to give help. */
const REF = 'M06';

/** A published text as the terms box shows it: its title, and its body's paragraphs, split on blank lines. */
export function legalText({ title, bodyMd }: LegalDocument): LegalText {
  const paragraphs = bodyMd
    .split(/\n[^\S\n]*\n/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0);
  return { title, paragraphs };
}

export function CharterRoute() {
  const router = useRouter();
  const theme = useAppTheme();
  const { t } = useTranslation();
  const { top, bottom } = useSafeAreaInsets();
  const { texts, retrying, retry } = useFirstRunTexts();
  const { submitting, accept } = useAcceptFirstRun();
  const signOut = useSignOut();
  // The refusal's sentence stays while the snackbar fades out.
  const [refusal, setRefusal] = useState<ErrorText | null>(null);
  const [refused, setRefused] = useState(false);

  const onboarded = texts.status === 'onboarded';
  useEffect(() => {
    if (onboarded) router.replace('/');
  }, [onboarded, router]);

  const frame = {
    flex: 1,
    backgroundColor: theme.colors.surface,
    paddingTop: top + theme.space['6'],
    paddingBottom: bottom + theme.space['4'],
    paddingHorizontal: theme.space['6'],
  } as const;

  if (texts.status === 'failed') {
    const failure = errorText(texts.error, REF);
    return (
      <View testID="charter-route-error" style={frame}>
        <ErrorState text={t(failure.key, failure.params)} onRetry={retry} retrying={retrying} />
      </View>
    );
  }

  if (texts.status !== 'ready') {
    return (
      <View
        testID="charter-route-loading"
        style={{ ...frame, alignItems: 'center', justifyContent: 'center' }}
      >
        {onboarded ? null : (
          <AppProgress
            accessibilityLabel={t('common.loading.a11y', { screen: t('onboarding.charter.title') })}
          />
        )}
      </View>
    );
  }

  const { documents, awaiting } = texts;
  const onContinue = () => {
    setRefused(false);
    void accept(awaiting).then((result) => {
      if (result.ok) {
        router.replace('/');
        return;
      }
      setRefusal(errorText(result.error, REF));
      setRefused(true);
    });
  };
  const onSignOut = () => {
    void signOut()
      .catch(() => undefined)
      .then(() => router.replace('/'));
  };

  return (
    <View style={{ flex: 1 }}>
      <CharterScreen
        documents={documents.map(legalText)}
        onContinue={onContinue}
        onSignOut={onSignOut}
        submitting={submitting}
      />
      {/* The snackbar sits above the bottom inset, over the page. */}
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          top: theme.space['0'],
          start: theme.space['0'],
          end: theme.space['0'],
          bottom,
        }}
      >
        <AppSnackbar
          visible={refused}
          message={refusal === null ? '' : t(refusal.key, refusal.params)}
          onDismiss={() => setRefused(false)}
          testID="charter-refusal"
        />
      </View>
    </View>
  );
}
