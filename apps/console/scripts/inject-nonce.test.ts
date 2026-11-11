// Style nonce, step 2 of design 06 §6.2: after `vite build`, every CSP_NONCE in dist/index.html becomes the
// Caddy template action that renders the request's UUID, the same value as the CSP header's nonce.
import { describe, expect, it } from 'vitest';
import { CADDY_NONCE, injectNonce } from './inject-nonce.mjs';

describe('injectNonce (design 06 §6.2)', () => {
  it('replaces every placeholder with the Caddy request UUID', () => {
    const html =
      '<meta property="csp-nonce" nonce="CSP_NONCE"><link rel="stylesheet" nonce="CSP_NONCE" href="/assets/index.css">';
    expect(CADDY_NONCE).toBe('{{placeholder "http.request.uuid"}}');
    expect(injectNonce(html)).toBe(
      `<meta property="csp-nonce" nonce="${CADDY_NONCE}"><link rel="stylesheet" nonce="${CADDY_NONCE}" href="/assets/index.css">`,
    );
  });

  it('fails when the build wrote no placeholder (html.cspNonce lost)', () => {
    expect(() => injectNonce('<html><head></head></html>')).toThrow(/CSP_NONCE/);
  });
});
