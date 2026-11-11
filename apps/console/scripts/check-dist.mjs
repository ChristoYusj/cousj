// The build assertions of design 06 §7.2, run after inject-nonce.mjs: (a) dist/index.html has no inline
// <script> (script-src is 'self' only) and keeps the csp-nonce meta tag with Caddy's nonce; (b) no file of
// dist/ holds a forbidden string (R-1: no secret key, no service_role, no JWT). Caddy renders index.html as
// a template (06 §6.2), so the nonce must be its only template action.
// Usage: node scripts/check-dist.mjs (the console's build script runs it).
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CADDY_NONCE } from './inject-nonce.mjs';

export const FORBIDDEN = ['service_role', 'sb_secret_', 'eyJhbGci'];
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
 * @param {{ path: string, text: string }[]} files every file of dist/, its path relative to dist/
 * @returns {string[]} the problems found, empty when the build passes
 */
export function checkDist(files) {
  const page = files.find((file) => file.path === 'index.html');
  if (page === undefined) return ['dist/index.html: missing (run vite build first)'];
  const leaks = files.flatMap((file) =>
    FORBIDDEN.filter((word) => file.text.includes(word)).map(
      (word) => `${file.path}: contains ${word} (06 R-1)`,
    ),
  );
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
