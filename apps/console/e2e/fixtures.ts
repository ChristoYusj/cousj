// Shared console-e2e fixtures (design 06 §13.3): every page listens for `securitypolicyviolation` and the test
// fails on any event; `expectAccessible` runs axe and allows no serious or critical violation. Copy comes from
// the English i18n file, so the specs query by role and name as the app's tests do.
import AxeBuilder from '@axe-core/playwright';
import { expect, test as base, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const EN = JSON.parse(
  readFileSync(new URL('../../../packages/i18n/en.json', import.meta.url), 'utf8'),
) as Record<string, string>;

/** The English string of an i18n key; an unknown key fails the spec. */
export function en(key: string): string {
  const value = EN[key];
  if (value === undefined) throw new Error(`no English string for ${key}`);
  return value;
}

export interface Violation {
  directive: string;
  blockedURI: string;
  sample: string;
  /** Where it happened, to find the cause. */
  source: string;
}

export const test = base.extend<{ cspViolations: Violation[] }>({
  cspViolations: [
    async ({ page }, use) => {
      const violations: Violation[] = [];
      await page.exposeFunction('__cousjCspViolation', (violation: Violation) => {
        violations.push(violation);
      });
      // Runs before the page's own scripts, in every frame (Playwright injects it outside the page's CSP).
      await page.addInitScript(() => {
        document.addEventListener('securitypolicyviolation', (event) => {
          const report = (window as unknown as Record<string, (value: unknown) => void>)[
            '__cousjCspViolation'
          ];
          report?.({
            directive: event.effectiveDirective,
            blockedURI: event.blockedURI,
            sample: event.sample,
            source: `${event.sourceFile}:${String(event.lineNumber)}:${String(event.columnNumber)}`,
          });
        });
      });
      await use(violations);
      expect(violations, 'CSP violations (06 §13.3)').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** axe on the current page: no serious or critical violation (06 §13.3, 07). */
export async function expectAccessible(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const blocking = violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map(
      (violation) => `${violation.id}: ${violation.help} (${String(violation.nodes.length)} nodes)`,
    );
  expect(blocking, 'axe serious or critical violations').toEqual([]);
}
