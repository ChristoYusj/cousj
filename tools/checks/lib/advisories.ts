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
 * such line is a problem; a value that spans lines is one too (it fails closed).
 */
export function osvConfigProblems(toml: string = read('osv-scanner.toml')): string[] {
  const problems: string[] = [];
  let inEntry = false;
  toml.split(/\r?\n/).forEach((line, index) => {
    const text = line.trim();
    if (text === '' || text.startsWith('#')) return;
    const where = `osv-scanner.toml line ${String(index + 1)}`;
    if (text.startsWith('[')) {
      inEntry = ENTRY_HEADER.test(line);
      if (!inEntry) problems.push(`${where}: only [[IgnoredVulns]] tables are allowed: ${text}`);
      return;
    }
    if (!inEntry) {
      problems.push(`${where}: a key outside an [[IgnoredVulns]] entry: ${text}`);
    } else if (!/^(?:id|ignoreUntil|reason)[ \t]*=/.test(text)) {
      problems.push(`${where}: an entry holds only id, ignoreUntil and reason: ${text}`);
    }
  });
  return problems;
}

/** The ids in pnpm's audit.ignore; [] when there is none. */
export function auditIgnore(workspace: string = read('pnpm-workspace.yaml')): string[] {
  return (parse(workspace) as { audit?: { ignore?: string[] } }).audit?.ignore ?? [];
}
