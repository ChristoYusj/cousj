// The console shell in a real browser behind Caddy (design 06 §8.1, §7.2, §13.3; B18b): it starts only after
// get_public_config() answers, shows the shell, keeps nothing in browser storage, and every page passes axe
// with no CSP violation (the fixture). Sign-in arrives with B19 (auth.spec).
import { en, expect, expectAccessible, test } from './fixtures';

test('the shell starts after get_public_config() and is accessible', async ({ page }) => {
  const config = page.waitForResponse((response) =>
    response.url().includes('/rpc/get_public_config'),
  );
  await page.goto('/');
  expect((await config).status()).toBe(200);
  await expect(page.getByRole('banner')).toContainText(en('console.shell.productName'));
  await expect(page.getByRole('banner')).toContainText(en('console.shell.env.local'));
  await expect(page).toHaveTitle(en('console.shell.productName'));
  await expectAccessible(page);
});

test('a deep link is served by the single-page fallback and shows Page not found', async ({
  page,
}) => {
  await page.goto('/no/such/page');
  await expect(page.getByRole('heading', { name: en('console.notFound.title') })).toBeVisible();
  await expectAccessible(page);
});

test('under 1024 px the Menu button opens the sections; above it they show', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', {
    name: en('console.shell.navigation'),
    includeHidden: true,
  });
  const menu = page.getByRole('button', { name: en('console.shell.menu') });
  const width = page.viewportSize()?.width ?? 0;
  if (width >= 1024) {
    await expect(menu).toBeHidden();
    await expect(nav).toHaveCSS('display', 'block');
    return;
  }
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await expect(nav).toHaveCSS('display', 'none');
  await menu.click();
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  // The sections arrive with their pages (B19 and later), so the open nav is still empty: shown, zero height.
  await expect(nav).toHaveCSS('display', 'block');
  await expectAccessible(page);
});

test('with the service down the console says so and offers Retry (06 §7.2)', async ({ page }) => {
  await page.route('**/rest/v1/rpc/get_public_config', (route) => route.abort('connectionrefused'));
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: en('console.boot.unavailable.title') }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: en('console.boot.retry') })).toBeVisible();
  await expectAccessible(page);
  // The service is back: Retry starts the console without a reload.
  await page.unroute('**/rest/v1/rpc/get_public_config');
  await page.getByRole('button', { name: en('console.boot.retry') }).click();
  await expect(page.getByRole('banner')).toContainText(en('console.shell.productName'));
});

test('nothing is kept in browser storage and no cookie is set (06 R-5, §2)', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await expect(page.getByRole('banner')).toBeVisible();
  // Playwright's own view of the origin: its cookies and its localStorage.
  const state = await context.storageState();
  expect(state.cookies).toEqual([]);
  expect(state.origins.flatMap((origin) => origin.localStorage)).toEqual([]);
  // sessionStorage is not in it, so the spec reads the keys itself, only to prove there are none.
  const session = await page.evaluate(() => Object.keys(window.sessionStorage));
  expect(session).toEqual([]);
});
