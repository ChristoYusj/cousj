// The commit-msg hook's check (design 09 §2.8): Conventional Commits 1.0 with the CoUSJ types and
// scopes, a header of at most 72 characters, and the required `Step: <id>` footer.
// Usage: node tools/checks/commit-msg.ts <path-to-message-file>
import { readFileSync } from 'node:fs';

const TYPES = ['feat', 'fix', 'test', 'docs', 'refactor', 'perf', 'build', 'ci', 'chore', 'revert'];
const SCOPES = [
  'mobile',
  'console',
  'db',
  'rls',
  'auth',
  'rpc',
  'jobs',
  'realtime',
  'push',
  'maps',
  'routing',
  'pricing',
  'wallet',
  'live',
  'seed',
  'e2e',
  'infra',
  'ci',
  'security',
  'docs',
  'deps',
  'i18n',
  'tokens',
];
const MAX_HEADER = 72;
const HEADER = /^(?<type>[a-z]+)\((?<scope>[a-z0-9-]+)\)!?: \S/;
// B00 … B114, lettered steps (B01a, B38a, B50a), fix sub-steps (B54.1) and AT-1 … AT-7.
const STEP_FOOTER = /^Step: (?:B\d{2,3}[a-z]?(?:\.\d+)?|AT-\d)$/m;

/** The Conventional Commits header rules, shared with the PR-title check (the title is the squash subject). */
export function checkHeader(header: string, noun = 'header'): string[] {
  const findings: string[] = [];
  const match = HEADER.exec(header);
  if (!match?.groups) {
    findings.push(`the ${noun} must read "type(scope): subject", got "${header}"`);
  } else {
    const { type = '', scope = '' } = match.groups;
    if (!TYPES.includes(type)) findings.push(`unknown type "${type}" (use: ${TYPES.join(', ')})`);
    if (!SCOPES.includes(scope)) {
      findings.push(`unknown scope "${scope}" (use: ${SCOPES.join(', ')})`);
    }
  }
  if (header.length > MAX_HEADER) {
    findings.push(
      `the ${noun} is ${String(header.length)} characters; the limit is ${String(MAX_HEADER)}`,
    );
  }
  return findings;
}

export function checkCommitMessage(message: string): string[] {
  const lines = message
    .replace(/\r\n/g, '\n')
    .split('\n')
    .filter((line) => !line.startsWith('#'));
  const header = lines.find((line) => line.trim() !== '');
  if (header === undefined) return ['the message is empty'];

  const findings = checkHeader(header);
  if (!STEP_FOOTER.test(lines.join('\n'))) {
    findings.push('the footer "Step: <id>" is missing or malformed (for example "Step: B01a")');
  }
  return findings;
}

/* v8 ignore next -- @preserve */
if (import.meta.main) {
  const file = process.argv[2];
  if (file === undefined) {
    console.error('usage: node tools/checks/commit-msg.ts <message-file>');
    process.exit(2);
  }
  const findings = checkCommitMessage(readFileSync(file, 'utf8'));
  if (findings.length > 0) {
    console.error('commit-msg: refused (design 09 §2.8)');
    for (const finding of findings) console.error(`  - ${finding}`);
    process.exit(1);
  }
}
