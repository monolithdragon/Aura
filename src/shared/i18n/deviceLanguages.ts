import { getLocales, type Locale, useLocales } from 'expo-localization';

/**
 * Adapter az expo-localization köré: a telefon nyelveit egyszerű nyelvkód-listává alakítja.
 * Így a többi kód nem függ közvetlenül az Expo könyvtártól.
 */
function toLanguageCodes(locales: readonly Locale[]): string[] {
  // A languageCode ritkán null lehet – ilyenkor a teljes címke (pl. 'hu-HU') is megfelel
  return locales.map((locale) => locale.languageCode ?? locale.languageTag);
}

/** A telefon nyelvei egyszeri lekérdezéssel (React komponensen kívülre). */
export function getDeviceLanguages(): string[] {
  return toLanguageCodes(getLocales());
}

/** Ugyanez hookként: ha a felhasználó a telefon beállításaiban nyelvet vált, újrarenderel. */
export function useDeviceLanguages(): string[] {
  return toLanguageCodes(useLocales());
}
