// The custom gitleaks rules of security/gitleaks.toml (design 08 §22.3), run through the real
// gitleaks binary (pnpm dev:doctor checks its pinned version). Every value below is fictitious.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

interface Finding {
  RuleID: string;
  File: string;
}

// Resolved from this file, not the working directory, so the test runs from any folder.
const config = fileURLToPath(new URL('../../security/gitleaks.toml', import.meta.url));
let root = '';
let findings: Finding[] = [];

// The planted values are assembled from pieces, so this file itself holds nothing the rules match
// and the pre-commit hook needs no allowlist for it.
const j = (...parts: string[]): string => parts.join('');
const files: Record<string, string> = {
  'phone-plain.md': `Call ${j('03 ', '123 456')} tonight.\n`,
  'phone-intl.md': `Or ${j('+961 70 ', '123 456')}.\n`,
  'phone-dashes.md': `Or ${j('+961-70-', '123-456')}, or ${j('70-', '123456')}.\n`,
  'phone-wa.md': `See https://wa.me/${j('96171', '123456')} for chat.\n`,
  'phone-00.md': `Dial ${j('0096171', '123456')}.\n`,
  'coords.md': 'The campus point is 35.3965499, 33.8938021.\n',
  'phone-csv.csv': `name,phone\nMaya,${j('031', '23456')}\n`,
  // Decimal commas, including OSM's 7-decimal precision with a leading 0 (33,0312345).
  'coords-csv.csv': 'lat,lng\n35.3965499,33.8938021\n35,3965499\n33,0312345\n',
  'hashes.md': 'integrity sha512-a3123456b and 3_600_000 ms\n',
  'address.md': `Write to ${j('Maya.K@', 'USJ.EDU.LB')}.\n`,
  'docs/concept/00-brief-verbatim.md': `Send it to ${j('someone@', 'usj.edu.lb')}.\n`,
  'packages/test-fixtures/golden/vehicles.json': `{"plate": "${j('B 1', '23456')}"}\n`,
  'supabase/seed/demo.ts': `const plate = '${j('G 9', '8765')}';\n`,
  'supabase/seed/sentinel.ts': "const plate = 'X 12345';\n",
  'src/plate-elsewhere.ts': `const label = '${j('B 1', '23456')}';\n`,
  // SVG path data: drawing coordinates that can look like a phone number (found on a design board).
  'design/board.dc.html': `<path d="M186 0 C196 ${j('70 174', ' 130')} 202 252" stroke="#D6D1CA"/>\n`,
  'apps/mobile/assets/brand/icon.svg': `<svg><path d="M0 0 C196 ${j('70 174', ' 130')} 9 9"/></svg>\n`,
  // …but a line that also shows text is not exempt, so a number in the text is caught (Codex, B01b).
  'design/mixed.dc.html': `<svg><path d="M0 0"/><text>${j('03 123', ' 456')}</text></svg>\n`,
  // …nor is a line whose other tags carry the number in an attribute (Codex, B01b round 2).
  'design/contact.dc.html': `<input type="tel" value="${j('03 123', ' 456')}"><svg><path d="M0 0"/></svg>\n`,
  // USJ's Entra tenant ID is public (its OpenID metadata); another GUID-shaped token is not.
  'tenant.md': `AUTH_ALLOWED_TIDS=${j('2ad96934-43e5-41c2-', '9761-f335fe214cc3')}\n`,
  // USJ's public service mailboxes; the organiser's address, a person's, is allowed only in the brief.
  'docs/design/research/usj-roles.md': `Write to ${j('sti-sec@', 'usj.edu.lb')}, ${j('sti@', 'usj.edu.lb')}, ${j('adm-mail@', 'usj.edu.lb')} or ${j('dmarc@', 'usj.edu.lb')}.\n`,
  'docs/design/research/organiser.md': `The organiser is ${j('a.person@', 'usj.edu.lb')}.\n`,
  'token.md': `AUTH_TOKEN=${j('9f8b7c6d-5e4f-', '4a3b-2c1d-0e9f8a7b6c5d')}\n`,
};

const hits = (rule: string): string[] =>
  findings
    .filter((finding) => finding.RuleID === rule)
    .map((finding) => finding.File.replaceAll('\\', '/'))
    .map((file) => file.slice(file.indexOf(root.replaceAll('\\', '/')) + root.length + 1));

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'cousj-gitleaks-'));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  const report = join(root, 'report.json');
  try {
    execFileSync(
      'gitleaks',
      [
        'dir',
        root,
        '--config',
        config,
        '--no-banner',
        '--report-format',
        'json',
        '--report-path',
        report,
      ],
      { stdio: 'ignore' },
    );
  } catch {
    // gitleaks exits 1 when it finds leaks; the report is still written.
  }
  findings = JSON.parse(readFileSync(report, 'utf8')) as Finding[];
  // Starting the gitleaks binary once took over Vitest's default 10 s on the Windows PC when every
  // test file ran together with coverage (three `pnpm verify` runs on Tue 10 Nov 2026); alone it
  // takes under a second. The limit is for this setup only: no test's own limit changes.
}, 60_000);

afterAll(() => {
  rmSync(root, { recursive: true, force: true });
});

describe('lebanese-mobile-number-after-comma', () => {
  it('catches a number after a comma when it starts with 0, +961 or 00961 (a CSV field)', () => {
    expect(hits('lebanese-mobile-number-after-comma')).toContain('phone-csv.csv');
  });

  it('leaves comma-separated coordinates and decimal commas alone', () => {
    expect(hits('lebanese-mobile-number-after-comma')).not.toContain('coords-csv.csv');
    expect(hits('lebanese-mobile-number')).not.toContain('coords-csv.csv');
  });
});

describe('lebanese-mobile-number', () => {
  it('catches the 08 §22.3 formats, with spaces, dashes or none', () => {
    expect(hits('lebanese-mobile-number')).toEqual(
      expect.arrayContaining([
        'phone-plain.md',
        'phone-intl.md',
        'phone-dashes.md',
        'phone-wa.md',
        'phone-00.md',
      ]),
    );
  });

  it('leaves coordinates, hashes and separated literals alone', () => {
    expect(hits('lebanese-mobile-number')).not.toContain('coords.md');
    expect(hits('lebanese-mobile-number')).not.toContain('hashes.md');
  });

  it('catches a number in the text of a line that also holds path data', () => {
    expect(hits('lebanese-mobile-number')).toContain('design/mixed.dc.html');
  });

  it('catches a number in an attribute of another tag on a line with path data', () => {
    expect(hits('lebanese-mobile-number')).toContain('design/contact.dc.html');
  });

  it('leaves SVG path data alone, on design boards and in app assets', () => {
    expect(hits('lebanese-mobile-number')).not.toContain('design/board.dc.html');
    expect(hits('lebanese-mobile-number')).not.toContain('apps/mobile/assets/brand/icon.svg');
  });
});

describe('the default rules with our allowlist', () => {
  it("lets USJ's public tenant ID through but still catches another GUID-shaped token", () => {
    expect(hits('generic-api-key')).not.toContain('tenant.md');
    expect(hits('generic-api-key')).toContain('token.md');
  });
});

describe('usj-address', () => {
  it('catches a real-format address in any letter case', () => {
    expect(hits('usj-address')).toContain('address.md');
  });

  it('allows the brief, which names the organiser', () => {
    expect(hits('usj-address')).not.toContain('docs/concept/00-brief-verbatim.md');
  });

  it("allows USJ's public service mailboxes anywhere", () => {
    expect(hits('usj-address')).not.toContain('docs/design/research/usj-roles.md');
  });

  it("catches the organiser's address outside the brief: a person's address, not a service mailbox", () => {
    expect(hits('usj-address')).toContain('docs/design/research/organiser.md');
  });
});

describe('real-format-plate', () => {
  it('catches a real-format plate in seed data and in any fixtures folder', () => {
    expect(hits('real-format-plate')).toEqual(
      expect.arrayContaining([
        'packages/test-fixtures/golden/vehicles.json',
        'supabase/seed/demo.ts',
      ]),
    );
  });

  it('accepts the sentinel X plates and ignores code outside seed and fixtures', () => {
    expect(hits('real-format-plate')).not.toContain('supabase/seed/sentinel.ts');
    expect(hits('real-format-plate')).not.toContain('src/plate-elsewhere.ts');
  });
});
