// The osrm-data workflow as wired (B15; design 01 §9.1): monthly, on a dispatch and on a pull request that
// changes the build; read-only permissions, no secret, actions pinned by commit; build, golden check, artefact.
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { read } from '../checks/lib/repo.ts';

interface Step {
  uses?: string;
  run?: string;
  with?: Record<string, unknown>;
  env?: Record<string, string>;
  id?: string;
}
const workflowText = read('.github/workflows/osrm-data.yml');
const workflow = parse(workflowText) as {
  on: Record<string, unknown>;
  permissions: unknown;
  jobs: Record<string, { permissions?: unknown; 'timeout-minutes'?: number; steps: Step[] }>;
};

describe('the osrm-data workflow (01 §9.1)', () => {
  const jobs = Object.values(workflow.jobs);
  const steps = jobs.flatMap((job) => job.steps);

  it('runs monthly, on a dispatch, and on a pull request that changes the build', () => {
    expect(workflow.on['schedule']).toEqual([{ cron: '0 1 1 * *' }]);
    expect(workflow.on).toHaveProperty('workflow_dispatch');
    expect(workflow.on['pull_request']).toEqual({
      paths: ['tools/osrm/**', '.github/workflows/osrm-data.yml'],
    });
    expect(Object.keys(workflow.on).sort()).toEqual([
      'pull_request',
      'schedule',
      'workflow_dispatch',
    ]);
  });

  it('reads the repository only, holds no secret and keeps no credential', () => {
    expect(workflow.permissions).toEqual({ contents: 'read' });
    for (const job of jobs) expect(job.permissions).toBeUndefined();
    expect(workflowText).not.toMatch(/secrets\./);
    const checkout = steps.find((step) => step.uses?.startsWith('actions/checkout@'));
    expect(checkout?.with?.['persist-credentials']).toBe(false);
  });

  it('pins every action by commit', () => {
    for (const step of steps.filter((s) => s.uses !== undefined)) {
      expect(step.uses).toMatch(/^[\w-]+\/[\w-]+@[0-9a-f]{40}$/);
      expect(workflowText).toContain(`uses: ${String(step.uses)} # v`);
    }
  });

  it('builds, checks the golden routes, then keeps the graph as an artefact', () => {
    const runs = steps.map((step) => step.run?.trim() ?? step.uses?.split('@')[0]);
    expect(runs).toEqual([
      'actions/checkout',
      'actions/setup-node',
      'node tools/osrm/build.ts --out "$RUNNER_TEMP/osrm"',
      'node tools/osrm/build.ts --check-latest "$RUNNER_TEMP/osrm"',
      'actions/upload-artifact',
    ]);
    const upload = steps.at(-1);
    expect(upload?.with?.['path']).toBe('${{ steps.build.outputs.dir }}');
    expect(upload?.with?.['if-no-files-found']).toBe('error');
    expect(upload?.with?.['retention-days']).toBe(
      "${{ github.ref == 'refs/heads/main' && 35 || 3 }}",
    );
    for (const job of jobs) expect(job['timeout-minutes']).toBeLessThanOrEqual(60);
  });
});
