// Small file helpers shared by the checks. Paths are repo-relative with forward slashes.
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The repository root, found from this file's location, so a check runs from any folder. */
export const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));

// Dependency and tool folders, skipped wherever they are.
const SKIP_ANYWHERE = new Set(['node_modules', '.git', '.expo', '.turbo']);
// Build output, skipped only where it is generated: at the root or a workspace package's root, and the
// native folders that `expo prebuild` writes. A source folder that happens to be named build or ios
// (apps/mobile/src/ios) is still scanned.
const GENERATED = [
  /^(?:(?:apps|packages)\/[^/]+\/)?(?:dist|build|coverage)$/,
  /^apps\/mobile\/(?:android|ios)$/,
];

function toRepoPath(root: string, absolute: string): string {
  return relative(root, absolute).split(sep).join('/');
}

/** Every file under `dir` (repo-relative). Directory links are never followed. */
export function walk(dir: string, root: string = repoRoot): string[] {
  const absolute = join(root, dir);
  if (!existsSync(absolute)) return [];
  const out: string[] = [];
  const visit = (path: string): void => {
    for (const entry of readdirSync(path)) {
      const full = join(path, entry);
      const stat = lstatSync(full);
      if (stat.isSymbolicLink()) continue;
      const repoPath = toRepoPath(root, full);
      if (stat.isDirectory()) {
        if (!SKIP_ANYWHERE.has(entry) && !GENERATED.some((pattern) => pattern.test(repoPath))) {
          visit(full);
        }
      } else {
        out.push(repoPath);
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
