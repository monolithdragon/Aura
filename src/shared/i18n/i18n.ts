import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import { createLogger } from '@/core/logger/logger';

import { getDeviceLanguages } from './deviceLanguages';
import { FALLBACK_LANGUAGE, resolveLanguage, SUPPORTED_LANGUAGES } from './languages';
import { useLanguageStore } from './languageStore';
import { resources } from './locales';

const logger = createLogger('i18n');

/** Az app saját i18next példánya. */
export const i18n = createInstance();

/**
 * Az i18next beállítása. A fájl első importálásakor egyszer fut le.
 *
 * Mivel a fordítások a kódban vannak (`resources`), az inicializálás szinkron:
 * az első képernyő már a helyes nyelven jelenik meg, nincs villanás.
 */
i18n
  .use(initReactI18next) // összeköti a Reacttal: a useTranslation() innen kapja a t()-t
  .init({
    resources,
    // Indulási nyelv: a felhasználó választása vagy a telefon nyelve
    lng: resolveLanguage(useLanguageStore.getState().preference, getDeviceLanguages()),
    // Ha egy szöveg mégis hiányozna, angolul jelenik meg (i18next 27-től kötelező megadni)
    fallbackLng: FALLBACK_LANGUAGE,
    supportedLngs: [...SUPPORTED_LANGUAGES],
    interpolation: {
      // A React magától escape-eli a szöveget, nem kell kétszer
      escapeValue: false,
    },
  })
  .catch((error: unknown) => {
    // Beépített fordításoknál ez gyakorlatilag nem fordulhat elő
    logger.error('Az i18next inicializálása nem sikerült', { error });
  });
