// The accepted advisory exceptions (design 08 §18.4), read the same way by every check: the
// [[IgnoredVulns]] entries of osv-scanner.toml and pnpm's audit.ignore in pnpm-workspace.yaml.
import { parse } from 'yaml';
import { read } from './repo.ts';

export interface OsvException {
  id: string;
  ignoreUntil: string;
  reason: string;
}

/** Each [[IgnoredVulns]] entry; a missing field is ''. */
export function osvExceptions(toml: string = read('osv-scanner.toml')): OsvException[] {
  return toml
    .split('[[IgnoredVulns]]')
    .slice(1)
    .map((block) => ({
      id: /^id = "([^"]+)"$/m.exec(block)?.[1] ?? '',
      ignoreUntil: /^ignoreUntil = (\d{4}-\d{2}-\d{2})$/m.exec(block)?.[1] ?? '',
      reason: /^reason = "([^"]*)"$/m.exec(block)?.[1] ?? '',
    }));
}

/** The ids in pnpm's audit.ignore; [] when there is none. */
export function auditIgnore(workspace: string = read('pnpm-workspace.yaml')): string[] {
  return (parse(workspace) as { audit?: { ignore?: string[] } }).audit?.ignore ?? [];
}
