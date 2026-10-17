// rcm-check (design 09 §9.4, §9.2): every row of docs/rcm.yaml has a known status and source; a done row
// names evidence paths that exist; an ADD-DOC-* row always names the docs paths that cover its topic.
// Usage: node tools/checks/rcm-check.ts
import { parse } from 'yaml';
import { exists, read } from './lib/repo.ts';

const STATUSES = ['planned', 'in-progress', 'done', 'n/a'];
const SOURCES = ['brief', 'addendum'];
const ID = /^[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*$/;

const isStrings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

export function checkRcm(
  doc: unknown,
  pathExists: (path: string) => boolean,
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
    if (!SOURCES.includes(String(row['source'])))
      findings.push(`${id}: source must be brief or addendum`);
    if (typeof row['text'] !== 'string' || row['text'].trim() === '')
      findings.push(`${id}: text is missing`);
    if (!isStrings(row['steps'])) findings.push(`${id}: steps must be a list of step ids`);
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
    if (id.startsWith('ADD-')) addRows.push({ id, status });
  });
  return { findings, addRows };
}

/** The rcm row ids, for the fs-coverage check. */
export function rcmIds(): Set<string> {
  const doc = parse(read('docs/rcm.yaml')) as { rows?: { id?: string }[] };
  return new Set((doc.rows ?? []).map((row) => row.id ?? ''));
}

export function runRcmCheck(): {
  findings: string[];
  addRows: { id: string; status: string }[];
  rows: number;
} {
  const doc: unknown = parse(read('docs/rcm.yaml'));
  const result = checkRcm(doc, exists);
  const rows = Array.isArray((doc as { rows?: unknown }).rows)
    ? (doc as { rows: unknown[] }).rows.length
    : 0;
  return { ...result, rows };
}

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
