// B23 part a1 (design 02 §14.2–§14.3, §12.1): the demo seed's people. Fictitious people only (the personas of
// packages/test-fixtures/personas.json), dates relative to the reset, and the same bytes for the same reset
// instant.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { demoPlan, demoScript, demoSql, emailsOutsideTest } from './seed.ts';

// Wed 2 Dec 2026, 10:00 in Beirut (UTC+2 in winter).
const WED = new Date('2026-12-02T08:00:00.000Z');
const plan = demoPlan(WED);
const member = (username: string) => {
  const found = plan.members.find((m) => m.username === username);
  if (found === undefined) throw new Error(`no member ${username}`);
  return found;
};

describe('the demo seed is deterministic (B23: two runs give byte-identical output)', () => {
  it('gives the same bytes for the same reset instant, and other dates for another', () => {
    expect(demoSql(WED)).toBe(demoSql(new Date(WED.getTime())));
    expect(demoScript(WED)).toBe(demoScript(new Date(WED.getTime())));
    expect(demoSql(new Date('2026-12-09T08:00:00Z'))).not.toBe(demoSql(WED));
  });
});

describe('the people (02 §14.3, §12.1)', () => {
  it('seeds the 40 members of the persona file, never a refused persona', () => {
    expect(plan.members).toHaveLength(40);
    const groups = (g: string) => plan.members.filter((m) => m.group === g);
    expect([groups('student').length, groups('teacher').length, groups('psg').length]).toEqual([
      24, 10, 6,
    ]);
    const drivers = (g: string) => groups(g).filter((m) => m.driver).length;
    expect([drivers('student'), drivers('teacher'), drivers('psg')]).toEqual([8, 6, 2]);
    expect(plan.members.map((m) => m.username)).not.toContain('lookalike');
    expect(plan.members.map((m) => m.username)).not.toContain('foreign.tenant');
  });

  it('keeps every account fictitious: the demo tenant, .test e-mails, the demo flag', () => {
    for (const m of plan.members) {
      expect(m.tid).toBe(plan.tenant);
      expect(m.email).toMatch(/@(net\.)?demo\.usj\.test$/);
    }
    expect(plan.tenant).toBe('11111111-1111-4111-8111-111111111111');
    expect(demoSql(WED)).toContain('is_demo');
  });

  it('gives the staff roles and the account states of the fixtures', () => {
    expect(member('joseph.chahine').roles).toEqual(['admin']);
    expect(member('lina.fares').roles).toEqual(['moderator']);
    expect(member('tarek.daher').state).toBe('suspended');
    expect(member('omar.zein').state).toBe('banned');
    expect(member('yara.rizk').state).toBe('not_onboarded');
    expect(member('yara.rizk').homeCampus).toBeNull();
    for (const m of plan.members.filter((x) => x.state !== 'not_onboarded')) {
      expect(m.homeCampus, m.username).not.toBeNull();
    }
    expect(member('karim.haddad').driver).toBe(true);
    expect(member('maya.khoury').driver).toBe(false);
    expect(plan.blocks).toEqual([
      ['karim.haddad', 'ziad.hayek'],
      ['elie.karam', 'omar.zein'],
    ]);
  });
});

describe('the SQL', () => {
  it('refuses any database that already holds an account, and loads in one transaction', () => {
    const body = demoSql(WED);
    expect(body.indexOf('if exists (select 1 from auth.users)')).toBeGreaterThan(-1);
    expect(body.indexOf('if exists (select 1 from auth.users)')).toBeLessThan(
      body.indexOf('insert into'),
    );
    const script = demoScript(WED);
    expect(script.startsWith('begin;\n')).toBe(true);
    expect(script.endsWith('commit;\n')).toBe(true);
  });

  it('writes every member and no refused persona', () => {
    const body = demoSql(WED);
    for (const m of plan.members) expect(body).toContain(`'${m.sub}'`);
    expect(body).not.toContain('5b000000-0000-4000-8000-000000000043');
    expect(body).not.toContain('usj.edu');
  });
});

describe('the PII scan over the generated seed (02 §14.2, 08 §22.3)', () => {
  // The generated SQL never enters git, so the pre-commit and branch gitleaks runs never see it: the scan
  // runs gitleaks' own rules (security/gitleaks.toml) over it here, as if it sat in supabase/seed/. The
  // planted value is assembled from pieces, so this file holds nothing the rules match.
  const j = (...parts: string[]): string => parts.join('');
  let root = '';
  let findings: { RuleID: string; File: string }[] = [];
  const config = fileURLToPath(new URL('../../security/gitleaks.toml', import.meta.url));

  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), 'cousj-seed-pii-'));
    mkdirSync(join(root, 'supabase', 'seed'), { recursive: true });
    writeFileSync(join(root, 'supabase', 'seed', 'demo.sql'), demoScript(WED));
    writeFileSync(
      join(root, 'supabase', 'seed', 'planted.sql'),
      `-- ${j('03 ', '123 456')}
`,
    );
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
    findings = JSON.parse(readFileSync(report, 'utf8')) as typeof findings;
  }, 60_000);

  afterAll(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('finds nothing in the generated seed, and the planted number (the scan works)', () => {
    const files = findings.map((f) => basename(f.File));
    expect(files).toContain('planted.sql');
    expect(files).not.toContain('demo.sql');
  });

  it('keeps every e-mail of the generated seed on a .test domain', () => {
    expect(emailsOutsideTest(`mail ${j('maya@', 'gmail.com')}, x@demo.usj.test`)).toEqual([
      j('maya@', 'gmail.com'),
    ]);
    expect(emailsOutsideTest(demoScript(WED))).toEqual([]);
  });
});
