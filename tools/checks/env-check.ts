// env:check (design 01 §6.5): name-only checks on the committed .env.example files. It never reads a
// real .env file and never prints a value.
import { exists, read, walk } from './lib/repo.ts';

export interface SourceFile {
  path: string;
  text: string;
}

interface Example {
  file: string;
  /** Where the names are read; a consumer's own `usage` replaces the example's. */
  consumers: { dir: string; ext: RegExp; usage?: RegExp }[];
  usage: RegExp;
  /** Names the runtime provides itself, so the example need not list them. */
  provided?: (name: string) => boolean;
  /** Names the tool reads itself from the file, so no consumer file interpolates them. */
  selfRead?: (name: string) => boolean;
}

// The names the Supabase CLI and edge runtime inject into Edge Functions [I: confirmed in B15 when
// the first function reads one]. The legacy keys are never on this list (checkLegacyKeyUse).
const RUNTIME_PROVIDED = new Set([
  'SUPABASE_URL',
  'SUPABASE_DB_URL',
  'SUPABASE_PUBLISHABLE_KEY',
  'SUPABASE_PUBLISHABLE_KEYS',
  'SUPABASE_SECRET_KEY',
  'SUPABASE_SECRET_KEYS',
]);

export function isRuntimeProvided(name: string): boolean {
  return RUNTIME_PROVIDED.has(name);
}

/** Names Compose itself reads from the environment file (B16a); no compose file interpolates them. */
const COMPOSE_READS = new Set(['COMPOSE_FILE', 'COMPOSE_PROFILES']);

export function isComposeRead(name: string): boolean {
  return COMPOSE_READS.has(name);
}

/** How the host scripts read the host's environment file: `env_get NAME`, never by sourcing it (B16a). */
export const SCRIPT_USAGE = /\benv_get\s+([A-Z][A-Z0-9_]*)\b/g;

/** The text without its whole-line comments: a commented-out setting uses no name (B16a). */
export function withoutComments(text: string): string {
  return text
    .split(/\r?\n/)
    .filter((line) => !/^\s*#/.test(line))
    .join('\n');
}

/** The .env.example files of design 01 §6.2, with the code that reads each one. */
/** Compose interpolation: `${VAR}`, `${VAR:-default}` and `$VAR`; `$$` is Compose's literal-dollar escape. */
export const COMPOSE_USAGE = /(?<!\$)\$\{?([A-Z_][A-Z0-9_]*)/g;

/** The distinct names a usage pattern finds in a text. */
export function usedNames(text: string, usage: RegExp): string[] {
  const names = new Set<string>();
  for (const match of text.matchAll(usage)) {
    if (match[1] !== undefined) names.add(match[1]);
  }
  return [...names];
}

const EXAMPLES: Example[] = [
  {
    file: 'infra/compose/.env.example',
    // The staging compose files; the local sidecar (docker-compose.dev.yml, B03a) reads none of these names.
    // Only the vendored compose files: upstream's other YAML (Envoy, Kong, Vector) is filled by its own
    // entrypoints, not by Compose. Caddy reads its {$NAME} placeholders from the environment the compose
    // gives it, and the host scripts read the file with env_get (B16a).
    consumers: [
      { dir: 'infra/compose', ext: /^(?!.*docker-compose\.dev\.ya?ml$).*\.ya?ml$/ },
      { dir: 'infra/supabase-docker', ext: /^infra\/supabase-docker\/docker-compose[^/]*\.ya?ml$/ },
      { dir: 'infra/caddy', ext: /(?:Caddyfile\.tmpl|\.caddy)$/ },
      { dir: 'infra/scripts', ext: /\.sh$/, usage: SCRIPT_USAGE },
    ],
    usage: COMPOSE_USAGE,
    selfRead: isComposeRead,
  },
  {
    file: 'supabase/functions/.env.example',
    consumers: [{ dir: 'supabase/functions', ext: /\.ts$/ }],
    usage: /Deno\.env\.get\(\s*['"]([A-Z][A-Z0-9_]*)['"]/g,
    provided: isRuntimeProvided,
  },
  {
    file: 'apps/mobile/.env.example',
    consumers: [{ dir: 'apps/mobile', ext: /\.(?:ts|tsx)$/ }],
    usage: /process\.env\.(EXPO_PUBLIC_[A-Z0-9_]+)/g,
  },
  {
    file: 'apps/console/.env.example',
    consumers: [{ dir: 'apps/console', ext: /\.(?:ts|tsx)$/ }],
    usage: /import\.meta\.env\.(VITE_[A-Z0-9_]+)/g,
  },
  {
    file: 'infra/watchdog/.env.example',
    consumers: [{ dir: 'infra/watchdog', ext: /\.ya?ml$/ }],
    usage: COMPOSE_USAGE,
  },
];

const PUBLIC_PREFIX = /^(?:EXPO_PUBLIC_|VITE_)/;
const SECRET_WORD = /SECRET|PRIVATE|SERVICE_ROLE|PASSWORD|KEY/;
const REQUIRED_GITIGNORE = [
  '.env',
  '.env.*',
  '!.env.example',
  'records/',
  '*.pem',
  '*.p8',
  'google-services*.json',
];
const CODE = /\.(?:ts|tsx|js|mjs|cjs)$/;

export function parseEnvNames(text: string): string[] {
  const names: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*([A-Z][A-Z0-9_]*)\s*=/.exec(line);
    if (match?.[1] !== undefined) names.push(match[1]);
  }
  return names;
}

export function checkPublicNames(file: string, names: string[]): string[] {
  return (
    names
      .filter((name) => PUBLIC_PREFIX.test(name))
      // Only the PUBLISHABLE_KEY suffix itself is allowed; the rest of the name is still scanned.
      .filter((name) =>
        SECRET_WORD.test(name.replace(PUBLIC_PREFIX, '').replace(/PUBLISHABLE_KEY$/, '')),
      )
      .map((name) => `${file}: "${name}" is a public build-time name but looks like a secret`)
  );
}

// The legacy HS256 names of design 01 §6.2 (JWT_SECRET, ANON_KEY, SERVICE_ROLE_KEY), with or without
// the SUPABASE_ prefix the edge runtime uses. No client or function of ours may use them.
const LEGACY_KEY = /(?:^|[^A-Z0-9_])((?:SUPABASE_)?(?:SERVICE_ROLE_KEY|ANON_KEY|JWT_SECRET))\b/;

export function checkLegacyKeyUse(files: SourceFile[]): string[] {
  return files.flatMap((file) => {
    const name = LEGACY_KEY.exec(file.text)?.[1];
    return name === undefined
      ? []
      : [`${file.path}: references the legacy ${name} (use the opaque keys)`];
  });
}

/**
 * Examples hold names and comments only (design 01 §6.2): every line is blank, a comment or a plain
 * `NAME=` assignment. A value is a finding, and it is never printed.
 */
export function checkNoValues(file: string, text: string): string[] {
  const findings: string[] = [];
  text.split(/\r?\n/).forEach((raw, index) => {
    const line = raw.trim();
    if (line === '' || line.startsWith('#')) return;
    const match = /^([A-Z][A-Z0-9_]*)=(.*)$/.exec(line);
    if (match?.[1] === undefined) {
      findings.push(`${file}:${String(index + 1)}: not a plain NAME= line`);
    } else if ((match[2] ?? '').trim() !== '') {
      findings.push(`${file}: "${match[1]}" has a value; examples hold names only`);
    }
  });
  return findings;
}

export function checkUsage(
  file: string,
  declared: string[],
  used: string[],
  consumerExists: boolean,
): string[] {
  const findings = used
    .filter((name) => !declared.includes(name))
    .map((name) => `${file}: "${name}" is used but missing from the example`);
  if (consumerExists) {
    findings.push(
      ...declared
        .filter((name) => !used.includes(name))
        .map((name) => `${file}: "${name}" is in the example but nothing uses it`),
    );
  }
  return findings;
}

export function checkGitignore(text: string): string[] {
  const lines = new Set(text.split(/\r?\n/).map((line) => line.trim()));
  return REQUIRED_GITIGNORE.filter((line) => !lines.has(line)).map(
    (line) => `.gitignore: the line "${line}" is missing`,
  );
}

/* v8 ignore next -- @preserve */
function main(): void {
  const findings: string[] = [];
  let nameCount = 0;
  for (const example of EXAMPLES) {
    if (!exists(example.file)) {
      findings.push(`${example.file}: missing (design 01 §6.2)`);
      continue;
    }
    const text = read(example.file);
    const declared = parseEnvNames(text);
    nameCount += declared.length;
    findings.push(...checkNoValues(example.file, text));
    findings.push(...checkPublicNames(example.file, declared));
    const consumerFiles = example.consumers.flatMap(({ dir, ext }) =>
      walk(dir).filter((path) => ext.test(path) && !path.endsWith('.env.example')),
    );
    const used = new Set<string>();
    for (const path of consumerFiles) {
      const usage =
        example.consumers.find(({ dir, ext }) => path.startsWith(`${dir}/`) && ext.test(path))
          ?.usage ?? example.usage;
      for (const name of usedNames(withoutComments(read(path)), usage)) {
        if (!(example.provided?.(name) ?? false)) used.add(name);
      }
    }
    for (const name of declared) if (example.selfRead?.(name) ?? false) used.add(name);
    findings.push(...checkUsage(example.file, declared, [...used], consumerFiles.length > 0));
  }
  const code = ['apps', 'packages', 'supabase/functions', 'tools']
    .flatMap((dir) => walk(dir))
    .filter((path) => CODE.test(path) && !path.startsWith('tools/checks/env-check'))
    .map((path) => ({ path, text: read(path) }));
  findings.push(...checkLegacyKeyUse(code));
  findings.push(
    ...(exists('.gitignore') ? checkGitignore(read('.gitignore')) : ['.gitignore: missing']),
  );

  if (findings.length > 0) {
    console.error('env:check: failed (design 01 §6.5)');
    for (const finding of findings) console.error(`  - ${finding}`);
    process.exit(1);
  }
  console.log(
    `env:check: OK (${String(EXAMPLES.length)} example files, ${String(nameCount)} names, no values)`,
  );
}

/* v8 ignore next -- @preserve */
if (import.meta.main) main();
