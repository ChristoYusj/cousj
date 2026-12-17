// console-e2e (design 06 §7.3, §13.3; 09 §5.2; B18b): Playwright against the built console behind Caddy
// (infra/caddy/console-local.Caddyfile, :8088) and the local Supabase stack. Started by `pnpm e2e:console`
// (tools/e2e-console.ts), which builds, serves and stops everything. Chromium, Firefox and WebKit at
// 1280×800 and 768×1024; CONSOLE_E2E_BROWSERS picks the browsers (pull requests run Chromium, the nightly all
// three; 09 §5.2).
import { defineConfig, devices } from '@playwright/test';

const BROWSERS = {
  chromium: devices['Desktop Chrome'],
  firefox: devices['Desktop Firefox'],
  webkit: devices['Desktop Safari'],
} as const;
const VIEWPORTS = {
  desktop: { width: 1280, height: 800 },
  tablet: { width: 768, height: 1024 },
} as const;

type Browser = keyof typeof BROWSERS;
const wanted = (process.env['CONSOLE_E2E_BROWSERS'] ?? 'chromium')
  .split(',')
  .map((name) => name.trim())
  .filter((name): name is Browser => name in BROWSERS);
if (wanted.length === 0) throw new Error('CONSOLE_E2E_BROWSERS names no known browser');

export default defineConfig({
  testDir: './e2e',
  forbidOnly: true,
  retries: 0,
  workers: process.env['CI'] === undefined ? undefined : 2,
  reporter:
    process.env['CI'] === undefined
      ? 'list'
      : [['list'], ['junit', { outputFile: '../../junit/console-e2e.xml' }]],
  use: {
    baseURL: process.env['CONSOLE_E2E_URL'] ?? 'http://localhost:8088',
    trace: 'off',
  },
  projects: wanted.flatMap((browser) =>
    Object.entries(VIEWPORTS).map(([size, viewport]) => ({
      name: `${browser}-${size}`,
      use: { ...BROWSERS[browser], viewport },
    })),
  ),
});
