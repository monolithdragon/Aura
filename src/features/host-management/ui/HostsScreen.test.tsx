import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';

import { AppError } from '@/core/errors/AppError';
import { createFakeServices, makeProfile, makeStaffAccount } from '@/test-utils/fakeServices';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { HostsScreen } from './HostsScreen';

/** Egy admin 2FA-val, és két host: Napsugár (aktív, 2FA-val) és Henrik (letiltva). */
function adminServices() {
  return createFakeServices({
    signedInAs: makeProfile({ id: 'admin-1', role: 'admin', displayName: 'Hajnal' }),
    aal: 'aal2',
    staff: [
      makeStaffAccount({ twoFactor: true }),
      makeStaffAccount({
        email: 'henrik@aura.test',
        profile: makeProfile({
          id: 'host-2',
          role: 'host',
          displayName: 'Henrik',
          isActive: false,
        }),
      }),
    ],
  });
}

/** A megerősítő ablak (Alert) egyik gombjának megnyomása. A „Mégse” csak bezárja az ablakot. */
async function pressAlertButton(text: string) {
  const buttons = jest.mocked(Alert.alert).mock.lastCall?.[2] as AlertButton[] | undefined;
  const button = buttons?.find((item) => item.text === text);
  if (!button) {
    throw new Error(`Nincs ilyen gomb a megerősítő ablakban: ${text}`);
  }
  await act(async () => {
    button.onPress?.();
  });
}

describe('HostsScreen', () => {
  beforeEach(() => {
    // A valódi Alert a tesztben nem jelenne meg: csak azt figyeljük, mivel hívták
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('megmutatja a hostokat: név, állapot, e-mail-cím, 2FA, utolsó belépés', async () => {
    await renderWithProviders(<HostsScreen onAddHost={jest.fn()} />, {
      services: adminServices(),
    });

    expect(await screen.findByText('Napsugár')).toBeTruthy();
    expect(screen.getByText('host@aura.test')).toBeTruthy();
    expect(screen.getByText('2FA: beállítva')).toBeTruthy();
    expect(screen.getByText('Henrik')).toBeTruthy();
    expect(screen.getByText('Letiltva')).toBeTruthy();
    expect(screen.getByText('2FA: még nincs beállítva')).toBeTruthy();
    expect(screen.getAllByText('Még nem lépett be')).toHaveLength(2);
  });

  it('a 2FA visszaállítása előtt rákérdez, utána a host 2FA nélkül látszik', async () => {
    const services = adminServices();
    await renderWithProviders(<HostsScreen onAddHost={jest.fn()} />, { services });

    await fireEvent.press(
      await screen.findByRole('button', { name: '2FA visszaállítása: Napsugár' }),
    );

    expect(Alert.alert).toHaveBeenCalledWith(
      'Visszaállítod Napsugár 2FA-ját?',
      expect.stringContaining('minden telefonon kijelentkezik'),
      expect.any(Array),
    );
    expect(services.hosts.resetTwoFactor).not.toHaveBeenCalled();

    await pressAlertButton('Visszaállítás');

    expect(services.hosts.resetTwoFactor).toHaveBeenCalledWith('host-1');
    await waitFor(() => {
      expect(screen.getAllByText('2FA: még nincs beállítva')).toHaveLength(2);
    });
    expect(screen.queryByRole('button', { name: '2FA visszaállítása: Napsugár' })).toBeNull();
  });

  it('a letiltás előtt rákérdez; az újraaktiválás rákérdezés nélkül megy', async () => {
    const services = adminServices();
    await renderWithProviders(<HostsScreen onAddHost={jest.fn()} />, { services });

    await fireEvent.press(await screen.findByRole('button', { name: 'Letiltás: Napsugár' }));
    expect(Alert.alert).toHaveBeenCalledWith(
      'Letiltod Napsugár fiókját?',
      expect.any(String),
      expect.any(Array),
    );
    await pressAlertButton('Letiltás');

    expect(services.hosts.setActive).toHaveBeenCalledWith('host-1', false);
    await screen.findByRole('button', { name: 'Újraaktiválás: Napsugár' });

    jest.mocked(Alert.alert).mockClear();
    await fireEvent.press(screen.getByRole('button', { name: 'Újraaktiválás: Henrik' }));

    expect(Alert.alert).not.toHaveBeenCalled();
    expect(services.hosts.setActive).toHaveBeenLastCalledWith('host-2', true);
    await screen.findByRole('button', { name: 'Letiltás: Henrik' });
  });

  it('ha a megerősítést elveti, nem történik semmi', async () => {
    const services = adminServices();
    await renderWithProviders(<HostsScreen onAddHost={jest.fn()} />, { services });

    await fireEvent.press(await screen.findByRole('button', { name: 'Letiltás: Napsugár' }));
    await pressAlertButton('Mégse');

    expect(services.hosts.setActive).not.toHaveBeenCalled();
  });

  it('ha a művelet nem sikerül, hibaüzenet jön', async () => {
    const services = adminServices();
    services.hosts.setActive.mockRejectedValueOnce(new AppError('NETWORK', 'Nincs internet'));
    await renderWithProviders(<HostsScreen onAddHost={jest.fn()} />, { services });

    await fireEvent.press(await screen.findByRole('button', { name: 'Újraaktiválás: Henrik' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/Nem érjük el a szervert/);
    // Henrik továbbra is letiltva látszik
    expect(screen.getByText('Letiltva')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Újraaktiválás: Henrik' })).toBeTruthy();
  });

  it('az „Új host” gomb megnyitja a létrehozást', async () => {
    const onAddHost = jest.fn();
    await renderWithProviders(<HostsScreen onAddHost={onAddHost} />, {
      services: adminServices(),
    });

    await fireEvent.press(await screen.findByRole('button', { name: 'Új host' }));

    expect(onAddHost).toHaveBeenCalledTimes(1);
  });

  it('host nélkül ezt is megírja', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ id: 'admin-1', role: 'admin', displayName: 'Hajnal' }),
      aal: 'aal2',
    });
    await renderWithProviders(<HostsScreen onAddHost={jest.fn()} />, { services });

    expect(await screen.findByText(/Még nincs host/)).toBeTruthy();
  });

  it('ha nem admin nyitja meg, a szerver elutasítja', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ id: 'host-1', role: 'host', displayName: 'Napsugár' }),
      aal: 'aal2',
    });
    await renderWithProviders(<HostsScreen onAddHost={jest.fn()} />, { services });

    expect(await screen.findByText('Ehhez nincs jogosultságod.')).toBeTruthy();
  });
});
