// B12: the Realtime tenant settings (design 01 §12). infra/realtime/tenant.json holds them per environment;
// node tools/realtime/tenant.ts applies the local ones to the CLI's tenant, and deploy.sh applies staging's
// (B16). The file must match 01 §12's table, and every environment runs private channels only.
import { describe, expect, it } from 'vitest';
import { read } from '../checks/lib/repo.ts';
import {
  LOCAL_TENANT,
  TENANT_PATH,
  loadTenantSettings,
  parseDesignLimits,
  readQuery,
  tenantReport,
  tenantStatement,
  upToDate,
  type TenantLimits,
} from './tenant.ts';

const settings = loadTenantSettings();
const limits: TenantLimits = {
  private_only: true,
  max_concurrent_users: 500,
  max_events_per_second: 200,
  max_joins_per_second: 100,
  max_bytes_per_second: 200000,
  max_channels_per_client: 100,
};

describe('infra/realtime/tenant.json', () => {
  it('is the file the design names for staging and local', () => {
    expect(TENANT_PATH).toBe('infra/realtime/tenant.json');
    expect(Object.keys(settings.environments)).toEqual([
      'local',
      'staging',
      'production-pilot',
      'production-campus-wide',
    ]);
  });

  it('runs private channels only in every environment (01 §12, 08 §6.8)', () => {
    for (const [name, env] of Object.entries(settings.environments)) {
      expect(env.tenant.private_only, name).toBe(true);
    }
  });

  it("has 01 §12's limits, exactly, for staging and both production columns", () => {
    const design = parseDesignLimits(read('docs/design/01-architecture.md'));
    for (const name of ['staging', 'production-pilot', 'production-campus-wide'] as const) {
      const env = settings.environments[name];
      const column = design[name];
      expect(column, name).toBeDefined();
      expect(
        {
          max_concurrent_users: env.tenant.max_concurrent_users,
          max_events_per_second: env.tenant.max_events_per_second,
          max_joins_per_second: env.tenant.max_joins_per_second,
          max_bytes_per_second: env.tenant.max_bytes_per_second,
          listener_max_connections: env.listener_max_connections,
        },
        name,
      ).toEqual(column);
    }
  });

  it("gives the local tenant staging's tenant limits, and leaves the CLI's listener alone", () => {
    expect(settings.environments.local.tenant).toEqual(settings.environments.staging.tenant);
    expect(settings.environments.local.listener_max_connections).toBeNull();
    // Upstream's default, which 01 §12 keeps (no row in the table).
    expect(settings.environments.staging.tenant.max_channels_per_client).toBe(100);
  });
});

describe('parseDesignLimits', () => {
  it('reads the four limit rows of the table under "## 12. Realtime configuration"', () => {
    const text = [
      '## 12. Realtime configuration',
      '| Setting | staging | production pilot | production campus-wide |',
      '|---|---|---|---|',
      '| `max_concurrent_users` | 500 | 2,000 | 5,000 |',
      '| `max_events_per_second` | 200 | 500 | 1,000 |',
      '| `max_joins_per_second` | 100 | 200 | 500 |',
      '| `max_bytes_per_second` | 200,000 | 500,000 | 1,000,000 |',
      '| Listener `MAX_CONNECTIONS` | 1,000 | 5,000 | 10,000 |',
      '## 13. Backups',
      '| `max_concurrent_users` | 1 | 1 | 1 |',
    ].join('\n');
    expect(parseDesignLimits(text)['production-pilot']).toEqual({
      max_concurrent_users: 2000,
      max_events_per_second: 500,
      max_joins_per_second: 200,
      max_bytes_per_second: 500000,
      listener_max_connections: 5000,
    });
  });

  it('throws when the section or a row is missing', () => {
    expect(() => parseDesignLimits('## 11. Other\n')).toThrow(/§12/);
    expect(() =>
      parseDesignLimits('## 12. Realtime configuration\n| `max_concurrent_users` | 1 | 2 | 3 |\n'),
    ).toThrow(/max_events_per_second/);
  });
});

describe('tenantStatement', () => {
  it("updates the CLI's tenant by its external id, with every value checked first", () => {
    expect(LOCAL_TENANT).toBe('realtime-dev');
    expect(tenantStatement(limits)).toBe(
      "update _realtime.tenants set private_only = true, max_concurrent_users = 500, max_events_per_second = 200, max_joins_per_second = 100, max_bytes_per_second = 200000, max_channels_per_client = 100 where external_id = 'realtime-dev';",
    );
  });

  it('refuses a value that is not a positive whole number, or a private_only that is not true', () => {
    expect(() => tenantStatement({ ...limits, max_events_per_second: 1.5 })).toThrow(
      /max_events_per_second/,
    );
    expect(() => tenantStatement({ ...limits, max_joins_per_second: 0 })).toThrow(
      /max_joins_per_second/,
    );
    expect(() => tenantStatement({ ...limits, private_only: false })).toThrow(/private_only/);
  });

  it('reads the current values back in the same order, and compares them', () => {
    expect(readQuery()).toBe(
      "select concat_ws('|', private_only, max_concurrent_users, max_events_per_second, max_joins_per_second, max_bytes_per_second, max_channels_per_client) from _realtime.tenants where external_id = 'realtime-dev';",
    );
    expect(upToDate(limits, 't|500|200|100|200000|100\n')).toBe(true);
    expect(upToDate(limits, 'f|500|200|100|200000|100')).toBe(false);
    expect(upToDate(limits, '')).toBe(false);
  });
});

// Issue #100: whether the first public probe was accepted told the CI runs apart. An accepted probe starts
// Realtime's database connection for the tenant; a refused one starts nothing (round 1 of the review: that alone
// does not make the tenant cold, since the connection can be up from an earlier run, so the line says only what
// the probe did). The line says how many probes it took and how the first ended.
describe('tenantReport', () => {
  it('names the probe that was refused and how the first probe ended', () => {
    expect(tenantReport(true, ['refused'])).toBe(
      'realtime-tenant: set private channels only and the limits of infra/realtime/tenant.json; a public join refused at probe 1 of 1, the first probe refused (it started nothing)',
    );
    expect(tenantReport(false, ['accepted', 'accepted', 'refused'])).toBe(
      "realtime-tenant: the local tenant is set; a public join refused at probe 3 of 3, the first probe accepted (it started the tenant's database connection)",
    );
    expect(tenantReport(false, ['failed', 'refused'])).toBe(
      'realtime-tenant: the local tenant is set; a public join refused at probe 2 of 2, the first probe failed with another error',
    );
  });

  it('says so when no probe was refused', () => {
    expect(tenantReport(false, ['accepted', 'failed'])).toBe(
      "realtime-tenant: the local tenant is set; no public join refused in 2 probes, the first probe accepted (it started the tenant's database connection)",
    );
  });
});
