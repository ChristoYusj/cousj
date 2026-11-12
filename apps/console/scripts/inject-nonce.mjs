// Style nonce, step 2 of design 06 §6.2: after `vite build`, every CSP_NONCE in dist/index.html becomes the
// Caddy template action `{{placeholder "http.request.uuid"}}`. Caddy's `templates` handler renders it with
// the request's UUID, the value its CSP header carries for the same response (the header test proves it).
// Usage: node scripts/inject-nonce.mjs (the console's build script runs it).
import { readFileSync, writeFileSync } from 'node:fs';

export const PLACEHOLDER = 'CSP_NONCE';
export const CADDY_NONCE = '{{placeholder "http.request.uuid"}}';

/**
 * @param {string} html dist/index.html as Vite wrote it
 * @returns {string} the page with Caddy's nonce in place of every placeholder
 */
export function injectNonce(html) {
  if (!html.includes(`nonce="${PLACEHOLDER}"`)) {
    throw new Error(
      `inject-nonce: no nonce="${PLACEHOLDER}" in dist/index.html (vite.config.ts html.cspNonce)`,
    );
  }
  return html.replaceAll(PLACEHOLDER, CADDY_NONCE);
}

/* v8 ignore next -- @preserve */
if (import.meta.main) {
  const page = new URL('../dist/index.html', import.meta.url);
  writeFileSync(page, injectNonce(readFileSync(page, 'utf8')));
  console.log('inject-nonce: dist/index.html carries the Caddy nonce');
}
