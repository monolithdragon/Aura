import { fireEvent, screen } from '@testing-library/react-native';

import { keyValueStorage } from '@/infrastructure/storage/keyValueStorage';
import { useLanguageStore } from '@/shared/i18n';
import { DEFAULT_ACCENT, DEFAULT_THEME_MODE, useThemeStore } from '@/shared/theme';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { SettingsScreen } from './SettingsScreen';

// A tesztben nincs valódi app.json, ezért megadjuk, milyen verziót „lásson” az app
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { version: '1.2.3' } },
}));

describe('SettingsScreen', () => {
  beforeEach(() => {
    useThemeStore.setState({ mode: DEFAULT_THEME_MODE, accent: DEFAULT_ACCENT });
  });

  it('megmutatja a csoportokat és a verziószámot', async () => {
    await renderWithProviders(<SettingsScreen />);

    expect(screen.getByRole('header', { name: 'Megjelenés' })).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Nyelv' })).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Névjegy' })).toBeTruthy();
    // Nem éles környezetben a verzió mellett a környezet neve is látszik
    expect(screen.getByText('1.2.3 · development')).toBeTruthy();
  });

  it('a téma kiválasztása azonnal érvényes, és a telefonra mentődik', async () => {
    await renderWithProviders(<SettingsScreen />);

    await fireEvent.press(screen.getByRole('radio', { name: 'Sötét' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Türkiz' }));

    expect(useThemeStore.getState()).toMatchObject({ mode: 'dark', accent: 'teal' });
    expect(keyValueStorage.getItem('aura.theme')).toContain('"mode":"dark"');
    expect(screen.getByRole('radio', { name: 'Sötét' })).toBeChecked();
  });

  it('nyelvváltáskor az egész képernyő átvált, és a választás mentődik', async () => {
    await renderWithProviders(<SettingsScreen />);

    // Magyar felületen a nyelv saját neve alatt a magyar neve is ott van
    await fireEvent.press(screen.getByRole('radio', { name: 'English, Angol' }));

    expect(useLanguageStore.getState().preference).toBe('en');
    expect(screen.getByRole('header', { name: 'Appearance' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'English' })).toBeChecked();
    expect(keyValueStorage.getItem('aura.language')).toContain('"preference":"en"');
  });

  it('a „Rendszer” alatt látszik, milyen nyelvet választ a telefon', async () => {
    await renderWithProviders(<SettingsScreen />);

    // A jest-expo „telefonja” angol nyelvű
    expect(
      screen.getByRole('radio', { name: 'Rendszer, A telefon nyelvét követi (most: English)' }),
    ).toBeTruthy();
  });
});
