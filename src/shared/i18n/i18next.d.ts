/**
 * Típusbiztos fordítási kulcsok.
 *
 * Megmondjuk az i18nextnek, hogy a szövegek „alakja” a magyar fordításé (hu.ts).
 * Ettől kezdve a `t('home.tagline')` kulcsait a TypeScript ellenőrzi és kiegészíti,
 * és szól, ha egy {{változót}} nem adtál át.
 */
import 'i18next';

import type { hu } from './locales/hu';

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: {
      translation: typeof hu;
    };
  }
}
