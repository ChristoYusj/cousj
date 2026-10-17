// env:check (design 01 §6.5): name-only checks on the committed .env.example files. It never reads a
// real .env file and never prints a value.
import { exists, read, walk } from './lib/repo.ts';

export interface SourceFile {
  path: string;
  text: string;
}

/** The .env.example files of design 01 §6.2, with the code that reads each one. */
const EXAMPLES: { file: string; consumers: { dir: string; ext: RegExp }[]; usage: RegExp }[] = [
  {
    file: 'infra/compose/.env.example',
    consumers: [
      { dir: 'infra/compose', ext: /\.ya?ml$/ },
      { dir: 'infra/supabase-docker', ext: /\.ya?ml$/ },
    ],
    usage: /\$\{([A-Z][A-Z0-9_]*)/g,
  },
  {
    file: 'supabase/functions/.env.example',
    consumers: [{ dir: 'supabase/functions', ext: /\.ts$/ }],
    usage: /Deno\.env\.get\(\s*['"]([A-Z][A-Z0-9_]*)['"]/g,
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
    usage: /\$\{([A-Z][A-Z0-9_]*)/g,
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
  return names
    .filter((name) => PUBLIC_PREFIX.test(name))
    .filter((name) => {
      const rest = name.replace(PUBLIC_PREFIX, '');
      return SECRET_WORD.test(rest) && !rest.endsWith('PUBLISHABLE_KEY');
    })
    .map((name) => `${file}: "${name}" is a public build-time name but looks like a secret`);
}

export function checkLegacyKeyUse(files: SourceFile[]): string[] {
  return files
    .filter((file) => /\bSERVICE_ROLE_KEY\b/.test(file.text))
    .map(
      (file) => `${file.path}: references the legacy SERVICE_ROLE_KEY (use the opaque secret key)`,
    );
}

// Stubs for the fix round's new checks (tests first); implemented in the next commit.
export function checkNoValues(_file: string, _text: string): string[] {
  return [];
}

export function isRuntimeProvided(_name: string): boolean {
  return false;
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

function main(): void {
  const findings: string[] = [];
  let nameCount = 0;
  for (const example of EXAMPLES) {
    if (!exists(example.file)) {
      findings.push(`${example.file}: missing (design 01 §6.2)`);
      continue;
    }
    const declared = parseEnvNames(read(example.file));
    nameCount += declared.length;
    findings.push(...checkPublicNames(example.file, declared));
    const consumerFiles = example.consumers.flatMap(({ dir, ext }) =>
      walk(dir).filter((path) => ext.test(path) && !path.endsWith('.env.example')),
    );
    const used = new Set<string>();
    for (const path of consumerFiles) {
      for (const match of read(path).matchAll(example.usage)) {
        if (match[1] !== undefined) used.add(match[1]);
      }
    }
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
    `env:check: OK (${String(EXAMPLES.length)} example files, ${String(nameCount)} names; values are never read)`,
  );
}

if (import.meta.main) main();
