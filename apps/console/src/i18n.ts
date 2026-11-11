// The console's i18n (design 06 R-12): English only, the console.* keys of @cousj/i18n's catalogue, flat
// keys (keySeparator false), as the app sets it up (apps/mobile/src/lib/i18n.ts). React escapes text itself.
import en from '@cousj/i18n/en.json';
import i18next, { type i18n as I18n } from 'i18next';
import { initReactI18next } from 'react-i18next';

/** The console's instance, ready on import (the resources are bundled). */
export const consoleI18n: I18n = i18next.createInstance().use(initReactI18next);
void consoleI18n.init({
  lng: 'en',
  fallbackLng: 'en',
  supportedLngs: ['en'],
  resources: { en: { translation: en } },
  keySeparator: false,
  nsSeparator: false,
  interpolation: { escapeValue: false },
  initAsync: false,
});
