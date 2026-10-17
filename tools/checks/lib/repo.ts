// Small file helpers shared by the checks. Paths are repo-relative with forward slashes.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  'coverage',
  '.expo',
  'android',
  'ios',
]);

export const repoRoot = process.cwd();

export function toRepoPath(absolute: string): string {
  return relative(repoRoot, absolute).split(sep).join('/');
}

/** Every file under `dir` (repo-relative), skipping dependency and build folders. */
export function walk(dir: string): string[] {
  const absolute = join(repoRoot, dir);
  if (!existsSync(absolute)) return [];
  const out: string[] = [];
  const visit = (path: string): void => {
    for (const entry of readdirSync(path)) {
      const full = join(path, entry);
      if (statSync(full).isDirectory()) {
        if (!SKIP_DIRS.has(entry)) visit(full);
      } else {
        out.push(toRepoPath(full));
      }
    }
  };
  visit(absolute);
  return out;
}

export function read(path: string): string {
  return readFileSync(join(repoRoot, path), 'utf8');
}

export function exists(path: string): boolean {
  return existsSync(join(repoRoot, path));
}
