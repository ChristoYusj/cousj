// profile-guard (design 01 §6.5): no production .env.example may turn on the idp-dev, mockwallet or
// waf compose profile by default.
import { read, walk } from './lib/repo.ts';

const NON_PRODUCTION_PROFILES = ['idp-dev', 'mockwallet', 'waf'];
// Examples that production copies, whatever their APP_ENV line says (design 01 §6.2: the compose
// example is read by Compose on staging and production).
const PRODUCTION_CONSUMED = new Set(['infra/compose/.env.example']);

function parseDefaults(text: string): Map<string, string> {
  const values = new Map<string, string>();
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*([A-Z][A-Z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (match?.[1] !== undefined)
      values.set(match[1], (match[2] ?? '').trim().replace(/^["']|["']$/g, ''));
  }
  return values;
}

export function checkProfiles(file: string, text: string): string[] {
  const values = parseDefaults(text);
  const isProduction =
    PRODUCTION_CONSUMED.has(file) ||
    /(?:^|[/.])production[^/]*$/.test(file) ||
    values.get('APP_ENV') === 'production';
  if (!isProduction) return [];
  const profiles = (values.get('COMPOSE_PROFILES') ?? '')
    .split(',')
    .map((profile) => profile.trim())
    .filter((profile) => profile !== '');
  const forbidden = profiles.filter((profile) => NON_PRODUCTION_PROFILES.includes(profile));
  return forbidden.length > 0
    ? [`${file}: production default turns on ${forbidden.join(', ')}`]
    : [];
}

/* v8 ignore next -- @preserve */
function main(): void {
  const examples = walk('.').filter((path) => path.endsWith('.env.example'));
  const findings = examples.flatMap((path) => checkProfiles(path, read(path)));
  if (findings.length > 0) {
    console.error('profile-guard: failed (design 01 §6.5)');
    for (const finding of findings) console.error(`  - ${finding}`);
    process.exit(1);
  }
  console.log(`profile-guard: OK (${String(examples.length)} example files)`);
}

/* v8 ignore next -- @preserve */
if (import.meta.main) main();
