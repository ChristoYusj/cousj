// The registration at each boot (05 §10.2 step 3; B25): once the signed-in shell is up, a new token is
// watched for, Android's channels are made in the member's language, and the token is registered if
// notifications are already on. It never shows the prompt (that is the just-in-time sheet's) and never
// unregisters (sign-out does). A failure is swallowed: the inbox works without push.
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { PushRegistrar } from '../../lib/push';
import { appPushRegistrar } from '../../lib/push-native';

export function usePushRegistration(registrar?: PushRegistrar): void {
  const { t } = useTranslation();
  // The newest translator, read when the channels are made, so a new `t` does not register again.
  const translate = useRef(t);
  useEffect(() => {
    translate.current = t;
  });
  useEffect(() => {
    const current = registrar ?? appPushRegistrar();
    const watching = current.watch();
    void (async () => {
      await current.createChannels((key) => translate.current(key));
      await current.register();
    })().catch(() => undefined);
    return () => {
      watching.remove();
    };
  }, [registrar]);
}
