// The build assertions of design 06 §7.2, run after inject-nonce.mjs: (a) dist/index.html has no inline
// <script> (script-src is 'self' only) and keeps the csp-nonce meta tag with Caddy's nonce; (b) no file of
// dist/ holds a forbidden string (R-1: no secret key, no service_role, no JWT). Caddy renders index.html as
// a template (06 §6.2), so the nonce must be its only template action.
// Usage: node scripts/check-dist.mjs (the console's build script runs it).
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CADDY_NONCE } from './inject-nonce.mjs';

export const FORBIDDEN = ['service_role', 'eyJhbGci'];
// A Supabase secret key (R-1): sb_secret_ and at least 8 key characters (a real one has about 31). The bare
// prefix is not a key: supabase-js tests a key's type with startsWith('sb_secret_'). The student's answer of
// Tue 15 Dec 2026 (B18b; decisions log); the tests plant a key of 8, 31 and 40 characters.
export const SECRET_KEY = /sb_secret_[A-Za-z0-9_-]{8}/;
// A JWT (R-1): a base64url segment, a dot, a base64url segment that may be empty (a compact JWE with alg dir
// has no encrypted key, a JWS with a detached payload no payload), a dot (the signature may be empty), whose
// first segment decodes to a JSON object with at least one member (an empty {} names no alg, RFC 7515
// §4.1.1). JSON.parse takes whitespace before the { and after the }, so such a header is caught too; base64
// also hides a service_role in the payload. The header may be the end of a longer base64url run
// (apikey-<jwt>, new_<jwt>), so every start in the run's last HEADER_MAX characters is tried (the security
// cross-check of Thu 12 Nov 2026 and its review rounds 1 and 2, B01b).
//
// Out of scope, as R-1's tokens are compact base64url (RFC 7519): a header in the standard base64 alphabet
// (+ and / end the run) and a header of more than HEADER_MAX = 1,024 characters (768 bytes), both found
// only when they start with "alg" (the eyJhbGci literal), and a token split across strings.
//
// Linear in the text: HEADER_RUN starts only at a run's first character (the lookbehind), so the regex reads
// each character a bounded number of times; a run is decoded 4 times (one per base64 alignment) over at most
// its last HEADER_MAX characters, and JSON.parse runs at most once per decoded { there, on at most 768
// bytes. The window sets the cost per character: on a crafted text of 1,019-character runs, each decoding
// to 127 nested `{"a":[` then `1}`, the scan takes about 4 to 5 µs a character on the Windows PC (about
// 9 s for 2,000,000 characters), and a 4,096-character window made it about 4 times slower (the review
// round 2's measurement, in the B01b cross-check record), so the window stays at 1,024.
const HEADER_RUN = /(?<![A-Za-z0-9_-])[A-Za-z0-9_-]+(?=\.[A-Za-z0-9_-]*\.)/g;
const HEADER_MAX = 1024;
// The bytes JSON.parse skips around a value: a space, a tab, a new line, a carriage return.
const JSON_SPACE = new Set([0x20, 0x09, 0x0a, 0x0d]);
const OPEN = 0x7b;
const CLOSE = 0x7d;

const META = `<meta property="csp-nonce" nonce="${CADDY_NONCE}">`;

/**
 * @param {string} html
 * @returns {string[]}
 */
function pageProblems(html) {
  const problems = [...html.matchAll(/<script\b([^>]*)>/gi)]
    // A real src attribute, not data-src (review round 1).
    .filter((match) => !/(?:^|\s)src\s*=/i.test(match[1] ?? ''))
    .map((match) => `index.html: an inline <script> (script-src is self only): ${match[0]}`);
  if (!html.includes(META)) {
    problems.push('index.html: no <meta property="csp-nonce"> carrying the Caddy nonce (06 §6.2)');
  }
  // Go's text/template runs an action that spans lines, so the match spans them too (review round 1).
  for (const [action] of html.matchAll(/\{\{[\s\S]*?\}\}/g)) {
    if (action !== CADDY_NONCE)
      problems.push(`index.html: a template action Caddy would run: ${action}`);
  }
  return problems;
}

/**
 * @param {Buffer} bytes
 * @returns {boolean} whether the bytes are a JSON object with at least one member
 */
function isHeader(bytes) {
  try {
    const value = /** @type {unknown} */ (JSON.parse(bytes.toString('utf8')));
    return (
      typeof value === 'object' &&
      value !== null &&
      !Array.isArray(value) &&
      Object.keys(value).length > 0
    );
  } catch {
    return false; // Not JSON, so not a JWT header.
  }
}

/**
 * @param {string} run a base64url run that a dot, another run and a dot follow
 * @returns {boolean} whether some suffix of the run, of at most HEADER_MAX characters, is a JWT header
 */
function endsWithHeader(run) {
  const window = run.slice(-HEADER_MAX);
  for (let alignment = 0; alignment < 4; alignment += 1) {
    // A suffix that starts at alignment + 4k decodes to these bytes from byte 3k on.
    const bytes = Buffer.from(window.slice(alignment), 'base64url');
    let end = bytes.length;
    while (end > 0 && JSON_SPACE.has(bytes[end - 1] ?? 0)) end -= 1;
    if (bytes[end - 1] !== CLOSE) continue;
    // The first byte at or after each one that JSON.parse does not skip, read from the end.
    const solid = new Int32Array(end + 1).fill(end);
    for (let index = end - 1; index >= 0; index -= 1) {
      solid[index] = JSON_SPACE.has(bytes[index] ?? 0) ? (solid[index + 1] ?? end) : index;
    }
    // Each { is parsed once: a start on whitespace reaches the same { as the starts before it.
    let tried = -1;
    for (let start = 0; start < end; start += 3) {
      const open = solid[start] ?? end;
      if (bytes[open] !== OPEN || open === tried) continue;
      tried = open;
      if (isHeader(bytes.subarray(start, end))) return true;
    }
  }
  return false;
}

/**
 * @param {string} text
 * @returns {boolean} whether the text holds a JWT-shaped string
 */
function hasJwt(text) {
  for (const [run] of text.matchAll(HEADER_RUN)) {
    if (endsWithHeader(run)) return true;
  }
  return false;
}

/**
 * @param {{ path: string, text: string }[]} files every file of dist/, its path relative to dist/
 * @returns {string[]} the problems found, empty when the build passes
 */
export function checkDist(files) {
  const page = files.find((file) => file.path === 'index.html');
  if (page === undefined) return ['dist/index.html: missing (run vite build first)'];
  const leaks = files.flatMap((file) => [
    ...FORBIDDEN.filter((word) => file.text.includes(word)).map(
      (word) => `${file.path}: contains ${word} (06 R-1)`,
    ),
    // The prefix is named, never the key, so the build log holds no secret.
    ...(SECRET_KEY.test(file.text) ? [`${file.path}: contains sb_secret_ (06 R-1)`] : []),
    // The file is named, never the token, so the build log holds no secret.
    ...(hasJwt(file.text) ? [`${file.path}: contains a JWT-shaped string (06 R-1)`] : []),
  ]);
  return [...pageProblems(page.text), ...leaks];
}

/* v8 ignore next -- @preserve */
if (import.meta.main) {
  const dist = fileURLToPath(new URL('../dist', import.meta.url));
  const files = readdirSync(dist, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => {
      const path = join(entry.parentPath, entry.name);
      // latin1 reads every byte, so a binary file is scanned too.
      return {
        path: relative(dist, path).replaceAll('\\', '/'),
        text: readFileSync(path, 'latin1'),
      };
    });
  const problems = checkDist(files);
  if (problems.length > 0) {
    console.error('check-dist: failed (design 06 §7.2)');
    for (const problem of problems) console.error(`  - ${problem}`);
    process.exit(1);
  }
  console.log(
    `check-dist: OK (${String(files.length)} files, no inline script, no forbidden string)`,
  );
}
