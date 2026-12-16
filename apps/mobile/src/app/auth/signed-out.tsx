// The way back from the test server's logout page (05 §3.2, §12.1; B08b). Route files hold no logic: they
// re-export a screen (05 §2).
export { SignedOutRedirect as default } from '../../features/auth';
