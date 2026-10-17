// Throwaway proof for B02a (#6), design index S0-150: this test fails on purpose, so the `unit` job turns
// red while the other jobs pass, and `ci-ok` must turn red. The branch is closed and deleted afterwards.
import { expect, it } from 'vitest';

it('fails on purpose to prove that ci-ok turns red', () => {
  expect(1 + 1).toBe(3);
});
