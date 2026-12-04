import { act, screen } from '@testing-library/react-native';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { useLanguageStore } from './languageStore';
import { useLanguage } from './useLanguage';

/** Kiírja az aktuális nyelvet és egy lefordított szöveget, hogy a teszt ellenőrizhesse. */
function LanguageProbe() {
  const { t } = useTranslation();
  const language = useLanguage();
  return <Text>{`${language}: ${t('home.tagline')}`}</Text>;
}

describe('I18nProvider', () => {
  it('a választott nyelven jeleníti meg a szöveget', async () => {
    await renderWithProviders(<LanguageProbe />, { language: 'de' });

    expect(screen.getByText('de: Hier hört dir immer jemand zu.')).toBeTruthy();
  });

  it('nyelvváltáskor azonnal frissül', async () => {
    await renderWithProviders(<LanguageProbe />, { language: 'hu' });
    expect(screen.getByText('hu: Itt mindig meghallgatnak.')).toBeTruthy();

    await act(() => {
      useLanguageStore.getState().setPreference('en');
    });

    expect(screen.getByText('en: Someone here always listens.')).toBeTruthy();
  });

  it('„Rendszer” módban a telefon nyelvét követi', async () => {
    // A jest-expo „telefonja” angol (en-US) nyelvű
    await renderWithProviders(<LanguageProbe />, { language: 'system' });

    expect(screen.getByText('en: Someone here always listens.')).toBeTruthy();
  });
});
