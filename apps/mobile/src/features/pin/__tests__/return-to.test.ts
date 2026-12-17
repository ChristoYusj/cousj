// M17's `returnTo` (05 M17 Route): only the app's own paths are followed after Confirm.
import { safeReturnTo } from '../return-to';

describe('safeReturnTo', () => {
  it.each([
    '/publish',
    '/(app)/publish',
    '/find?campus=abc',
    '/trip/0b5a3c1e-7d2f-4e8a-9c6b-1f2e3d4c5b6a',
  ])('keeps the app path %s', (path) => {
    expect(safeReturnTo(path)).toBe(path);
  });

  it.each([
    undefined,
    '',
    'https://evil.test/x',
    'http://evil.test',
    '//evil.test/x',
    '/\\evil.test',
    'javascript:alert(1)',
    'cousj://publish',
    'publish',
    '/a b',
    '/x/../y',
    '/pin',
    '/pin?purpose=departure',
    '/%2e/pin',
    '/x/%2e%2e/pin',
    '/x/.%2E/pin',
    '/publish?next=%2e',
    '/(app)/pin',
    '/(app)/pin?x=1',
    '/./pin',
    '/(app)/(x)/pin/extra',
    `/${'a'.repeat(300)}`,
  ])('refuses %j and falls back to going back', (value) => {
    expect(safeReturnTo(value)).toBeNull();
  });
});
