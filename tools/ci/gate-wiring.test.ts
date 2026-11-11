// The merge gate's own wiring (B02a review): ci-ok cannot pass by being skipped, it needs every other
// job, and a change to any file of the gate is labelled security-critical.
import { readdirSync, readFileSync } from 'node:fs';
import { matchesGlob } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import config from '../vitest.config.ts';

const repoFile = (path: string): string =>
  readFileSync(fileURLToPath(new URL(`../../${path}`, import.meta.url)), 'utf8');

interface Workflow {
  jobs: Record<string, { if?: string; needs?: string[] }>;
}

describe('pr-checks.yml ci-ok', () => {
  const workflow = parse(repoFile('.github/workflows/pr-checks.yml')) as Workflow;
  const ciOk = workflow.jobs['ci-ok'];

  it('runs on every event, drafts included, so no skipped ci-ok can count as a pass', () => {
    expect(ciOk?.if).toBe('always()');
  });

  it('needs every other job of the workflow', () => {
    const others = Object.keys(workflow.jobs).filter((job) => job !== 'ci-ok');
    expect([...(ciOk?.needs ?? [])].sort()).toEqual(others.sort());
  });
});

describe('the security-critical label covers the merge gate', () => {
  const config = parse(repoFile('.github/labeler.yml')) as Record<
    string,
    { 'changed-files': { 'any-glob-to-any-file': string[] }[] }[]
  >;
  const globs = (config['security-critical'] ?? []).flatMap((rule) =>
    rule['changed-files'].flatMap((entry) => entry['any-glob-to-any-file']),
  );

  it.each([
    '.github/workflows/pr-checks.yml',
    '.github/labeler.yml',
    '.github/actionlint.yaml',
    '.github/actions/setup-pnpm/action.yml',
    'tools/ci/versions.json',
    'tools/checks/no-skipped-tests.ts',
    'tools/vitest.config.ts',
    'security/gitleaks.toml',
    '.gitleaksignore',
    'infra/scripts/deploy.sh',
  ])('labels %s', (path) => {
    expect(globs.some((glob) => matchesGlob(path, glob))).toBe(true);
  });
});

describe('the B02b scanners in static', () => {
  const steps =
    (
      parse(repoFile('.github/workflows/pr-checks.yml')) as {
        jobs: Record<string, { steps: { run?: string }[] }>;
      }
    ).jobs['static']?.steps.map((step) => step.run ?? '') ?? [];

  it.each(['node tools/ci/semgrep.ts', 'node tools/ci/osv.ts', 'pnpm audit --audit-level high'])(
    'runs %s',
    (command) => {
      expect(steps.some((run) => run.includes(command))).toBe(true);
    },
  );
});

describe('dependabot.yml', () => {
  const config = (): {
    updates: {
      'package-ecosystem': string;
      cooldown?: Record<string, number>;
      'open-pull-requests-limit'?: number;
      'commit-message'?: { prefix?: string };
      ignore?: { 'dependency-name': string; 'update-types'?: string[] }[];
    }[];
  } =>
    parse(repoFile('.github/dependabot.yml')) as {
      updates: {
        'package-ecosystem': string;
        cooldown?: Record<string, number>;
        'open-pull-requests-limit'?: number;
        'commit-message'?: { prefix?: string };
        ignore?: { 'dependency-name': string; 'update-types'?: string[] }[];
      }[];
    };

  it('waits at least 7 days, as pnpm refuses versions younger than that (minimumReleaseAge)', () => {
    for (const update of config().updates) {
      for (const [key, days] of Object.entries(update.cooldown ?? {})) {
        expect(days, `${update['package-ecosystem']} ${key}`).toBeGreaterThanOrEqual(7);
      }
    }
  });

  it('opens no pull request for a routine version update, on any ecosystem (S0-163)', () => {
    // The limit counts version updates only: Dependabot's security updates still open their PRs.
    const updates = config().updates;
    expect(updates.length).toBeGreaterThan(0);
    expect(
      updates
        .filter((update) => update['open-pull-requests-limit'] !== 0)
        .map((update) => update['package-ecosystem']),
    ).toEqual([]);
  });

  it('writes PR titles the PR-title check accepts', () => {
    const prefixes = config().updates.map((update) => update['commit-message']?.prefix);
    // B03a added the docker-compose ecosystem (build(deps)), as the B02b decision planned.
    expect(prefixes).toEqual(['build(deps)', 'ci(deps)', 'build(deps)']);
  });

  it("keeps Expo SDK 57's set: an app package Expo pins is ignored for majors, and for minors when Expo pins the minor (#39 to #42)", () => {
    const pinned = JSON.parse(repoFile('node_modules/expo/bundledNativeModules.json')) as Record<
      string,
      string
    >;
    const app = JSON.parse(repoFile('apps/mobile/package.json')) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    const rules =
      config().updates.find((update) => update['package-ecosystem'] === 'npm')?.ignore ?? [];
    const ignored = (name: string): Set<string> =>
      new Set(
        rules
          .filter((rule) => matchesGlob(name, rule['dependency-name']))
          .flatMap((rule) => rule['update-types'] ?? []),
      );
    const wanted: [string, string][] = [];
    for (const name of Object.keys({ ...app.dependencies, ...app.devDependencies })) {
      const range = pinned[name];
      if (range === undefined) continue;
      wanted.push([name, 'version-update:semver-major']);
      if (!range.startsWith('^')) wanted.push([name, 'version-update:semver-minor']);
    }
    // jest-expo 57 is built on Jest 29; Jest 30 comes with the SDK upgrade
    wanted.push(
      ['jest', 'version-update:semver-major'],
      ['@types/jest', 'version-update:semver-major'],
    );
    expect(wanted.length).toBeGreaterThan(10);
    expect(
      wanted.filter(([name, type]) => !ignored(name).has(type)).map((pair) => pair.join(' ')),
    ).toEqual([]);
  });

  it('leaves expo and every package Expo pins to `expo install --fix`, patches included (#45)', () => {
    const pinned = JSON.parse(repoFile('node_modules/expo/bundledNativeModules.json')) as Record<
      string,
      string
    >;
    const app = JSON.parse(repoFile('apps/mobile/package.json')) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    const rules =
      config().updates.find((update) => update['package-ecosystem'] === 'npm')?.ignore ?? [];
    const levels = ['major', 'minor', 'patch'].map((level) => `version-update:semver-${level}`);
    const names = ['expo', ...Object.keys({ ...app.dependencies, ...app.devDependencies })].filter(
      (name) => name === 'expo' || pinned[name] !== undefined,
    );
    const open = names.flatMap((name) => {
      const ignored = new Set(
        rules
          .filter((rule) => matchesGlob(name, rule['dependency-name']))
          .flatMap((rule) => rule['update-types'] ?? []),
      );
      // update-types only: an ignore rule without them, or with versions, would also stop security updates
      return levels.filter((level) => !ignored.has(level)).map((level) => `${name} ${level}`);
    });
    expect(names.length).toBeGreaterThan(10);
    expect(open).toEqual([]);
    expect(rules.every((rule) => (rule['update-types'] ?? []).length > 0)).toBe(true);
  });
});

describe('the B02c licence check and coverage floor', () => {
  const steps =
    (
      parse(repoFile('.github/workflows/pr-checks.yml')) as {
        jobs: Record<string, { steps: { run?: string }[] }>;
      }
    ).jobs['static']?.steps.map((step) => step.run ?? '') ?? [];
  const scripts = (path: string): Record<string, string> =>
    (JSON.parse(repoFile(path)) as { scripts: Record<string, string> }).scripts;

  it('runs the licence check in static and in pnpm verify (design 09 A3)', () => {
    expect(steps.some((run) => run.includes('node tools/checks/licences.ts'))).toBe(true);
    expect(scripts('package.json')['verify']).toContain('node tools/checks/licences.ts');
  });

  it('enforces 90 % of lines and branches in tools/ on every pnpm test (design 09 §4.12)', () => {
    expect(scripts('tools/package.json')['test']).toBe('vitest run --coverage');
    const coverage = config.test?.coverage as {
      provider?: string;
      thresholds?: { lines?: number; branches?: number };
    };
    expect(coverage.provider).toBe('v8');
    expect(coverage.thresholds?.lines).toBeGreaterThanOrEqual(90);
    expect(coverage.thresholds?.branches).toBeGreaterThanOrEqual(90);
  });

  it.each(['security/licence-exceptions.yaml', 'security/osi-licences.json'])(
    'labels %s security-critical, since an entry relaxes the gate',
    (path) => {
      const labeler = parse(repoFile('.github/labeler.yml')) as Record<
        string,
        { 'changed-files': { 'any-glob-to-any-file': string[] }[] }[]
      >;
      const globs = (labeler['security-critical'] ?? []).flatMap((rule) =>
        rule['changed-files'].flatMap((entry) => entry['any-glob-to-any-file']),
      );
      expect(globs.some((glob) => matchesGlob(path, glob))).toBe(true);
    },
  );
});

describe('the B03a db job, its static checks and the local stack', () => {
  const workflow = parse(repoFile('.github/workflows/pr-checks.yml')) as {
    jobs: Record<string, { steps: { run?: string }[]; 'timeout-minutes'?: number }>;
  };
  const runs = (job: string): string[] =>
    workflow.jobs[job]?.steps.map((step) => step.run ?? '') ?? [];
  const scripts = (JSON.parse(repoFile('package.json')) as { scripts: Record<string, string> })
    .scripts;

  it('runs the stack, the migrations, pgTAP, the SQL lint and splinter in order (design 09 §5.2)', () => {
    const db = runs('db');
    const order = [
      'pnpm exec supabase start -x vector,logflare,studio',
      'pnpm db:reset',
      'pnpm db:test',
      'pnpm db:lint',
      'pnpm db:advisors',
    ].map((command) => db.findIndex((run) => run.includes(command)));
    expect(order.every((index) => index >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(workflow.jobs['db']?.['timeout-minutes']).toBeLessThanOrEqual(25);
  });

  it.each(['node tools/checks/sql-conventions.ts', 'node tools/checks/stack-parity.ts'])(
    'runs %s in static',
    (command) => {
      expect(runs('static').some((run) => run.includes(command))).toBe(true);
    },
  );

  it('has the commands of design 01 §5.2.5', () => {
    expect(scripts['dev:up']).toContain('supabase start -x vector,logflare');
    expect(scripts['dev:up']).toContain(
      'docker compose -f infra/compose/docker-compose.dev.yml up',
    );
    expect(scripts['dev:down']).toContain('supabase stop');
    expect(scripts['db:reset']).toBe('supabase db reset');
    expect(scripts['db:test']).toBe('supabase test db');
    // Our schemas only: PostGIS's own functions in extensions are third-party code (B03a, recorded).
    expect(scripts['db:lint']).toBe(
      'supabase db lint --schema public,private,svc --level warning --fail-on error',
    );
    expect(scripts['db:advisors']).toBe('node tools/checks/advisors.ts');
  });

  it('turns every sign-up method off in supabase/config.toml (design 09 B03)', () => {
    const sections = new Map<string, Map<string, string>>();
    let current = '';
    for (const line of repoFile('supabase/config.toml').split(/\r?\n/)) {
      const header = /^\[([^\]]+)\]/.exec(line);
      if (header) current = header[1] ?? '';
      const pair = /^(\w+)\s*=\s*(.+?)\s*(?:#.*)?$/.exec(line);
      if (pair && !header) {
        const values = sections.get(current) ?? new Map<string, string>();
        values.set(pair[1] ?? '', pair[2] ?? '');
        sections.set(current, values);
      }
    }
    expect(sections.get('')?.get('project_id')).toBe('"cousj"');
    expect(sections.get('auth')?.get('enable_signup')).toBe('false');
    expect(sections.get('auth')?.get('enable_anonymous_sign_ins')).toBe('false');
    expect(sections.get('auth.email')?.get('enable_signup')).toBe('false');
    expect(sections.get('auth.sms')?.get('enable_signup')).toBe('false');
  });
});

describe('the B05a token gates (design 07 §3.1; 09 §5.2)', () => {
  const whole =
    (
      parse(repoFile('.github/workflows/pr-checks.yml')) as {
        jobs: Record<string, { steps: { run?: string }[] }>;
      }
    ).jobs['static']?.steps ?? [];
  const steps = whole.map((step) => step.run ?? '');
  const scripts = (JSON.parse(repoFile('package.json')) as { scripts: Record<string, string> })
    .scripts;

  it('has the three commands of 07 §3.1: the build, the drift check and the contrast test', () => {
    expect(scripts['tokens:build']).toBe('node packages/design-tokens/scripts/build.ts');
    expect(scripts['tokens:check']).toBe('node packages/design-tokens/scripts/build.ts --check');
    expect(scripts['tokens:test']).toBe('pnpm --filter @cousj/design-tokens test');
  });

  it('reaches the package through pnpm test, which the unit job and both verify commands run', () => {
    const tokens = JSON.parse(repoFile('packages/design-tokens/package.json')) as {
      name: string;
      scripts: Record<string, string>;
    };
    expect(tokens.name).toBe('@cousj/design-tokens');
    expect(tokens.scripts['test']).toBe('vitest run');
    expect(scripts['test']).toBe('pnpm -r --if-present test');
  });

  it('runs pnpm tokens:check in static, after stack-parity (design 09 §5.2)', () => {
    const parity = steps.findIndex((run) => run.includes('node tools/checks/stack-parity.ts'));
    const check = steps.findIndex((run) => run.includes('pnpm tokens:check'));
    expect(parity).toBeGreaterThanOrEqual(0);
    expect(check).toBeGreaterThan(parity);
  });

  // A step that mentions the command can still be unable to fail the job (review round 1 of B05a).
  it('runs it as a step that can fail the job: the command alone, no `if`, no continue-on-error', () => {
    const check = whole.filter((step) => (step.run ?? '').includes('tokens:check'));
    expect(check).toHaveLength(1);
    expect(check[0]?.run).toBe('pnpm tokens:check');
    expect(check[0]).not.toHaveProperty('if');
    expect(check[0]).not.toHaveProperty('continue-on-error');
  });

  it.each(['verify', 'verify:fast'])('runs pnpm tokens:check in pnpm %s', (script) => {
    expect(scripts[script]?.split(' && ')).toContain('pnpm tokens:check');
  });
});

describe('every workflow keeps the hardening of 08 §18.2 and 09 §5.1 (B06)', () => {
  const dir = fileURLToPath(new URL('../../.github/workflows/', import.meta.url));
  const files = readdirSync(dir).filter((file) => /\.ya?ml$/.test(file));

  it('reads the B06 lane among them', () => {
    expect(files).toContain('ios-sim.yml');
  });

  it.each(files)('%s: contents read at the top, pinned actions, no stored credentials', (file) => {
    const text = repoFile(`.github/workflows/${file}`);
    const workflow = parse(text) as {
      on?: Record<string, unknown>;
      permissions?: Record<string, string>;
      jobs: Record<string, { steps?: { uses?: string; with?: Record<string, unknown> }[] }>;
    };
    expect(workflow.permissions).toEqual({ contents: 'read' });
    expect(Object.keys(workflow.on ?? {})).not.toContain('pull_request_target');
    for (const line of text.split(/\r?\n/)) {
      const uses = /^\s*(?:-\s+)?uses:\s*(\S+)(.*)$/.exec(line);
      if (!uses || /^(?:\$|\.)\//.test(uses[1] ?? '')) continue;
      expect(uses[1], line).toMatch(/^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/);
      expect(uses[2], line).toMatch(/^\s+# v\d/);
    }
    for (const job of Object.values(workflow.jobs)) {
      for (const step of job.steps ?? []) {
        if (step.uses?.startsWith('actions/checkout@')) {
          expect(step.with?.['persist-credentials']).toBe(false);
        }
      }
    }
  });
});

describe('the B06 iOS simulator lane (design 09 §5.1, §5.5; ADR 0003)', () => {
  interface Step {
    uses?: string;
    run?: string;
    env?: Record<string, string>;
    with?: Record<string, unknown>;
  }
  interface Job {
    if?: string;
    environment?: string;
    permissions?: Record<string, string>;
    steps?: Step[];
    uses?: string;
    with?: Record<string, string>;
    secrets?: Record<string, string>;
  }
  interface Lane {
    on: Record<string, { inputs?: Record<string, { default?: string }>; types?: string[] } | null>;
    jobs: Record<string, Job>;
  }
  const lane = (): Lane => parse(repoFile('.github/workflows/ios-sim.yml')) as Lane;

  it('starts by hand (branch, suite), from another workflow, and on the ios-lane label', () => {
    const { on, jobs } = lane();
    expect(Object.keys(on).sort()).toEqual(['pull_request', 'workflow_call', 'workflow_dispatch']);
    for (const event of ['workflow_dispatch', 'workflow_call']) {
      expect(Object.keys(on[event]?.inputs ?? {}).sort()).toEqual(['branch', 'suite']);
      expect(on[event]?.inputs?.['suite']?.default).toBe('ios-evidence');
    }
    expect(on['pull_request']?.types).toEqual(['labeled', 'synchronize', 'reopened']);
    expect(jobs['trigger']?.if).toContain("github.event.label.name == 'ios-lane'");
    expect(jobs['trigger']?.if).toContain(
      "contains(github.event.pull_request.labels.*.name, 'ios-lane')",
    );
  });

  it('has one job, trigger, with read-only contents, in the ios-lane environment (08 P1.8)', () => {
    const { jobs } = lane();
    expect(Object.keys(jobs)).toEqual(['trigger']);
    expect(jobs['trigger']?.permissions).toEqual({ contents: 'read' });
    expect(jobs['trigger']?.environment).toBe('ios-lane');
  });

  it('calls the Codemagic API through the tested script, the token only in its env', () => {
    const steps = lane().jobs['trigger']?.steps ?? [];
    const call = steps.filter((step) => step.run?.includes('node tools/ci/codemagic-trigger.ts'));
    expect(call).toHaveLength(1);
    expect(call[0]?.env?.['CODEMAGIC_API_TOKEN']).toBe('${{ secrets.CODEMAGIC_API_TOKEN }}');
    expect(call[0]?.env?.['CODEMAGIC_APP_ID']).toBe('${{ vars.CODEMAGIC_APP_ID }}');
    for (const step of steps) {
      // No expression inside a script (template injection), and nothing that echoes or traces a value.
      expect(step.run ?? '').not.toContain('${{');
      expect(step.run ?? '').not.toMatch(/echo|printenv|set -x|\benv\b/);
    }
    const secretSteps = steps.filter((step) =>
      Object.values(step.env ?? {}).some((value) => value.includes('secrets.')),
    );
    expect(secretSteps).toEqual(call);
  });

  it('gates on exactly the ios-lane label and always runs by hand or weekly (B06 review R1-1)', () => {
    // Pinned whole: `||` for the label's `&&` would start Codemagic on any label (the 500 free minutes),
    // and `==` for `!=` on the event name would skip the weekly and manual runs.
    expect(lane().jobs['trigger']?.if).toBe(
      "github.event_name != 'pull_request' || " +
        "(github.event.action == 'labeled' && github.event.label.name == 'ios-lane') || " +
        "(github.event.action != 'labeled' && contains(github.event.pull_request.labels.*.name, 'ios-lane'))",
    );
  });

  it("sends the PR's head branch (never <n>/merge) or the input branch and suite (B06 review R1-1)", () => {
    const steps = lane().jobs['trigger']?.steps ?? [];
    const call = steps.find((step) => step.run?.includes('node tools/ci/codemagic-trigger.ts'));
    expect(call?.env?.['BRANCH']).toBe(
      "${{ github.event_name == 'pull_request' && github.head_ref || inputs.branch }}",
    );
    expect(call?.env?.['SUITE']).toBe(
      "${{ github.event_name == 'pull_request' && 'ios-evidence' || inputs.suite }}",
    );
  });

  it('is called by the weekly run for main with the ios-evidence suite (09 §5.4)', () => {
    const weekly = parse(repoFile('.github/workflows/weekly.yml')) as { jobs: Record<string, Job> };
    const job = weekly.jobs['ios-sim'];
    expect(job?.uses).toBe('./.github/workflows/ios-sim.yml');
    expect(job?.with).toEqual({ branch: 'main', suite: 'ios-evidence' });
    expect(job?.permissions).toEqual({ contents: 'read' });
    expect(job?.secrets).toEqual({ CODEMAGIC_API_TOKEN: '${{ secrets.CODEMAGIC_API_TOKEN }}' });
  });

  it('labels codemagic.yaml security-critical: it runs CI code on a Codemagic machine', () => {
    const labeler = parse(repoFile('.github/labeler.yml')) as Record<
      string,
      { 'changed-files': { 'any-glob-to-any-file': string[] }[] }[]
    >;
    const globs = (labeler['security-critical'] ?? []).flatMap((rule) =>
      rule['changed-files'].flatMap((entry) => entry['any-glob-to-any-file']),
    );
    expect(globs.some((glob) => matchesGlob('codemagic.yaml', glob))).toBe(true);
  });
});

describe('codemagic.yaml, the workflow ios-sim-lane (design 09 §5.5; ADR 0003)', () => {
  interface Codemagic {
    workflows: Record<
      string,
      {
        instance_type?: string;
        max_build_duration?: number;
        environment?: { xcode?: unknown; node?: unknown; vars?: Record<string, string> };
        triggering?: { events?: unknown[] };
        scripts?: { name: string; script: string }[];
        artifacts?: string[];
      }
    >;
  }
  const codemagic = (): Codemagic => parse(repoFile('codemagic.yaml')) as Codemagic;
  const workflow = () => codemagic().workflows['ios-sim-lane'];

  it('is the one workflow, on the M2 Mac mini, within 60 minutes, never started by a push', () => {
    expect(Object.keys(codemagic().workflows)).toEqual(['ios-sim-lane']);
    expect(workflow()?.instance_type).toBe('mac_mini_m2');
    expect(workflow()?.max_build_duration).toBeLessThanOrEqual(60);
    expect(workflow()?.triggering?.events).toEqual([]);
    expect(workflow()?.environment?.vars).toMatchObject({ APP_ENV: 'e2e', SUITE: 'ios-evidence' });
  });

  it('selects Xcode 26.6 and asserts it before anything else (BUILD-STEPS B06)', () => {
    expect(String(workflow()?.environment?.xcode)).toBe('26.6');
    expect(String(workflow()?.environment?.node)).toBe('24');
    expect(workflow()?.scripts?.[0]?.script.trim()).toBe(
      'node tools/ci/ios-sim-run.ts --check-xcode 26.6',
    );
  });

  it('prebuilds the e2e profile, builds for the simulator unsigned, then boots, tests and records', () => {
    const scripts = (workflow()?.scripts ?? []).map((script) => script.script);
    const prebuild = scripts.findIndex((script) =>
      script.includes('node tools/expo.ts e2e prebuild -p ios --clean'),
    );
    const build = scripts.findIndex((script) => script.includes('-sdk iphonesimulator'));
    const run = scripts.findIndex((script) =>
      script.includes('node tools/ci/ios-sim-run.ts --app'),
    );
    expect(prebuild).toBeGreaterThan(0);
    expect(build).toBeGreaterThan(prebuild);
    expect(run).toBeGreaterThan(build);
    expect(scripts[build]).toContain('CODE_SIGNING_ALLOWED=NO');
    expect(scripts[run]).toContain('--suite "$SUITE"');
    expect(scripts[run]).toContain('--record');
    expect(scripts[run]).toContain('--devices "iPhone 17,small"');
  });

  it('sets GIT_COMMIT for xcodebuild, where expo-constants embeds the config (B06 review R1-2)', () => {
    // EXConstants' script phase reads app.config.ts again during xcodebuild; without GIT_COMMIT there,
    // `commit()` falls back to `git rev-parse --short=7`, which can return more than the 7 characters
    // ios-sim-run.ts passes to the flow as COMMIT.
    const scripts = (workflow()?.scripts ?? []).map((script) => script.script);
    const build = scripts.find((script) => script.includes('-sdk iphonesimulator')) ?? '';
    expect(build).toMatch(/(?:^|\n)\s*GIT_COMMIT="\$CM_COMMIT" xcodebuild /);
  });

  it('keeps the videos, the screenshots, the summary, the JUnit reports and the .app', () => {
    expect(workflow()?.artifacts).toEqual([
      'out/ios/*.mp4',
      'out/ios/*.png',
      'out/ios/*.json',
      'out/junit-*.xml',
      'apps/mobile/ios/build/Build/Products/Release-iphonesimulator/*.app',
    ]);
  });

  it('leaves UIKit scene support off (ADR 0003)', () => {
    expect(repoFile('apps/mobile/app.config.ts')).not.toContain('enableSceneSupport');
  });
});
