// The console's routes (design 06 §1.3): a page joins the table once its step has merged, as a lazy chunk.
import { describe, expect, it } from 'vitest';
import { createRoutes } from './router';

describe('createRoutes', () => {
  it('has the contests queue under the shell, loaded lazily', () => {
    const shell = createRoutes('local')[0];
    const contests = shell?.children?.find((route) => route.path === 'contests');
    expect(contests?.lazy).toBeTypeOf('function');
  });
});
