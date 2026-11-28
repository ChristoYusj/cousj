// M03's "Signing you in…" (S0-73, G2): back from the sign-in page, the splash with the small navy spinner
// and the one line, until the boot state's first screen replaces it. No button, and never the code.
import { useTranslation } from 'react-i18next';
import { Splash } from '../../boot';

export function SigningInScreen() {
  const { t } = useTranslation();
  return <Splash text={t('auth.callback.signingIn')} busy testID="auth.signingIn" />;
}
