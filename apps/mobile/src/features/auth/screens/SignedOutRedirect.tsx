// `<scheme>://auth/signed-out`, where Keycloak's logout page sends the browser back (05 §6.1 Sign-out). The
// auth session takes the URL; on Android the router may receive it too, so the path exists and goes straight
// to the sign-in page (M02), never the not-found page. The app is already signed out when it arrives.
import { Redirect } from 'expo-router';

export function SignedOutRedirect() {
  return <Redirect href="/welcome" />;
}
