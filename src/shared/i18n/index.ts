// A többnyelvűség nyilvános felülete – kívülről mindig innen importálj:
// import { useTranslation } from '@/shared/i18n';
export type { TFunction } from 'i18next';
export { useTranslation } from 'react-i18next';

export { errorMessage } from './errorMessage';
export { formatDateTime, formatNumber } from './format';
export { i18n } from './i18n';
export { I18nProvider } from './I18nProvider';
export {
  DEFAULT_LANGUAGE_PREFERENCE,
  FALLBACK_LANGUAGE,
  type Language,
  LANGUAGE_NAMES,
  LANGUAGE_PREFERENCES,
  type LanguagePreference,
  resolveLanguage,
  SUPPORTED_LANGUAGES,
} from './languages';
export { useLanguageStore } from './languageStore';
export { useLanguage, useSystemLanguage } from './useLanguage';
