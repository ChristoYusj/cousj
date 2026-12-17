// The headers and the nonce Caddy really sends (design 06 §6.2, §13.4 "Headers and nonce", R-7; B18b): every
// header present, no unsafe-inline or unsafe-eval, a nonce per request, and the header's nonce is the one the
// page carries (the meta tag and every tag Vite marked).
import { expect, test } from '@playwright/test';

const NONCE = /'nonce-([^']+)'/;

async function html(request: import('@playwright/test').APIRequestContext, path: string) {
  const response = await request.get(path);
  expect(response.status()).toBe(200);
  const headers = response.headers();
  const csp = headers['content-security-policy'] ?? '';
  return { headers, csp, body: await response.text(), nonce: NONCE.exec(csp)?.[1] ?? '' };
}

test('every 06 §6.2 header is present, and the CSP allows no inline code', async ({ request }) => {
  const { headers, csp } = await html(request, '/');
  expect(csp).not.toMatch(/unsafe-inline|unsafe-eval/);
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toContain("default-src 'none'");
  expect(csp).toContain("script-src 'self'");
  expect(csp).not.toContain('wss:');
  expect(headers['strict-transport-security']).toBe('max-age=31536000; includeSubDomains');
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['referrer-policy']).toBe('no-referrer');
  expect(headers['cross-origin-opener-policy']).toBe('same-origin');
  expect(headers['cross-origin-resource-policy']).toBe('same-origin');
  expect(headers['x-robots-tag']).toBe('noindex, nofollow');
  expect(headers['permissions-policy']).toContain('geolocation=()');
  expect(headers['cache-control']).toBe('no-store');
  expect(headers['server']).toBeUndefined();
});

test('each response has its own nonce, and the page carries the header nonce', async ({
  request,
}) => {
  const first = await html(request, '/');
  const second = await html(request, '/');
  expect(first.nonce).toMatch(/^[0-9a-f-]{36}$/);
  expect(second.nonce).not.toBe(first.nonce);
  expect(first.body).not.toContain('CSP_NONCE');
  expect(first.body).not.toContain('{{');
  const nonces = [...first.body.matchAll(/nonce="([^"]*)"/g)].map((match) => match[1]);
  expect(nonces.length).toBeGreaterThan(0);
  expect(new Set(nonces)).toEqual(new Set([first.nonce]));
  expect(first.body).toMatch(new RegExp(`<meta property="csp-nonce" nonce="${first.nonce}"`));
});

test('a deep link gets index.html with a fresh nonce; hashed assets are cached for good', async ({
  request,
}) => {
  const deep = await html(request, '/reports/123');
  expect(deep.nonce).toMatch(/^[0-9a-f-]{36}$/);
  expect(deep.body).toContain(`nonce="${deep.nonce}"`);
  const script = /<script[^>]+src="(\/assets\/[^"]+\.js)"/.exec(deep.body)?.[1];
  expect(script).toBeDefined();
  const asset = await request.get(script ?? '');
  expect(asset.status()).toBe(200);
  expect(asset.headers()['cache-control']).toBe('public, max-age=31536000, immutable');
});
