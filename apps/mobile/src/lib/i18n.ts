// The i18n set-up of design 05 §13.1 on @cousj/i18n's catalogue (S0-156): English only, flat keys
// (keySeparator false), no escaping (React Native's Text renders no markup).
import { type Catalogue, pseudoCatalogue } from '@cousj/i18n';
import en from '@cousj/i18n/en.json';
import i18next, { type i18n as I18n, type InitOptions } from 'i18next';
import { initReactI18next } from 'react-i18next';

export function i18nOptions(catalogue: Catalogue, pseudo = false): InitOptions {
  return {
    lng: 'en',
    fallbackLng: 'en',
    supportedLngs: ['en'],
    resources: { en: { translation: pseudo ? pseudoCatalogue(catalogue) : catalogue } },
    keySeparator: false,
    nsSeparator: false,
    interpolation: { escapeValue: false },
    // The resources are bundled, so initialisation finishes before init() returns.
    initAsync: false,
  };
}

/** A new instance on a catalogue (tests; the pseudo-locale of 05 §13.2). */
export async function createI18n(
  catalogue: Catalogue,
  options: { pseudo?: boolean } = {},
): Promise<I18n> {
  const instance = i18next.createInstance().use(initReactI18next);
  await instance.init(i18nOptions(catalogue, options.pseudo));
  return instance;
}

/** The app's instance, ready on import. */
export const appI18n: I18n = i18next.createInstance().use(initReactI18next);
void appI18n.init(i18nOptions(en));
