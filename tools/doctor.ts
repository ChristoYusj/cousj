// pnpm dev:doctor (design 01 §5.2.1, 09 §2.3): checks the local toolchain. A stub at B01a: it checks
// what the repository needs so far; B03a added Docker and the Supabase CLI; later steps add the Android
// SDK, Maestro and the ports.
import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { read } from './checks/lib/repo.ts';
import { toolVersion } from './ci/fetch-tool.ts';

interface Check {
  name: string;
  ok: boolean;
  detail: string;
}

// The CI pin is the one source of the version (tools/ci/versions.json).
const GITLEAKS_VERSION = toolVersion('gitleaks');

// Fixed command lines only (no outside input), run through the shell so Windows finds pnpm's .CMD shim.
function run(commandLine: string): string | undefined {
  try {
    return execSync(commandLine, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return undefined;
  }
}

function packageManagerVersion(): string {
  // From the repository root, so the doctor gives the same answer from any folder (B02c).
  const pkg = JSON.parse(read('package.json')) as { packageManager?: string };
  return /^pnpm@([^+]+)/.exec(pkg.packageManager ?? '')?.[1] ?? 'unknown';
}

/** The Supabase CLI pin, an exact devDependency (design 09 §2.3). */
function supabaseVersion(): string {
  const pkg = JSON.parse(read('package.json')) as { devDependencies?: Record<string, string> };
  return pkg.devDependencies?.['supabase'] ?? 'unknown';
}

export function checks(): Check[] {
  // 24.12 or newer: stable type stripping (09 §2.3) and import.meta.main, which the checks rely on.
  const [nodeMajor = 0, nodeMinor = 0] = process.versions.node.split('.').map(Number);
  const pnpm = run('pnpm --version');
  const wantPnpm = packageManagerVersion();
  const top = run('git rev-parse --show-toplevel');
  const hooksPath = run('git config --get core.hooksPath');
  const gitleaks = run('gitleaks version');
  const wslconfig = join(homedir(), '.wslconfig');
  const docker = run('docker version --format "{{.Server.Version}}"');
  const supabase = run('pnpm exec supabase --version');
  const wantSupabase = supabaseVersion();
  return [
    {
      name: 'Node 24.12 or newer 24.x',
      ok: nodeMajor === 24 && nodeMinor >= 12,
      detail: process.versions.node,
    },
    {
      name: `pnpm ${wantPnpm}`,
      ok: pnpm === wantPnpm,
      detail: pnpm ?? 'not found (corepack enable pnpm)',
    },
    {
      name: 'repo at C:/dev/cousj',
      ok: top === 'C:/dev/cousj',
      detail: top ?? 'not a git repository',
    },
    {
      name: 'hooks enabled',
      ok: hooksPath === '.githooks',
      detail: hooksPath ?? 'unset (run pnpm install)',
    },
    {
      name: `gitleaks ${GITLEAKS_VERSION}`,
      ok: gitleaks === GITLEAKS_VERSION,
      detail: gitleaks ?? 'not found (pinned GitHub release, SHA-256 checked)',
    },
    {
      name: '.wslconfig present',
      ok: existsSync(wslconfig),
      detail: existsSync(wslconfig)
        ? wslconfig
        : 'missing (design 01 §5.2.1: memory=8GB, processors=4, swap=4GB)',
    },
    {
      name: 'Docker engine running',
      ok: docker !== undefined && docker !== '',
      detail: docker
        ? `server ${docker}`
        : 'not running (start Docker Desktop, WSL2 backend; design 01 §5.2.1)',
    },
    {
      name: `Supabase CLI ${wantSupabase}`,
      ok: supabase === wantSupabase,
      detail: supabase ?? 'not found (pnpm install)',
    },
  ];
}

/* v8 ignore next -- @preserve */
if (import.meta.main) {
  const results = checks();
  for (const check of results) {
    console.log(`${check.ok ? 'ok  ' : 'FAIL'}  ${check.name.padEnd(24)} ${check.detail}`);
  }
  if (results.some((check) => !check.ok)) process.exit(1);
}
