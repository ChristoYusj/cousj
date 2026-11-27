// pnpm dev:doctor (design 01 §5.2.1, 09 §2.3): checks the local toolchain. A stub at B01a: it checks
// what the repository needs so far; B03a added Docker and the Supabase CLI; later steps add the Android
// SDK, Maestro and the ports.
import { execFileSync, execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { read } from './checks/lib/repo.ts';
import { type Reading, readMemory, summary } from './checks/memory-check.ts';
import { toolVersion } from './ci/fetch-tool.ts';
import { toolChecks } from './ci/setup-tools.ts';
import { AUTH_GUC_NAMES, DB_CONTAINER, settingsQuery } from './keycloak/auth-gucs.ts';

interface Check {
  name: string;
  ok: boolean;
  detail: string;
}

// The CI pin is the one source of the version (tools/ci/versions.json).
const GITLEAKS_VERSION = toolVersion('gitleaks');

/** Runs a command line and gives its trimmed output, or undefined when it fails. */
export type Runner = (commandLine: string) => string | undefined;

// Fixed command lines only (no outside input), run through the shell so Windows finds pnpm's .CMD shim.
export function run(commandLine: string): string | undefined {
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

/** The checks; `runner` runs their commands (B01b, #100: the unit test gives a fake one). */
export function checks(runner: Runner = run): Check[] {
  // 24.12 or newer: stable type stripping (09 §2.3) and import.meta.main, which the checks rely on.
  const [nodeMajor = 0, nodeMinor = 0] = process.versions.node.split('.').map(Number);
  const pnpm = runner('pnpm --version');
  const wantPnpm = packageManagerVersion();
  const top = runner('git rev-parse --show-toplevel');
  // A build folder is a git worktree of C:/dev/cousj (S0-166; audit of 26 Nov 2026, T6).
  const common = runner('git rev-parse --path-format=absolute --git-common-dir');
  const hooksPath = runner('git config --get core.hooksPath');
  const gitleaks = runner('gitleaks version');
  const wslconfig = join(homedir(), '.wslconfig');
  const docker = runner('docker version --format "{{.Server.Version}}"');
  const supabase = runner('pnpm exec supabase --version');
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
      ok: top === 'C:/dev/cousj' || common === 'C:/dev/cousj/.git',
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

// The database-level settings both auth hooks read (08 §5.5; B09). `pnpm db:reset` drops them, and
// tools/keycloak/auth-gucs.ts (run by `pnpm dev:up`) sets them again (B09 review R1-3). The list and the
// query are auth-gucs.ts's own, so a setting added there is checked here too (the retro review of #80, B01b).
export const AUTH_ALLOW_LISTS = AUTH_GUC_NAMES;
export const ALLOW_LIST_QUERY = settingsQuery(AUTH_ALLOW_LISTS, "'|'");

/** Runs a program with an argument array (no shell) and returns its output. */
type Exec = (file: string, args: readonly string[]) => string;

const execOutput: Exec = (file, args) =>
  execFileSync(file, [...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
    timeout: 30_000,
  });

/**
 * The settings as a new connection to the local database sees them, '|'-separated; undefined when it does
 * not answer. `exec` is there for the test that reads the command line (round 1 of the retro lane, B01b).
 */
export function localAllowLists(exec: Exec = execOutput): string | undefined {
  try {
    return exec('docker', [
      'exec',
      DB_CONTAINER,
      'psql',
      '-U',
      'postgres',
      '-d',
      'postgres',
      '-XAtq',
      '-c',
      ALLOW_LIST_QUERY,
    ]).trim();
  } catch {
    return undefined;
  }
}

/** The local sign-in allow-lists: a failing line when the database answers and one is unset; nothing when it does not answer. */
export function authAllowListCheck(
  read: () => string | undefined = localAllowLists,
): Check | undefined {
  const answer = read();
  if (answer === undefined) return undefined;
  const values = answer.split('|');
  const unset = AUTH_ALLOW_LISTS.filter((_, index) => (values[index] ?? '') === '');
  return {
    name: 'local sign-in allow-lists',
    ok: unset.length === 0,
    detail:
      unset.length === 0
        ? 'set (both auth hooks can admit the local personas)'
        : `${unset.join(', ')} unset, so every local sign-in is refused (pnpm db:reset drops them): run pnpm dev:up or node tools/keycloak/auth-gucs.ts`,
  };
}

/**
 * Free memory and what holds it, as one more line (B02a; the audit of Thu 26 Nov 2026, T1). It is
 * information, not one of the checks: it never fails the doctor, even when the reading fails.
 */
export function memoryLine(readNow: () => Reading | undefined = readMemory): string {
  return `info  ${'free memory'.padEnd(24)} ${summary(readNow())}`;
}

/* v8 ignore next -- @preserve */
if (import.meta.main) {
  const results = checks();
  const allowLists = authAllowListCheck();
  if (allowLists !== undefined) results.push(allowLists);
  results.push(...toolChecks());
  for (const check of results) {
    console.log(`${check.ok ? 'ok  ' : 'FAIL'}  ${check.name.padEnd(24)} ${check.detail}`);
  }
  console.log(memoryLine());
  if (results.some((check) => !check.ok)) process.exit(1);
}
