// The two build assertions of design 06 §7.2, and the nonce meta tag the pipeline must leave: (a) no inline
// <script> in dist/index.html, (b) no forbidden string (R-1) anywhere in dist/, and no Caddy template
// action in index.html but the nonce (Caddy renders index.html as a template, 06 §6.2).
import { randomBytes } from 'node:crypto';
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

  it.each(['service_role', 'eyJhbGci'])(
    'refuses the forbidden string %s in any file (R-1)',
    (word) => {
      const files = [...page(GOOD), { path: 'assets/chunk-b2.js', text: `const k = "${word}x";` }];
      expect(checkDist(files)).toEqual([`assets/chunk-b2.js: contains ${word} (06 R-1)`]);
    },
  );

  // The student's answer of Tue 15 Dec 2026 (B18b): a secret key is sb_secret_ and at least 8 key characters;
  // the bare prefix is supabase-js's own key-type test. The keys are built here, so no key-shaped literal
  // sits in the repository.
  const secretKey = (length: number): string => `sb_secret_${'Ab3_-'.repeat(8).slice(0, length)}`;

  it.each([8, 31, 40])(
    'refuses a secret key with %i key characters in any file (R-1)',
    (length) => {
      const files = [
        ...page(GOOD),
        { path: 'assets/chunk-b2.js', text: `const k = "${secretKey(length)}";` },
      ];
      expect(checkDist(files)).toEqual(['assets/chunk-b2.js: contains sb_secret_ (06 R-1)']);
    },
  );

  it('refuses a secret key glued to other text (R-1)', () => {
    const files = [...page(GOOD), { path: 'assets/a.js', text: `x=apikey${secretKey(31)}y` }];
    expect(checkDist(files)).toEqual(['assets/a.js: contains sb_secret_ (06 R-1)']);
  });

  it.each([
    ['supabase-js key-type test', 'e=>e.startsWith(`sb_publishable_`)||e.startsWith(`sb_secret_`)'],
    ['the bare prefix in quotes', 'const p = "sb_secret_";'],
    ['seven key characters', `const k = "${secretKey(7)}";`],
  ])('accepts %s: no key (R-1)', (_name, text) => {
    expect(checkDist([...page(GOOD), { path: 'assets/a.js', text }])).toEqual([]);
  });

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
    // Round 1 of the cross-check's review: an empty list must not pass, so the exact list is asserted too.
    expect(problems).toEqual(['assets/chunk-b2.js: contains a JWT-shaped string (06 R-1)']);
    expect(problems.join('\n')).not.toContain(token.split('.')[0] ?? token);
  });

  it('accepts normal bundle text that only looks like dotted base64', () => {
    const text = [
      'eyeball.prototype.call(a);',
      'const ewok = { render: a }; ewok.render.bind(b);',
      'eyJ0b2tlbg.notJson.x;',
      // An empty object names no alg (RFC 7515 §4.1.1): e30, the base64 of {}, is a likely minified name.
      'const e30 = a; e30.b.c(); abce30.d.e;',
      `import("./assets/eyJx-${b64url('not json at all')}.chunk.js");`,
      'const v = "1.2.3"; e.y.z(); a.eyJ.b;',
      `const img = "data:image/png;base64,${btoa('\u0089PNG\r\n')}";`,
    ].join('\n');
    expect(checkDist(withChunk(text))).toEqual([]);
  });
});

// Round 1 of the cross-check's review (Thu 12 Nov 2026, B01b): a failed match used up a real JWT that
// followed base64url text holding ey or ew; a header with whitespace before its { was missed; the pattern
// took quadratic time on a long ey or ew run. Fictitious tokens only.
describe('checkDist, JWT-shaped strings, review round 1 (06 R-1; cross-check, B01b)', () => {
  const b64url = (text: string): string => Buffer.from(text, 'utf8').toString('base64url');
  const jwt = (header: string): string =>
    `${b64url(header)}.${b64url('{"role":"service_role","iss":"cousj.test"}')}.c2lnbmF0dXJl`;
  const TOKEN = jwt('{"typ":"JWT","alg":"HS256"}');
  const LEAK = ['assets/chunk-b2.js: contains a JWT-shaped string (06 R-1)'];
  const withChunk = (text: string): { path: string; text: string }[] => [
    ...page(GOOD),
    { path: 'assets/chunk-b2.js', text },
  ];
  /** A dot every 50 characters, so every run is followed by another run and a dot. */
  const dotted = (text: string): string => text.replaceAll(/(.{50})/g, '$1.');

  it.each([
    ['apikey-', `x="apikey-${TOKEN}"`],
    ['new_', `x="new_${TOKEN}"`],
    ['ey', `x="ey${TOKEN}"`],
    ['key-', `x="key-${TOKEN}"`],
    ['x-api-key-', `x="x-api-key-${TOKEN}"`],
    ['newkey', `x="newkey${TOKEN}"`],
    ['eyey (two failed starts)', `x="eyey${TOKEN}"`],
    ['a 10,000-character base64url run', `x="${'Ab0_-'.repeat(2_000)}${TOKEN}"`],
    ['dotted names', `x=a.b.${TOKEN}`],
  ])('refuses a JWT that follows %s', (_kind, text) => {
    expect(checkDist(withChunk(text))).toEqual(LEAK);
  });

  it.each([
    ['a space', ' {"typ":"JWT","alg":"HS256"}'],
    ['a new line', '\n{"typ":"JWT","alg":"HS256"}'],
    ['a carriage return and a new line', '\r\n{"typ":"JWT","alg":"HS256"}'],
    ['a tab', '\t{"typ":"JWT","alg":"HS256"}'],
    ['whitespace on both sides', ' \n\t {"typ":"JWT","alg":"HS256"} \n'],
  ])('refuses a JWT whose header has %s before its {', (_kind, header) => {
    expect(checkDist(withChunk(`x="${jwt(header)}"`))).toEqual(LEAK);
  });

  // A dist chunk may inline a long base64url blob (a wasm or font module, a hashed id table). The bound is
  // generous for a CI runner; a linear scan takes milliseconds.
  it.each([
    ['a 2,000,000-character base64url blob', randomBytes(1_500_000).toString('base64url')],
    ["'ey' repeated 200,000 times", 'ey'.repeat(200_000)],
    [
      'a 2,040,000-character dotted base64url blob',
      dotted(randomBytes(1_500_000).toString('base64url')),
    ],
    ["2,000-character 'ey' runs between dots", `${'ey'.repeat(1_000)}.`.repeat(1_000)],
  ])('scans %s in under 2 s', (_kind, text) => {
    const started = performance.now();
    expect(checkDist(withChunk(text))).toEqual([]);
    expect(performance.now() - started).toBeLessThan(2_000);
  });
});

// Round 2 of the cross-check's review (Thu 13 Nov 2026, B01b): a compact JWE with an empty encrypted key
// (alg dir) and a JWS with a detached payload (`header..signature`) have an empty second segment. Their
// headers here do not start with "alg", so the eyJhbGci literal does not catch them either.
describe('checkDist, JWT-shaped strings, review round 2 (06 R-1; cross-check, B01b)', () => {
  const b64url = (text: string): string => Buffer.from(text, 'utf8').toString('base64url');
  const LEAK = ['assets/chunk-b2.js: contains a JWT-shaped string (06 R-1)'];
  const withChunk = (text: string): { path: string; text: string }[] => [
    ...page(GOOD),
    { path: 'assets/chunk-b2.js', text },
  ];

  it.each([
    [
      'a compact JWE with alg dir',
      `${b64url('{"enc":"A256GCM","alg":"dir"}')}..aXZpdi10ZXN0.Y2lwaGVy.dGFn`,
    ],
    ['a detached-payload JWS', `${b64url('{"typ":"JWT","alg":"HS256"}')}..c2lnbmF0dXJl`],
    [
      'a detached-payload JWS after apikey-',
      `apikey-${b64url('{"kid":"k1","alg":"ES256"}')}..c2ln`,
    ],
  ])('refuses %s, whose second segment is empty', (_kind, token) => {
    expect(checkDist(withChunk(`x="${token}"`))).toEqual(LEAK);
  });

  it('accepts normal bundle text with two dots in a row', () => {
    const text = [
      'const a = [...b, ...c]; f(...args); x...y;',
      'const r = "1..2"; e30..b.c; abc..def.ghi;',
      `const p = "${b64url('not json')}..x.y";`,
    ].join('\n');
    expect(checkDist(withChunk(text))).toEqual([]);
  });

  it("scans 2,000-character 'ey' runs between two dots in under 2 s", () => {
    const started = performance.now();
    expect(checkDist(withChunk(`${'ey'.repeat(1_000)}..`.repeat(1_000)))).toEqual([]);
    expect(performance.now() - started).toBeLessThan(2_000);
  });

  it('refuses a JWT whose header is as long as the window (1,024 characters)', () => {
    // 768 bytes of header encode to exactly 1,024 base64url characters.
    const kid = 'k'.repeat(768 - '{"typ":"JWT","kid":"","alg":"RS256"}'.length);
    const header = b64url(`{"typ":"JWT","kid":"${kid}","alg":"RS256"}`);
    expect(header).toHaveLength(1_024);
    expect(checkDist(withChunk(`x="${header}.${b64url('{"sub":"a"}')}.c2ln"`))).toEqual(LEAK);
  });
});
