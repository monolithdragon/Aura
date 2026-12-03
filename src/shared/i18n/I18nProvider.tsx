import { type ReactNode, useLayoutEffect } from 'react';

import { createLogger } from '@/core/logger/logger';

import { i18n } from './i18n';
import { useLanguage } from './useLanguage';

const logger = createLogger('I18nProvider');

/**
 * Összehangolja az i18next nyelvét a felhasználó választásával és a telefon nyelvével.
 * Az alkalmazás gyökerébe kerül (src/app/_layout.tsx).
 */
export function I18nProvider({ children }: { children: ReactNode }) {
  const language = useLanguage();

  // useLayoutEffect: a váltás még a képernyő kirajzolása ELŐTT megtörténik, így nem villan át
  useLayoutEffect(() => {
    if (i18n.resolvedLanguage === language) {
      return;
    }
    i18n.changeLanguage(language).catch((error: unknown) => {
      logger.error('A nyelv nem váltható', { language, error });
    });
  }, [language]);

  return children;
}
