import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';

import { AppError } from '@/core/errors/AppError';
import { createFakeServices, makeProfile } from '@/test-utils/fakeServices';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { AppSettingsScreen } from './AppSettingsScreen';

/** Egy admin 2FA-val. */
function adminServices(maintenanceMode = false) {
  return createFakeServices({
    signedInAs: makeProfile({ id: 'admin-1', role: 'admin', displayName: 'Hajnal' }),
    aal: 'aal2',
    maintenanceMode,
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

const maintenanceSwitch = () => screen.getByRole('switch', { name: 'Karbantartási mód' });

describe('AppSettingsScreen', () => {
  beforeEach(() => {
    // A valódi Alert a tesztben nem jelenne meg: csak azt figyeljük, mivel hívták
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('bekapcsolás előtt rákérdez, és csak a megerősítés után ment', async () => {
    const services = adminServices();
    await renderWithProviders(<AppSettingsScreen />, { services });
    await screen.findByRole('switch', { name: 'Karbantartási mód' });

    await fireEvent(maintenanceSwitch(), 'valueChange', true);

    expect(Alert.alert).toHaveBeenCalledWith(
      'Bekapcsolod a karbantartási módot?',
      expect.any(String),
      expect.any(Array),
    );
    expect(services.appSettings.update).not.toHaveBeenCalled();

    await pressAlertButton('Bekapcsolás');

    expect(services.appSettings.update).toHaveBeenCalledWith({ maintenanceMode: true });
    await waitFor(() => {
      expect(maintenanceSwitch()).toBeChecked();
    });
  });

  it('ha a megerősítést elveti, nem ment semmit', async () => {
    const services = adminServices();
    await renderWithProviders(<AppSettingsScreen />, { services });
    await screen.findByRole('switch', { name: 'Karbantartási mód' });

    await fireEvent(maintenanceSwitch(), 'valueChange', true);
    await pressAlertButton('Mégse');

    expect(services.appSettings.update).not.toHaveBeenCalled();
    expect(maintenanceSwitch()).not.toBeChecked();
  });

  it('kikapcsolás: rákérdezés nélkül ment', async () => {
    const services = adminServices(true);
    await renderWithProviders(<AppSettingsScreen />, { services });
    await screen.findByRole('switch', { name: 'Karbantartási mód' });

    await fireEvent(maintenanceSwitch(), 'valueChange', false);

    expect(Alert.alert).not.toHaveBeenCalled();
    expect(services.appSettings.update).toHaveBeenCalledWith({ maintenanceMode: false });
    await waitFor(() => {
      expect(maintenanceSwitch()).not.toBeChecked();
    });
  });

  it('ha a mentés nem sikerül, hibaüzenet jön, és a kapcsoló visszaáll', async () => {
    const services = adminServices(true);
    services.appSettings.update.mockRejectedValueOnce(new AppError('NETWORK', 'Nincs internet'));
    await renderWithProviders(<AppSettingsScreen />, { services });
    await screen.findByRole('switch', { name: 'Karbantartási mód' });

    await fireEvent(maintenanceSwitch(), 'valueChange', false);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Nem érjük el a szervert. Ellenőrizd az internetkapcsolatot, és próbáld újra.',
    );
    expect(maintenanceSwitch()).toBeChecked();
  });
});
