import {
  LANGUAGE_NAMES,
  LANGUAGE_PREFERENCES,
  type LanguagePreference,
  useSystemLanguage,
  useTranslation,
} from '@/shared/i18n';

import { RadioList, type RadioOption } from './RadioList';

export type LanguagePickerProps = {
  value: LanguagePreference;
  onChange: (preference: LanguagePreference) => void;
};

/**
 * A felület nyelvének kiválasztása: Rendszer / Magyar / English / Deutsch.
 *
 * - A nyelvek a SAJÁT nevükön szerepelnek, alattuk halványan a felület nyelvén is
 *   (pl. magyar felületen: „Deutsch” – „Német”).
 * - A „Rendszer” alatt látszik, melyik nyelvet választja most a telefon alapján.
 */
export function LanguagePicker({ value, onChange }: LanguagePickerProps) {
  const { t } = useTranslation();
  const systemLanguage = useSystemLanguage();

  const options = LANGUAGE_PREFERENCES.map((preference): RadioOption<LanguagePreference> => {
    if (preference === 'system') {
      return {
        value: preference,
        label: t('language.system'),
        description: t('language.systemDescription', {
          language: LANGUAGE_NAMES[systemLanguage],
        }),
      };
    }
    const ownName = LANGUAGE_NAMES[preference];
    const translatedName = t(`language.names.${preference}`);
    return {
      value: preference,
      label: ownName,
      // Ha a két név ugyanaz (magyar felületen a „Magyar”), nem írjuk ki kétszer
      description:
        translatedName.toLocaleLowerCase() === ownName.toLocaleLowerCase()
          ? undefined
          : translatedName,
    };
  });

  return (
    <RadioList
      accessibilityLabel={t('language.label')}
      options={options}
      value={value}
      onChange={onChange}
    />
  );
}
