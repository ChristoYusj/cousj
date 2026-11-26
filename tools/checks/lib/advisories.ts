// The accepted advisory exceptions (design 08 §18.4), read the same way by every check: the
// [[IgnoredVulns]] entries of osv-scanner.toml and pnpm's audit.ignore in pnpm-workspace.yaml.
import { parse } from 'yaml';
import { read } from './repo.ts';

export interface OsvException {
  id: string;
  ignoreUntil: string;
  reason: string;
}

/** A `[[IgnoredVulns]]` header line; the name inside a comment or a string is not one. */
const ENTRY_HEADER = /^[ \t]*\[\[IgnoredVulns\]\][ \t]*(?:#.*)?$/m;

/**
 * The only lines an entry may hold, each in the one-line form osvExceptions reads: no indent, no comment,
 * no escape, no multi-line string (round 2 of deepmerge-withdrawn).
 */
const ENTRY_LINE = [
  { key: 'id', line: /^id = "[^"\\]+"$/ },
  { key: 'ignoreUntil', line: /^ignoreUntil = \d{4}-\d{2}-\d{2}$/ },
  { key: 'reason', line: /^reason = "[^"\\]*"$/ },
];

/** Each [[IgnoredVulns]] entry; a missing field is ''. */
export function osvExceptions(toml: string = read('osv-scanner.toml')): OsvException[] {
  return toml
    .split(new RegExp(ENTRY_HEADER.source, 'm'))
    .slice(1)
    .map((block) => ({
      id: /^id = "([^"]+)"$/m.exec(block)?.[1] ?? '',
      ignoreUntil: /^ignoreUntil = (\d{4}-\d{2}-\d{2})$/m.exec(block)?.[1] ?? '',
      reason: /^reason = "([^"]*)"$/m.exec(block)?.[1] ?? '',
    }));
}

/**
 * Every line of osv-scanner.toml that is not a comment, a blank line or part of an [[IgnoredVulns]] entry
 * (its header, then `id`, `ignoreUntil` and `reason`). osv-scanner also honours a top-level inline key
 * (`IgnoredVulns = [...]`, `PackageOverrides = [...]`), which the header-based checks cannot see, so any
 * such line is a problem. Inside an entry each key comes once, in the one-line form of ENTRY_LINE, so a
 * multi-line string cannot hide a decoy key from osvExceptions (it fails closed).
 */
export function osvConfigProblems(toml: string = read('osv-scanner.toml')): string[] {
  const problems: string[] = [];
  let inEntry = false;
  const seen = new Set<string>();
  toml.split(/\r?\n/).forEach((line, index) => {
    const text = line.trim();
    if (text === '' || text.startsWith('#')) return;
    const where = `osv-scanner.toml line ${String(index + 1)}`;
    if (text.startsWith('[')) {
      inEntry = ENTRY_HEADER.test(line);
      seen.clear();
      if (!inEntry) problems.push(`${where}: only [[IgnoredVulns]] tables are allowed: ${text}`);
      return;
    }
    if (!inEntry) {
      problems.push(`${where}: a key outside an [[IgnoredVulns]] entry: ${text}`);
      return;
    }
    // Round 2: only the exact one-line forms osvExceptions reads, so no multi-line string can hide a
    // decoy expiry from it, and each key once, so the key it reads is the one osv-scanner uses.
    const key = ENTRY_LINE.find((form) => form.line.test(line.replace(/\r$/, '')))?.key;
    if (key === undefined) {
      problems.push(
        `${where}: an entry holds only one-line id = "…", ignoreUntil = YYYY-MM-DD and reason = "…": ${text}`,
      );
    } else if (seen.has(key)) {
      problems.push(`${where}: ${key} is given twice in one entry`);
    } else {
      seen.add(key);
    }
  });
  return problems;
}

/** The ids in pnpm's audit.ignore; [] when there is none. */
export function auditIgnore(workspace: string = read('pnpm-workspace.yaml')): string[] {
  return (parse(workspace) as { audit?: { ignore?: string[] } }).audit?.ignore ?? [];
}
