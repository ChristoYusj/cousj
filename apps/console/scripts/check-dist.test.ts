// The two build assertions of design 06 §7.2, and the nonce meta tag the pipeline must leave: (a) no inline
// <script> in dist/index.html, (b) no forbidden string (R-1) anywhere in dist/, and no Caddy template
// action in index.html but the nonce (Caddy renders index.html as a template, 06 §6.2).
import { describe, expect, it } from 'vitest';
import { CADDY_NONCE } from './inject-nonce.mjs';
import { checkDist } from './check-dist.mjs';

const META = `<meta property="csp-nonce" nonce="${CADDY_NONCE}">`;
const GOOD = `<!doctype html><html lang="en"><head>${META}<script type="module" crossorigin nonce="${CADDY_NONCE}" src="/assets/index-a1.js"></script></head><body><div id="root"></div></body></html>`;
const page = (html: string): { path: string; text: string }[] => [
  { path: 'index.html', text: html },
  { path: 'assets/index-a1.js', text: 'export const a = 1;' },
];

describe('checkDist (design 06 §7.2)', () => {
  it('accepts a built page with external scripts only and the nonce meta tag', () => {
    expect(checkDist(page(GOOD))).toEqual([]);
  });

  it('refuses an inline script', () => {
    const html = GOOD.replace('</head>', '<script>window.x = 1</script></head>');
    expect(checkDist(page(html))).toEqual([
      'index.html: an inline <script> (script-src is self only): <script>',
    ]);
  });

  it('refuses a page without the csp-nonce meta tag', () => {
    expect(checkDist(page(GOOD.replace(META, '')))).toEqual([
      'index.html: no <meta property="csp-nonce"> carrying the Caddy nonce (06 §6.2)',
    ]);
  });

  it('refuses any other Caddy template action in index.html', () => {
    const html = GOOD.replace('</body>', '{{.Req.Host}}</body>');
    expect(checkDist(page(html))).toEqual([
      'index.html: a template action Caddy would run: {{.Req.Host}}',
    ]);
  });

  it.each(['service_role', 'sb_secret_', 'eyJhbGci'])(
    'refuses the forbidden string %s in any file (R-1)',
    (word) => {
      const files = [...page(GOOD), { path: 'assets/chunk-b2.js', text: `const k = "${word}x";` }];
      expect(checkDist(files)).toEqual([`assets/chunk-b2.js: contains ${word} (06 R-1)`]);
    },
  );

  it('refuses an empty dist', () => {
    expect(checkDist([])).toEqual(['dist/index.html: missing (run vite build first)']);
  });

  // Review round 1: Go's text/template (Caddy's templates handler) runs actions that span lines (finding 4).
  it('refuses a template action that spans lines', () => {
    const html = GOOD.replace('</body>', '{{\n.Req.Host}}</body>');
    expect(checkDist(page(html))).toEqual([
      'index.html: a template action Caddy would run: {{\n.Req.Host}}',
    ]);
  });

  // Review round 1: data-src is no src, so the script is inline (finding 5).
  it('refuses an inline script whose only src-like attribute is data-src', () => {
    const html = GOOD.replace('</head>', '<script data-src="x">alert(1)</script></head>');
    expect(checkDist(page(html))).toEqual([
      'index.html: an inline <script> (script-src is self only): <script data-src="x">',
    ]);
  });
});

// The security cross-check of Thu 12 Nov 2026 (B01b): R-1 asks for every JWT-shaped string, but the literal
// eyJhbGci is only a header that starts with "alg". A header with another first key or with whitespace
// before it, and the service_role hidden by base64 in the payload, went through. Fictitious tokens only.
describe('checkDist, JWT-shaped strings (06 R-1; cross-check, B01b)', () => {
  const b64url = (text: string): string =>
    btoa(text).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  const jwt = (header: string, signature = 'c2lnbmF0dXJlLXRlc3Q'): string =>
    `${b64url(header)}.${b64url('{"role":"service_role","iss":"cousj.test"}')}.${signature}`;
  const withChunk = (text: string): { path: string; text: string }[] => [
    ...page(GOOD),
    { path: 'assets/chunk-b2.js', text },
  ];

  it.each([
    ['typ first', '{"typ":"JWT","alg":"HS256"}'],
    ['kid first', '{"kid":"test-key-1","alg":"RS256"}'],
    ['a space before the key', '{ "alg":"HS256","typ":"JWT"}'],
    ['a new line before the key', '{\n  "alg": "HS256"\n}'],
    ['a tab before the key', '{\t"alg":"HS256"}'],
  ])('refuses a JWT whose header has %s', (_kind, header) => {
    expect(checkDist(withChunk(`const k = "${jwt(header)}";`))).toEqual([
      'assets/chunk-b2.js: contains a JWT-shaped string (06 R-1)',
    ]);
  });

  it('refuses an unsigned JWT (alg none, empty signature) in a binary-looking file', () => {
    const token = jwt('{"typ":"JWT","alg":"none"}', '');
    expect(checkDist(withChunk(`\u0000\u00ffAuthorization: Bearer ${token}\u0000`))).toEqual([
      'assets/chunk-b2.js: contains a JWT-shaped string (06 R-1)',
    ]);
  });

  it('names the file, not the token, in the problem', () => {
    const token = jwt('{"typ":"JWT","alg":"HS256"}');
    const problems = checkDist(withChunk(`x="${token}"`));
    expect(problems.join('\n')).not.toContain(token.split('.')[0] ?? token);
  });

  it('accepts normal bundle text that only looks like dotted base64', () => {
    const text = [
      'eyeball.prototype.call(a);',
      'const ewok = { render: a }; ewok.render.bind(b);',
      'eyJ0b2tlbg.notJson.x;',
      `import("./assets/eyJx-${b64url('not json at all')}.chunk.js");`,
      'const v = "1.2.3"; e.y.z(); a.eyJ.b;',
      `const img = "data:image/png;base64,${btoa('\u0089PNG\r\n')}";`,
    ].join('\n');
    expect(checkDist(withChunk(text))).toEqual([]);
  });
});
