/**
 * A támogatott nyelvek és a nyelvválasztás logikája.
 * Tiszta TypeScript: nem függ se a Reacttól, se az i18nexttől, ezért egyszerűen tesztelhető.
 */

/** A felület nyelvei. Az első a forrásnyelv: a szövegek először magyarul készülnek. */
export const SUPPORTED_LANGUAGES = ['hu', 'en', 'de'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];

/** Ha a telefon egyik nyelvét sem támogatjuk (pl. francia), angolul jelenik meg az app. */
export const FALLBACK_LANGUAGE: Language = 'en';

/** A felhasználó választási lehetőségei: a telefon nyelvét követi, vagy fixen egy nyelv. */
export const LANGUAGE_PREFERENCES = ['system', ...SUPPORTED_LANGUAGES] as const;
export type LanguagePreference = (typeof LANGUAGE_PREFERENCES)[number];

export const DEFAULT_LANGUAGE_PREFERENCE: LanguagePreference = 'system';

/**
 * Minden nyelv a SAJÁT nevén (nem fordítjuk le). Így az is megtalálja a sajátját,
 * aki véletlenül egy általa nem értett nyelvre állította az appot.
 */
export const LANGUAGE_NAMES: Record<Language, string> = {
  hu: 'Magyar',
  en: 'English',
  de: 'Deutsch',
};

export function isSupportedLanguage(code: string): code is Language {
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(code);
}

/**
 * Eldönti, milyen nyelvű legyen a felület.
 * @param preference a felhasználó választása
 * @param deviceLanguages a telefon nyelvei a beállított sorrendben, pl. `['de-AT', 'en']`
 */
export function resolveLanguage(
  preference: LanguagePreference,
  deviceLanguages: readonly (string | null | undefined)[],
): Language {
  if (preference !== 'system') {
    return preference;
  }
  for (const tag of deviceLanguages) {
    // 'de-AT' → 'de', 'pt_BR' → 'pt'
    const code = tag?.split(/[-_]/)[0]?.toLowerCase();
    if (code && isSupportedLanguage(code)) {
      return code;
    }
  }
  return FALLBACK_LANGUAGE;
}
