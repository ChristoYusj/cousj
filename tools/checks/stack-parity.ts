// stack-parity (design 01 §6.5): the Postgres image the Supabase CLI runs locally and in CI must be the one
// infra/compose/images.lock pins for the compose stack (staging, B16), so PostGIS and Postgres match
// everywhere (the PostGIS 3.3 trap). images.lock holds one `<image>:<tag>@sha256:<digest>` per line.
// Usage: node tools/checks/stack-parity.ts   (after pnpm install; `supabase services` needs no Docker)
import { execSync } from 'node:child_process';
import { read, repoRoot } from './lib/repo.ts';

const POSTGRES = 'supabase/postgres';
const LINE = /^([\w./-]+):([\w.-]+)@(sha256:[0-9a-f]{64})$/;

export interface Lock {
  images: Map<string, { tag: string; digest: string }>;
  findings: string[];
}

export function parseLock(text: string): Lock {
  const images = new Map<string, { tag: string; digest: string }>();
  const findings: string[] = [];
  text.split(/\r?\n/).forEach((raw, index) => {
    const line = raw.trim();
    if (line === '' || line.startsWith('#')) return;
    const match = LINE.exec(line);
    if (match === null) {
      findings.push(
        `infra/compose/images.lock line ${String(index + 1)}: expected <image>:<tag>@sha256:<64 hex characters>`,
      );
      return;
    }
    images.set(match[1] ?? '', { tag: match[2] ?? '', digest: match[3] ?? '' });
  });
  return { images, findings };
}

/**
 * `services` is the JSON of `supabase services -o json`: an array of { name, local, remote }. The CLI's
 * default output without `-o` differs between machines (an object locally, a table in CI), so main asks
 * for `-o json`; the object form `{ services: [...] }` is still read.
 */
export function parityFindings(services: string, lock: Lock): string[] {
  type Service = { name?: string; local?: string };
  const parsed = JSON.parse(services) as Service[] | { services?: Service[] };
  const list = Array.isArray(parsed) ? parsed : (parsed.services ?? []);
  const local = list.find((service) => service.name === POSTGRES)?.local;
  const pinned = lock.images.get(POSTGRES)?.tag;
  if (pinned === undefined) return [`infra/compose/images.lock pins no ${POSTGRES} image`];
  if (local === undefined || local === '')
    return [`the Supabase CLI reported no ${POSTGRES} version`];
  return local === pinned
    ? []
    : [
        `the Supabase CLI runs ${POSTGRES}:${local}, but infra/compose/images.lock pins ${pinned}; update both together (design 01 §6.5)`,
      ];
}

/* v8 ignore next -- @preserve */
function main(): void {
  const lock = parseLock(read('infra/compose/images.lock'));
  // A fixed command line, through the shell so Windows finds the .CMD shim. stdout is the JSON alone;
  // the CLI's update notice goes to stderr.
  const json = execSync('pnpm exec supabase services -o json', {
    cwd: repoRoot,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  const findings = [...lock.findings, ...parityFindings(json, lock)];
  if (findings.length > 0) {
    console.error('stack-parity: refused (design 01 §6.5)');
    for (const finding of findings) console.error(`  - ${finding}`);
    process.exit(1);
  }
  console.log(
    `stack-parity: OK (${POSTGRES}:${lock.images.get(POSTGRES)?.tag ?? '?'} in the CLI and images.lock)`,
  );
}

/* v8 ignore next -- @preserve */
if (import.meta.main) main();
