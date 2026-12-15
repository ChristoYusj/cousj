// M03 wired (05 §3.2 `auth/callback`, §6.1 step 5, S0-73; B24). The browser's auth session hands the callback
// to signIn on M02; the router gets it too when Android passes the link on, or when the app restarted during
// sign-in. The route shows "Signing you in…" and completes the sign-in once, with the URL rebuilt from the
// route's own parameters (completeCallback reads it with @cousj/schemas, refuses a token or a second code,
// and shares one exchange per code with M02). Signed in, it goes where the gate's new state lands: the path
// is unguarded (05 §3.1), so the gate would leave the member here. Refused or broken, it goes back to M02,
// which shows its own answer when its auth session is still waiting.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { getSupabase } from '../../../lib/supabase';
import { bootHref, useBoot } from '../../boot';
import { completeCallback } from '../sign-in';
import { signInBuild } from '../sign-in-build';
import { SigningInScreen } from './SigningInScreen';

/** The callback URL as the phone handed it over, from the route's parameters, every value of every name. */
export function callbackUrl(
  redirectTo: string,
  params: Record<string, string | string[] | undefined>,
): string {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) {
    for (const one of Array.isArray(value) ? value : value === undefined ? [] : [value]) {
      query.append(name, one);
    }
  }
  const text = query.toString();
  return text === '' ? redirectTo : `${redirectTo}?${text}`;
}

export function CallbackRoute() {
  const params = useLocalSearchParams();
  const router = useRouter();
  const { state } = useBoot();
  const [signedIn, setSignedIn] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const build = signInBuild();
    if (build === null) {
      router.replace('/welcome');
      return;
    }
    const url = callbackUrl(build.redirectTo, params);
    void completeCallback(getSupabase().auth, url).then((result) => {
      if (result.kind === 'signedIn') setSignedIn(true);
      else router.replace('/welcome');
    });
  }, [params, router]);

  // The gate re-runs on SIGNED_IN; until its answer is in (still signed out, or reading), the route waits.
  useEffect(() => {
    if (!signedIn || state === null || state.kind === 'signedOut') return;
    const href = bootHref(state);
    if (href !== null) router.replace(href);
  }, [signedIn, state, router]);

  return <SigningInScreen />;
}
