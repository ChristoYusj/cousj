// gitleaks on a branch's commits (design 08 §22.3), with the flags CI and `pnpm verify` share: `-m` so a
// secret added while resolving a merge is scanned; `--ignore-gitleaks-allow` so an inline comment cannot
// silence a rule; and no `.gitleaksignore` anywhere, because the allowlist is the config's alone. A
// committed leak stays red after a removal commit: the branch is rewritten (`--force-with-lease`) and the
// value rotated (CONTRIBUTING.md).
// Usage: node tools/checks/gitleaks-branch.ts [base] [head]   (default: the merge base with origin/main, HEAD)
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { repoRoot } from './lib/repo.ts';

export function gitleaksArgs(base: string, head: string): string[] {
  return [
    'git',
    '--config=security/gitleaks.toml',
    `--log-opts=-m ${base}..${head}`,
    '--ignore-gitleaks-allow',
    '--redact',
    '--verbose',
    '--no-banner',
    '--exit-code=1',
    '.',
  ];
}

export const ignoreFiles = (paths: string[]): string[] =>
  paths.filter((path) => /(?:^|\/)\.gitleaksignore$/.test(path));

const git = (args: string[]): string =>
  execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8' }).trim();

/* v8 ignore next -- @preserve */
function main(): void {
  const [baseArg, headArg] = process.argv.slice(2);
  const tracked = git(['ls-files', '--cached', '--others', '--exclude-standard']).split('\n');
  const ignores = ignoreFiles(tracked);
  if (ignores.length > 0 || existsSync(join(repoRoot, '.gitleaksignore'))) {
    console.error(
      'gitleaks-branch: refused. A .gitleaksignore would silence findings (design 08 §22.3):',
    );
    for (const path of ignores.length > 0 ? ignores : ['.gitleaksignore'])
      console.error(`  - ${path}`);
    process.exit(1);
  }
  const head = headArg ?? 'HEAD';
  const base = baseArg ?? git(['merge-base', 'origin/main', head]);
  const run = spawnSync('gitleaks', gitleaksArgs(base, head), { cwd: repoRoot, stdio: 'inherit' });
  if (run.error !== undefined) {
    console.error(
      `gitleaks-branch: ${run.error.message} (run pnpm dev:doctor for the pinned gitleaks)`,
    );
    process.exit(1);
  }
  process.exit(run.status ?? 1);
}

/* v8 ignore next -- @preserve */
if (import.meta.main) main();
