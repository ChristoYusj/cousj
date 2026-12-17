// UI-6's Lucide half (design 07 §4), carried from B05b to B18: every Lucide name of the semantic icon map
// exists in the lucide-react the console installs, so no icon of the console draws a blank. The MDI half is
// apps/mobile/src/ui/icons.test.ts.
import * as tokens from '@cousj/design-tokens/icons';
import { icons } from '@cousj/design-tokens/icons';
import dynamicIconImports from 'lucide-react/dynamicIconImports';
import { describe, expect, it } from 'vitest';

/** The names of `specs` that lucide-react does not draw: the aliases are part of its map. */
function unknownLucideNames(
  specs: Record<string, { readonly lucide: string | null }>,
  known: Record<string, unknown>,
): string[] {
  return Object.values(specs)
    .flatMap((spec) => (spec.lucide === null ? [] : [spec.lucide]))
    .filter((name) => !(name in known));
}

describe('the semantic icon map in the console (07 §4, UI-6)', () => {
  it('names only Lucide glyphs that lucide-react draws', () => {
    expect(Object.values(icons).filter((spec) => spec.lucide !== null).length).toBeGreaterThan(60);
    expect(unknownLucideNames(icons, dynamicIconImports)).toEqual([]);
  });

  it('turns red for a planted name that lucide-react does not draw', () => {
    expect(
      unknownLucideNames(
        { ok: { lucide: 'send-horizontal' }, bad: { lucide: 'no-such-glyph' } },
        dynamicIconImports,
      ),
    ).toEqual(['no-such-glyph']);
  });

  it('has checked the six names 07 §4 marked [U], so none is listed as unchecked any more', () => {
    expect('LUCIDE_UNCHECKED' in tokens).toBe(false);
    expect(icons.send.lucide).toBe('send-horizontal');
    expect(icons.pickup.lucide).toBe('map-pin');
    expect(icons.usjAccount.lucide).toBe('id-card');
    expect(icons['status.expired'].lucide).toBe('timer-off');
    expect(icons.signIn.lucide).toBe('log-in');
    expect(icons.overflow.lucide).toBe('ellipsis-vertical');
    for (const name of [
      'send',
      'pickup',
      'usjAccount',
      'status.expired',
      'signIn',
      'overflow',
    ] as const) {
      expect(icons[name].lucide).toSatisfy(
        (glyph: string | null) => glyph !== null && glyph in dynamicIconImports,
      );
    }
  });
});
