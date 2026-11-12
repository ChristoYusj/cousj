// Style nonce, step 4 of design 06 §6.2 (AC-6): Caddy renders the per-request nonce into the csp-nonce meta
// tag; get-nonce hands it to react-remove-scroll, whose <style> then passes `style-src 'nonce-…'`. Browsers
// hide the attribute once the page has loaded, so the `nonce` property is read first.
import { setNonce } from 'get-nonce';

export function applyStyleNonce(doc: Document): string | undefined {
  const meta = doc.querySelector<HTMLMetaElement>('meta[property="csp-nonce"]');
  const nonce = meta?.nonce || meta?.getAttribute('nonce') || undefined;
  if (nonce !== undefined) setNonce(nonce);
  return nonce;
}
