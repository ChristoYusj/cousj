// pnpm docs:check (design 09 §9.4): the docs gates that exist from B01b: rcm-check, fs-coverage, and the
// generated docs being up to date (steps.md, the FS cards, the configuration reference). It also counts
// the TODO(docs) stubs (informational until G-Q).
// Usage: node tools/docs/check.ts
import { exists, read, walk } from '../checks/lib/repo.ts';
import { rcmIds, runRcmCheck } from '../checks/rcm-check.ts';
import { generateConfigReference } from './config.ts';
import { cardPath, generateCards, loadFeatures } from './features.ts';
import { generateSteps } from './steps.ts';

export function checkFsCoverage(
  features: Record<string, unknown>[],
  ids: Set<string>,
  pathExists: (path: string) => boolean,
): string[] {
  const findings: string[] = [];
  const seen = new Set<string>();
  for (const feature of features) {
    const id = String(feature['id']);
    if (seen.has(id)) findings.push(`${id}: duplicate feature id`);
    seen.add(id);
    const path = cardPath({ id, slug: String(feature['slug']) });
    if (!pathExists(path))
      findings.push(`${id}: its card ${path} does not exist (run pnpm docs:gen)`);
    const rows = Array.isArray(feature['rcm']) ? (feature['rcm'] as unknown[]).map(String) : [];
    if (rows.length === 0) findings.push(`${id}: names no rcm.yaml row`);
    for (const row of rows)
      if (!ids.has(row)) findings.push(`${id}: names an unknown rcm.yaml row ${row}`);
  }
  return findings;
}

/** A card left behind when a feature is renamed or removed would still print in the FS. */
export function orphanCards(paths: string[], generated: Set<string>): string[] {
  return paths
    .filter((path) => /^docs\/fs\/FS-[^/]*\.md$/.test(path) && !generated.has(path))
    .map(
      (path) => `${path}: no docs/features.yaml entry generates this card (rename or delete it)`,
    );
}

export function countTodos(text: string): number {
  return text.split('TODO(docs)').length - 1;
}

/** The generated docs that must equal what docs:gen would write. */
export function generatedFiles(): Map<string, string> {
  const files = new Map<string, string>([
    ['docs/steps.md', generateSteps()],
    ['docs/generated/config-reference.md', generateConfigReference()],
  ]);
  for (const [path, text] of generateCards()) files.set(path, text);
  return files;
}

function main(): void {
  const findings: string[] = [];
  const rcm = runRcmCheck();
  findings.push(...rcm.findings);
  findings.push(
    ...checkFsCoverage(loadFeatures() as unknown as Record<string, unknown>[], rcmIds(), exists),
  );
  const generated = generatedFiles();
  for (const [path, text] of generated) {
    if (!exists(path) || read(path) !== text) {
      findings.push(`${path}: out of date (run pnpm docs:gen)`);
    }
  }
  findings.push(...orphanCards(walk('docs/fs'), new Set(generated.keys())));
  const todos = walk('docs')
    .filter((path) => path.endsWith('.md') && !path.startsWith('docs/design/'))
    .reduce((sum, path) => sum + countTodos(read(path)), 0);
  if (findings.length > 0) {
    console.error('docs:check: failed (design 09 §9.4)');
    for (const finding of findings) console.error(`  - ${finding}`);
    process.exit(1);
  }
  console.log(
    `docs:check: OK (rcm ${String(rcm.rows)} rows, ${String(loadFeatures().length)} features, generated docs up to date; ${String(todos)} TODO(docs) stubs)`,
  );
}

if (import.meta.main) main();
