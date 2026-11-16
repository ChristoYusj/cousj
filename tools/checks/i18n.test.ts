import { describe, expect, it } from 'vitest';
import {
  type KeyUses,
  checkCatalogue,
  checkRepo,
  compareKeys,
  findKeyUses,
  isSourceFile,
  loadBannedWords,
  mergeUses,
} from './i18n.ts';
import { read } from './lib/repo.ts';

const banned = loadBannedWords(read('packages/i18n/banned-words.json'));

function uses(keys: string[], prefixes: string[] = []): KeyUses {
  return {
    keys: new Map(keys.map((key) => [key, 'apps/mobile/src/app/index.tsx:1'])),
    prefixes: new Map(prefixes.map((prefix) => [prefix, 'apps/mobile/src/app/index.tsx:1'])),
    problems: [],
  };
}

describe('findKeyUses: the keys a source file asks for (05 §13.2)', () => {
  it('reads t(), i18n.t(), tk() and i18nKey when the key is a literal', () => {
    const found = findKeyUses(
      'apps/mobile/src/app/index.tsx',
      [
        "const label = tk('home.tabs.trips');",
        "t('home.offerRide');",
        'i18n.t("home.whereTo.title");',
        't(`trip.seatsLeft`, { count });',
        'const a = <Trans i18nKey="person.signedInWithUsj" />;',
        "const b = <Trans i18nKey={'common.verified'} />;",
      ].join('\n'),
    );
    expect([...found.keys.keys()].sort()).toEqual([
      'common.verified',
      'home.offerRide',
      'home.tabs.trips',
      'home.whereTo.title',
      'person.signedInWithUsj',
      'trip.seatsLeft',
    ]);
    expect(found.keys.get('home.offerRide')).toBe('apps/mobile/src/app/index.tsx:2');
    expect(found.problems).toEqual([]);
  });

  it('takes the fixed start of a template key as a prefix (errors.<code>)', () => {
    const found = findKeyUses('apps/mobile/src/lib/errors.ts', 't(`errors.${code}`);');
    expect([...found.prefixes.keys()]).toEqual(['errors.']);
    expect(found.keys.size).toBe(0);
    expect(found.problems).toEqual([]);
  });

  it('leaves a key held in a variable to the tk() that marked it', () => {
    const found = findKeyUses('apps/mobile/src/app/index.tsx', 't(tab.label); t(`${x}.title`);');
    expect(found.keys.size).toBe(0);
    expect(found.prefixes.size).toBe(0);
    expect(found.problems).toEqual([]);
  });

  it('refuses tk() without a literal key, t() with no key and an i18nKey that is not a literal', () => {
    const found = findKeyUses(
      'apps/mobile/src/app/index.tsx',
      ['tk(name);', 't();', 'const c = <Trans i18nKey={name} />;'].join('\n'),
    );
    expect(found.problems).toEqual([
      'apps/mobile/src/app/index.tsx:1: tk() needs a literal key',
      'apps/mobile/src/app/index.tsx:2: t() has no key',
      'apps/mobile/src/app/index.tsx:3: i18nKey needs a literal key',
    ]);
  });

  it('ignores other functions and methods', () => {
    const found = findKeyUses('apps/mobile/src/app/index.tsx', "translate('a.b'); x.tt('c.d');");
    expect(found.keys.size).toBe(0);
  });
});

describe('mergeUses: one view of every source file', () => {
  it('keeps the first place each key and prefix is used, and every problem', () => {
    const merged = mergeUses([
      findKeyUses('apps/mobile/src/a.ts', "t('home.offerRide'); tk(x);"),
      findKeyUses('apps/mobile/src/b.ts', "t('home.offerRide'); t(`errors.${c}`);"),
    ]);
    expect(merged.keys.get('home.offerRide')).toBe('apps/mobile/src/a.ts:1');
    expect(merged.prefixes.get('errors.')).toBe('apps/mobile/src/b.ts:1');
    expect(merged.problems).toEqual(['apps/mobile/src/a.ts:1: tk() needs a literal key']);
  });
});

describe('checkCatalogue: en.json itself (07 §8.3, §8.5)', () => {
  it('accepts a flat catalogue of non-empty strings with well-formed keys', () => {
    expect(
      checkCatalogue(
        {
          'home.offerRide': 'Offer a ride',
          'trip.pickupRange': '{{from}} – {{to}} pickup',
          'trip.pickupRange.a11y': 'Pickup between {{from}} and {{to}}',
          'trip.seatsLeft_one': '{{count}} seat left',
          'trip.seatsLeft_other': '{{count}} seats left',
          'errors.seat_unavailable': 'That seat was just taken.',
        },
        banned,
      ),
    ).toEqual([]);
  });

  it('refuses a catalogue that is not a flat object of strings', () => {
    expect(checkCatalogue([], banned)).toEqual([
      'packages/i18n/en.json: must be a flat JSON object of key → English string',
    ]);
    expect(checkCatalogue({ 'home.title': { nested: 'x' }, 'home.empty': '  ' }, banned)).toEqual([
      'packages/i18n/en.json: "home.title" must be a string',
      'packages/i18n/en.json: "home.empty" is empty',
    ]);
  });

  it.each(['home', 'Home.offerRide', 'home..offerRide', 'home.offer-ride', 'home.offerRide.'])(
    'refuses the key name %s (05 §13.2: feature.screen.element, lowerCamel segments)',
    (key) => {
      expect(checkCatalogue({ [key]: 'Offer a ride' }, banned)).toEqual([
        `packages/i18n/en.json: "${key}" is not a key name of 05 §13.2 (lowerCamel segments joined by dots)`,
      ]);
    },
  );

  it.each([
    ['Your fare is ready', 'fare'],
    ['Tariffs apply', 'Tariffs'],
    ['The price is set', 'price'],
    ['You earned it', 'earned'],
    ['No profit', 'profit'],
    ['Extra income', 'income'],
    ['Leave a tip', 'tip'],
    ['Not a taxi', 'taxi'],
    ['Press SOS', 'SOS'],
    ['For students only', 'students'],
    ['A usj verified member', 'usj verified'],
    ['Fares-free week', 'Fares'],
    ['Fuel price and the price', 'price'],
  ])('refuses the value "%s" (banned word "%s")', (value, word) => {
    expect(checkCatalogue({ 'home.note': value }, banned)).toEqual([
      `packages/i18n/en.json: "home.note" uses the banned word "${word}" (07 §8.3)`,
    ]);
  });

  it.each(['Fuel price per litre', 'Electricity Price today', 'Learn more', 'Your stipend'])(
    'accepts "%s": whole words only, and the listed exceptions',
    (value) => {
      expect(checkCatalogue({ 'home.note': value }, banned)).toEqual([]);
    },
  );
});

describe('loadBannedWords: packages/i18n/banned-words.json', () => {
  it('holds exactly the patterns of 07 §8.3', () => {
    expect(banned.map((word) => word.pattern.source)).toEqual([
      '\\bfares?\\b',
      '\\btariffs?\\b',
      '\\bprices?\\b',
      '\\bearn(s|ings|ed)?\\b',
      '\\bprofit\\b',
      '\\bincome\\b',
      '\\btips?\\b',
      '\\btaxi\\b',
      '\\bSOS\\b',
      '\\bstudents?\\b',
      '\\bUSJ verified\\b',
    ]);
    expect(banned.find((word) => word.pattern.source === '\\bprices?\\b')?.except).toEqual([
      'fuel price',
      'electricity price',
    ]);
  });

  it('refuses a list that is malformed or holds a pattern that does not compile', () => {
    expect(() => loadBannedWords('{"patterns": "x"}')).toThrow(/patterns/);
    expect(() => loadBannedWords('{"patterns": [{"pattern": "(", "source": "07"}]}')).toThrow(
      /does not compile/,
    );
    expect(() => loadBannedWords('{"patterns": [{"pattern": "\\\\bx\\\\b"}]}')).toThrow(/source/);
  });
});

describe('compareKeys: the catalogue and the keys the apps use (05 §13.2)', () => {
  const catalogue = {
    'home.offerRide': 'Offer a ride',
    'trip.seatsLeft_one': '{{count}} seat left',
    'trip.seatsLeft_other': '{{count}} seats left',
    'errors.seat_unavailable': 'That seat was just taken.',
  };

  it('passes when every key is used and every used key exists, plurals and prefixes included', () => {
    expect(compareKeys(catalogue, uses(['home.offerRide', 'trip.seatsLeft'], ['errors.']))).toEqual(
      [],
    );
  });

  it('fails on a key the apps use that the catalogue lacks', () => {
    expect(
      compareKeys(
        catalogue,
        uses(['home.offerRide', 'trip.seatsLeft', 'home.missing'], ['errors.']),
      ),
    ).toEqual([
      'apps/mobile/src/app/index.tsx:1: the key "home.missing" is not in packages/i18n/en.json',
    ]);
  });

  it('fails on a catalogue key no app uses', () => {
    expect(compareKeys(catalogue, uses(['home.offerRide'], ['errors.']))).toEqual([
      'packages/i18n/en.json: "trip.seatsLeft_one" is not used by any app (05 §13.2: unused keys fail)',
      'packages/i18n/en.json: "trip.seatsLeft_other" is not used by any app (05 §13.2: unused keys fail)',
    ]);
  });

  it('fails on a prefix that matches no key', () => {
    expect(compareKeys({}, uses([], ['errors.']))).toEqual([
      'apps/mobile/src/app/index.tsx:1: no key in packages/i18n/en.json starts with "errors."',
    ]);
  });
});

describe('checkRepo: the repository as it stands', () => {
  // B01b (#100): this test's job is to run the whole check on the real repository, which parses every app
  // and Edge Function source file with the TypeScript compiler (60 files today, more with each step). Under
  // coverage that takes up to two seconds alone, and up to 10 s on the Windows PC under load, over the 5 s
  // default; so the test has its own limit. The check and its assertion are unchanged.
  it('is clean', () => {
    expect(checkRepo()).toEqual([]);
  }, 60_000);
});

describe('review round 1 (Codex)', () => {
  it('reads a literal key through parentheses and type assertions (finding 3)', () => {
    const found = findKeyUses(
      'apps/mobile/src/app/index.tsx',
      [
        "t(('home.a'));",
        "t('home.b' as const);",
        "tk('home.c' satisfies string);",
        "const d = <Trans i18nKey={'home.d' as const} />;",
      ].join('\n'),
    );
    expect([...found.keys.keys()].sort()).toEqual(['home.a', 'home.b', 'home.c', 'home.d']);
    expect(found.problems).toEqual([]);
  });

  it('refuses a plural family without both English forms (finding 4)', () => {
    expect(checkCatalogue({ 'trip.seatsLeft_one': '{{count}} seat left' }, banned)).toEqual([
      'packages/i18n/en.json: "trip.seatsLeft" has plural forms but no "trip.seatsLeft_other" (English needs _one and _other)',
    ]);
  });

  it('counts a key nested with $t() as used, and refuses one that does not exist (finding 6)', () => {
    expect(
      compareKeys(
        { 'home.title': '$t(common.label)', 'common.label': 'Continue' },
        uses(['home.title']),
      ),
    ).toEqual([]);
    expect(compareKeys({ 'home.title': 'Go $t(common.missing)' }, uses(['home.title']))).toEqual([
      'packages/i18n/en.json: "home.title" nests "common.missing", which is not in the catalogue',
    ]);
  });

  it('removes an exception only as whole words (finding 7)', () => {
    expect(checkCatalogue({ 'home.note': 'The nonfuel price is fixed' }, banned)).toEqual([
      'packages/i18n/en.json: "home.note" uses the banned word "price" (07 §8.3)',
    ]);
  });

  it.each([
    ['apps/mobile/src/app/index.tsx', true],
    ['apps/mobile/src/lib/errors.ts', true],
    ['apps/mobile/src/card.test.tsx', false],
    ['apps/mobile/src/card.spec.tsx', false],
    ['apps/mobile/src/__tests__/card.tsx', false],
    ['apps/mobile/app.config.ts', false],
  ])('reads %s as app source: %s (finding 11)', (path, expected) => {
    expect(isSourceFile(path)).toBe(expected);
  });
});

describe('review round 2 (Codex)', () => {
  it('resolves a nested plural base like an app key (finding 2)', () => {
    expect(
      compareKeys(
        {
          'home.title': '$t(trip.seatsLeft, {"count": 2})',
          'trip.seatsLeft_one': 'One seat left',
          'trip.seatsLeft_other': 'Several seats left',
        },
        uses(['home.title']),
      ),
    ).toEqual([]);
  });

  it('counts a nested key as used only when an app reaches it (finding 5)', () => {
    expect(
      compareKeys({ 'home.title': 'Continue', 'home.old': '$t(home.old)' }, uses(['home.title'])),
    ).toEqual([
      'packages/i18n/en.json: "home.old" is not used by any app (05 §13.2: unused keys fail)',
    ]);
  });
});

describe('B04b: the route files in src/app (09 §1; 05 §2 amended)', () => {
  it.each([
    ['apps/mobile/src/app/_layout.tsx', true],
    ['apps/mobile/src/app/(app)/settings/about.tsx', true],
    ['apps/mobile/src/__tests__/router.test.tsx', false],
  ])('reads %s as app source: %s', (path, expected) => {
    expect(isSourceFile(path)).toBe(expected);
  });
});

describe('B13b: the Edge Functions render the lock-screen texts push.* (03 §3.20)', () => {
  it.each([
    ['supabase/functions/_shared/push-text.ts', true],
    ['supabase/functions/notify-dispatch/dispatch.ts', true],
    ['supabase/functions/notify-dispatch/dispatch.test.ts', false],
    ['supabase/functions/deno.json', false],
    ['supabase/migrations/20261113120000_b13a_push_outbox.sql', false],
  ])('reads %s as source: %s', (path, expected) => {
    expect(isSourceFile(path)).toBe(expected);
  });

  it('counts the push.* keys the functions mark with tk() as used', () => {
    const uses = findKeyUses(
      'supabase/functions/_shared/push-text.ts',
      "import { tk } from '../../../packages/i18n/index.ts';\nexport const KEYS = [tk('push.request')];",
    );
    expect([...uses.keys.keys()]).toEqual(['push.request']);
  });
});
