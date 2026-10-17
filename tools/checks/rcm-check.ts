// rcm-check (design 09 §9.4, §9.2): every row of docs/rcm.yaml has a known status and source; a done row
// names evidence paths that exist; an ADD-DOC-* row always names the docs paths that cover its topic.
// Usage: node tools/checks/rcm-check.ts
import { parse } from 'yaml';
import { stepIds } from '../docs/steps.ts';
import { exists, read } from './lib/repo.ts';

const STATUSES = ['planned', 'in-progress', 'done', 'n/a'];
const SOURCES = ['brief', 'addendum'];
const ID = /^[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*$/;

export const isStrings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

export function checkRcm(
  doc: unknown,
  pathExists: (path: string) => boolean,
  knownSteps?: Set<string>,
): { findings: string[]; addRows: { id: string; status: string }[] } {
  const findings: string[] = [];
  const addRows: { id: string; status: string }[] = [];
  const root = (doc ?? {}) as { version?: unknown; rows?: unknown };
  if (root.version !== 1) findings.push('docs/rcm.yaml: version must be 1');
  if (!Array.isArray(root.rows))
    return { findings: [...findings, 'docs/rcm.yaml: rows must be a list'], addRows };
  const seen = new Set<string>();
  root.rows.forEach((raw: unknown, index) => {
    const row = (raw ?? {}) as Record<string, unknown>;
    const where = `docs/rcm.yaml row ${String(index + 1)}`;
    const id = typeof row['id'] === 'string' ? row['id'] : '';
    if (!ID.test(id)) {
      findings.push(`${where}: id "${id}" is missing or malformed`);
      return;
    }
    if (seen.has(id)) findings.push(`${id}: duplicate id`);
    seen.add(id);
    const status = typeof row['status'] === 'string' ? row['status'] : '';
    if (!STATUSES.includes(status))
      findings.push(`${id}: status must be one of ${STATUSES.join(', ')}`);
    if (id.startsWith('ADD-')) addRows.push({ id, status });
    if (!SOURCES.includes(String(row['source'])))
      findings.push(`${id}: source must be brief or addendum`);
    if (typeof row['text'] !== 'string' || row['text'].trim() === '')
      findings.push(`${id}: text is missing`);
    const steps = row['steps'];
    if (!isStrings(steps)) findings.push(`${id}: steps must be a list of step ids`);
    else if (knownSteps !== undefined)
      for (const step of steps)
        if (!knownSteps.has(step)) findings.push(`${id}: unknown step ${step}`);
    const evidence = row['evidence'];
    if (!isStrings(evidence)) {
      findings.push(`${id}: evidence must be a list of paths`);
      return;
    }
    if (status === 'done' || id.startsWith('ADD-DOC')) {
      if (evidence.length === 0)
        findings.push(
          `${id}: ${status === 'done' ? 'a done row' : 'an ADD-DOC row'} needs evidence paths`,
        );
      for (const path of evidence)
        if (!pathExists(path)) findings.push(`${id}: evidence path does not exist: ${path}`);
    }
  });
  return { findings, addRows };
}

const rowsOf = (doc: unknown): unknown[] => {
  const rows = (doc as { rows?: unknown } | null)?.rows;
  return Array.isArray(rows) ? rows : [];
};

/** The row ids of a parsed rcm.yaml; malformed rows are skipped here and reported by checkRcm. */
export function rcmIdsOf(doc: unknown): Set<string> {
  const ids = new Set<string>();
  for (const row of rowsOf(doc)) {
    const id = (row as { id?: unknown } | null)?.id;
    if (typeof id === 'string') ids.add(id);
  }
  return ids;
}

/** The rcm row ids, for the fs-coverage check. */
export const rcmIds = (): Set<string> => rcmIdsOf(parse(read('docs/rcm.yaml')));

export function runRcmCheck(): {
  findings: string[];
  addRows: { id: string; status: string }[];
  rows: number;
} {
  const doc: unknown = parse(read('docs/rcm.yaml'));
  const result = checkRcm(doc, exists, stepIds());
  return { ...result, rows: rowsOf(doc).length };
}

/* v8 ignore next -- @preserve */
if (import.meta.main) {
  const { findings, addRows, rows } = runRcmCheck();
  if (findings.length > 0) {
    console.error('rcm-check: failed (design 09 §9.4)');
    for (const finding of findings) console.error(`  - ${finding}`);
    process.exit(1);
  }
  console.log(`rcm-check: OK (${String(rows)} rows)`);
  for (const row of addRows) console.log(`  ${row.id.padEnd(22)} ${row.status}`);
}
