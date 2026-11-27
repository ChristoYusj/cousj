// The accepted advisory exceptions (design 08 §18.4), read the same way by every check: the
// [[IgnoredVulns]] entries of osv-scanner.toml and pnpm's audit.ignore in pnpm-workspace.yaml.
import { parse } from 'yaml';
import { read } from './repo.ts';

export interface OsvException {
  id: string;
  ignoreUntil: string;
  reason: string;
}

/** A `[[IgnoredVulns]]` header line, matched against one whole line (no /m flag). */
const ENTRY_HEADER = /^[ \t]*\[\[IgnoredVulns\]\][ \t]*(?:#.*)?$/;

/**
 * The only lines an entry may hold, each in one exact one-line form, matched against one whole line: no
 * indent, no comment, no escape, no multi-line string (round 2 of deepmerge-withdrawn).
 */
const ENTRY_LINE = [
  { key: 'id', line: /^id = "([^"\\]+)"$/ },
  { key: 'ignoreUntil', line: /^ignoreUntil = (\d{4}-\d{2}-\d{2})$/ },
  { key: 'reason', line: /^reason = "([^"\\]*)"$/ },
] as const;

type EntryKey = (typeof ENTRY_LINE)[number]['key'];

/**
 * Characters a line may not hold: the control characters (TOML allows only the tab) and the line and
 * paragraph separators U+2028 and U+2029, which JavaScript would treat as a line end. A lone CR is a
 * control character too (check of the round-2 fix).
 */
const FORBIDDEN = new RegExp(
  `[\\x00-\\x08\\x0a-\\x1f\\x7f-\\x9f${String.fromCharCode(0x2028, 0x2029)}]`,
);

/**
 * The lines of osv-scanner.toml, cut at \n only (a CR before it and a BOM at the start are dropped), so
 * every reader here sees the same lines.
 */
function tomlLines(toml: string): string[] {
  const text = toml.startsWith(String.fromCharCode(0xfeff)) ? toml.slice(1) : toml;
  return text.split('\n').map((line) => (line.endsWith('\r') ? line.slice(0, -1) : line));
}

/** The key an entry line sets and its value, or undefined when it is not an exact one-line form. */
function entryLine(line: string): { key: EntryKey; value: string } | undefined {
  for (const form of ENTRY_LINE) {
    const match = form.line.exec(line);
    if (match !== null) return { key: form.key, value: match[1] ?? '' };
  }
  return undefined;
}

/** Each [[IgnoredVulns]] entry, with the first value of each key; a missing field is ''. */
export function osvExceptions(toml: string = read('osv-scanner.toml')): OsvException[] {
  const entries: OsvException[] = [];
  let current: OsvException | undefined;
  for (const line of tomlLines(toml)) {
    if (line.trim().startsWith('[')) {
      // Another table ends the entry; only an [[IgnoredVulns]] header starts one.
      current = ENTRY_HEADER.test(line) ? { id: '', ignoreUntil: '', reason: '' } : undefined;
      if (current !== undefined) entries.push(current);
      continue;
    }
    const found = current === undefined ? undefined : entryLine(line);
    if (current !== undefined && found !== undefined && current[found.key] === '') {
      current[found.key] = found.value;
    }
  }
  return entries;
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
  tomlLines(toml).forEach((line, index) => {
    const where = `osv-scanner.toml line ${String(index + 1)}`;
    if (FORBIDDEN.test(line)) {
      problems.push(`${where}: a control character, U+2028 or U+2029 (it could hide a key)`);
      return;
    }
    const text = line.trim();
    if (text === '' || text.startsWith('#')) return;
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
    const key = entryLine(line)?.key;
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
