// Style nonce, step 4 of design 06 §6.2: the nonce Caddy writes into the csp-nonce meta tag is handed to
// get-nonce before rendering, so the <style> that react-remove-scroll injects carries it (AC-6).
import { getNonce, setNonce } from 'get-nonce';
import { afterEach, describe, expect, it } from 'vitest';
import { applyStyleNonce } from './nonce';

describe('applyStyleNonce (design 06 §6.2)', () => {
  afterEach(() => {
    document.head.innerHTML = '';
    setNonce('');
  });

  it('hands the meta tag nonce to get-nonce', () => {
    const meta = document.createElement('meta');
    meta.setAttribute('property', 'csp-nonce');
    meta.setAttribute('nonce', '3f0c9a52-8d1e-4b7a-9c2f-5e6d7a8b9c0d');
    document.head.append(meta);
    expect(applyStyleNonce(document)).toBe('3f0c9a52-8d1e-4b7a-9c2f-5e6d7a8b9c0d');
    expect(getNonce()).toBe('3f0c9a52-8d1e-4b7a-9c2f-5e6d7a8b9c0d');
  });

  it('sets nothing when the page has no nonce (the Vite dev server, 06 §6.2)', () => {
    expect(applyStyleNonce(document)).toBeUndefined();
    expect(getNonce()).toBeFalsy();
  });
});
