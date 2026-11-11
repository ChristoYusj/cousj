// The Vite settings the strict CSP needs (design 06 §3.1, §6.2): the nonce placeholder, no module-preload
// polyfill (it is an inline script) and no asset inlined as a data: URL (font-src 'self' refuses data: fonts).
import { describe, expect, it } from 'vitest';
import config from '../vite.config';

describe('vite.config.ts (design 06 §6.2)', () => {
  it('writes the CSP_NONCE placeholder that scripts/inject-nonce.mjs replaces', () => {
    expect(config.html?.cspNonce).toBe('CSP_NONCE');
  });

  it('turns the module-preload polyfill off, so no inline script is emitted', () => {
    expect(config.build?.modulePreload).toEqual({ polyfill: false });
  });

  it('never inlines an asset as a data: URL', () => {
    expect(config.build?.assetsInlineLimit).toBe(0);
  });
});
