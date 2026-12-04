import { useDeviceLanguages } from './deviceLanguages';
import { type Language, resolveLanguage } from './languages';
import { useLanguageStore } from './languageStore';

/**
 * A felület aktuális nyelve (`'hu' | 'en' | 'de'`): a felhasználó választása,
 * vagy „Rendszer” módban a telefon nyelve.
 *
 * Ezt használd, ha a kódnak tudnia kell a nyelvet (pl. dátumformázás, később a fordítás).
 * Szöveghez a `useTranslation()` kell.
 */
export function useLanguage(): Language {
  const preference = useLanguageStore((state) => state.preference);
  const deviceLanguages = useDeviceLanguages();
  return resolveLanguage(preference, deviceLanguages);
}

/**
 * Az a nyelv, amelyet a „Rendszer” beállítás választana (a telefon nyelvéből),
 * függetlenül attól, hogy a felhasználó most mit választott.
 * A nyelvválasztó ezzel mutatja meg: „A telefon nyelvét követi (most: Magyar)”.
 */
export function useSystemLanguage(): Language {
  return resolveLanguage('system', useDeviceLanguages());
}
