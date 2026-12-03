import type { Language } from '../languages';
import { de } from './de';
import { en } from './en';
import { hu, type Translations } from './hu';

/**
 * Az összes fordítás az i18next által várt formában: nyelv → névtér → szövegek.
 * Egyetlen névteret használunk („translation”), a kulcsokat pontokkal tagoljuk (`home.tagline`).
 *
 * A `satisfies` ellenőrzi, hogy mindhárom nyelv szerepel, és mindegyik teljes.
 */
export const resources = {
  hu: { translation: hu },
  en: { translation: en },
  de: { translation: de },
} satisfies Record<Language, { translation: Translations }>;
