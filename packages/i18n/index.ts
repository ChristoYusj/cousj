// @cousj/i18n (design 05 §13, 07 §8.5): the helpers around the English catalogue. The catalogue itself is
// `@cousj/i18n/en.json`: flat keys (`trip.pickupRange` and `trip.pickupRange.a11y` both exist, 05 §13.3),
// so i18next runs with `keySeparator: false`. tools/checks/i18n.ts keeps it and the apps' keys in step.

/** A catalogue: key → English string. */
export type Catalogue = Record<string, string>;

/**
 * Marks a string as an i18n key where it is stored before `t()` reads it (a tab's label, a map of
 * error codes), so the key check counts it as used. It returns the key unchanged.
 */
export function tk<const K extends string>(key: K): K {
  return key;
}

// Each accented letter is one code point, so Array.from pairs them with a–z and A–Z one to one.
const ACCENTS = Array.from('áƀçðéƒĝĥíĵķĺɱñóþǫŕšţúṽŵẋýžÁƁÇÐÉƑĜĤÍĴĶĹṀÑÓÞǪŔŠŢÚṼŴẊÝŽ');
const ACCENTED = new Map(
  Array.from('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ', (letter, index) => [
    letter,
    ACCENTS[index] ?? letter,
  ]),
);

// Interpolation placeholders and nested keys pass through unchanged.
const KEPT = /(\{\{[^}]*\}\}|\$t\([^)]*\))/;

/**
 * The pseudo-locale (05 §13.2, `en-XA` style): every letter accented, the text in brackets and at least
 * 30 % longer, so hard-coded text and truncation show on screen.
 */
export function pseudoLocalize(value: string): string {
  if (value === '') return '';
  const body = value
    .split(KEPT)
    .map((part, index) =>
      index % 2 === 1
        ? part
        : part.replace(/[A-Za-z]/g, (letter) => ACCENTED.get(letter) ?? letter),
    )
    .join('');
  return `[${body}${'~'.repeat(Math.ceil(value.length * 0.3))}]`;
}

/** The pseudo-locale of a whole catalogue: the same keys, every value pseudo-localised. */
export function pseudoCatalogue(catalogue: Catalogue): Catalogue {
  return Object.fromEntries(
    Object.entries(catalogue).map(([key, value]) => [key, pseudoLocalize(value)]),
  );
}
