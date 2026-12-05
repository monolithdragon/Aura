import { fireEvent, screen } from '@testing-library/react-native';

import { keyValueStorage } from '@/infrastructure/storage/keyValueStorage';
import { useLanguageStore } from '@/shared/i18n';
import { DEFAULT_ACCENT, DEFAULT_THEME_MODE, useThemeStore } from '@/shared/theme';
import { createFakeServices, makeProfile } from '@/test-utils/fakeServices';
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
    await renderWithProviders(<SettingsScreen onEditDisplayName={jest.fn()} />);

    expect(screen.getByRole('header', { name: 'Megjelenés' })).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Nyelv' })).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Névjegy' })).toBeTruthy();
    // Nem éles környezetben a verzió mellett a környezet neve is látszik
    expect(screen.getByText('1.2.3 · development')).toBeTruthy();
  });

  it('a téma kiválasztása azonnal érvényes, és a telefonra mentődik', async () => {
    await renderWithProviders(<SettingsScreen onEditDisplayName={jest.fn()} />);

    await fireEvent.press(screen.getByRole('radio', { name: 'Sötét' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Türkiz' }));

    expect(useThemeStore.getState()).toMatchObject({ mode: 'dark', accent: 'teal' });
    expect(keyValueStorage.getItem('aura.theme')).toContain('"mode":"dark"');
    expect(screen.getByRole('radio', { name: 'Sötét' })).toBeChecked();
  });

  it('nyelvváltáskor az egész képernyő átvált, és a választás mentődik', async () => {
    await renderWithProviders(<SettingsScreen onEditDisplayName={jest.fn()} />);

    // Magyar felületen a nyelv saját neve alatt a magyar neve is ott van
    await fireEvent.press(screen.getByRole('radio', { name: 'English, Angol' }));

    expect(useLanguageStore.getState().preference).toBe('en');
    expect(screen.getByRole('header', { name: 'Appearance' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'English' })).toBeChecked();
    expect(keyValueStorage.getItem('aura.language')).toContain('"preference":"en"');
  });

  it('a „Rendszer” alatt látszik, milyen nyelvet választ a telefon', async () => {
    await renderWithProviders(<SettingsScreen onEditDisplayName={jest.fn()} />);

    // A jest-expo „telefonja” angol nyelvű
    expect(
      screen.getByRole('radio', { name: 'Rendszer, A telefon nyelvét követi (most: English)' }),
    ).toBeTruthy();
  });

  it('fiók nélkül nincs Profil csoport', async () => {
    await renderWithProviders(<SettingsScreen onEditDisplayName={jest.fn()} />);

    expect(screen.queryByRole('header', { name: 'Profil' })).toBeNull();
  });

  it('7 gyors koppintás a verziószámra megnyitja a rejtett belépést', async () => {
    const onSecretUnlock = jest.fn();
    await renderWithProviders(
      <SettingsScreen onEditDisplayName={jest.fn()} onSecretUnlock={onSecretUnlock} />,
    );
    const version = screen.getByText('1.2.3 · development');

    for (let i = 0; i < 6; i++) {
      await fireEvent.press(version);
    }
    expect(onSecretUnlock).not.toHaveBeenCalled();

    await fireEvent.press(version);
    expect(onSecretUnlock).toHaveBeenCalledTimes(1);
  });

  it('bejelentkezett munkatársnál a koppintás nem nyit semmit', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ id: 'host-1', role: 'host', displayName: 'Napsugár' }),
      aal: 'aal2',
    });
    const onSecretUnlock = jest.fn();
    await renderWithProviders(
      <SettingsScreen onEditDisplayName={jest.fn()} onSecretUnlock={onSecretUnlock} />,
      { services },
    );
    // Megvárjuk a profilt (addig a képernyő még nem tudja, hogy munkatárs)
    await screen.findByText('Napsugár');

    for (let i = 0; i < 7; i++) {
      await fireEvent.press(screen.getByText('1.2.3 · development'));
    }

    expect(onSecretUnlock).not.toHaveBeenCalled();
  });

  it('bejelentkezve látszik a név, és megnyomva a névváltoztatásra visz', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ displayName: 'Csendes Bagoly' }),
    });
    const onEditDisplayName = jest.fn();
    await renderWithProviders(<SettingsScreen onEditDisplayName={onEditDisplayName} />, {
      services,
    });

    expect(await screen.findByRole('header', { name: 'Profil' })).toBeTruthy();
    await fireEvent.press(screen.getByText('Csendes Bagoly'));

    expect(onEditDisplayName).toHaveBeenCalledTimes(1);
  });
});
