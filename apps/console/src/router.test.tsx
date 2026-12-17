// The console's routes (design 06 §1.3): a page joins the table once its step has merged, as a lazy chunk.
import { describe, expect, it } from 'vitest';
import { ContestsPage } from './pages/contests/ContestsPage';
import { createRoutes } from './router';

describe('createRoutes', () => {
  it('has the contests queue under the shell, loaded lazily', async () => {
    const shell = createRoutes('local')[0];
    const contests = shell?.children?.find((route) => route.path === 'contests');
    const lazy = contests?.lazy;
    if (typeof lazy !== 'function') throw new Error('the contests route is not lazy');
    const loaded = await lazy();
    expect(loaded.Component).toBe(ContestsPage);
  });
});
