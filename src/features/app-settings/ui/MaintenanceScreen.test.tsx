import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { createFakeServices, makeProfile } from '@/test-utils/fakeServices';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { MaintenanceScreen } from './MaintenanceScreen';

describe('MaintenanceScreen', () => {
  it('elmagyarázza, mi történik, és az „Újrapróbálás” újra lekéri a beállításokat', async () => {
    const services = createFakeServices({ signedInAs: makeProfile(), maintenanceMode: true });
    await renderWithProviders(<MaintenanceScreen onOpenSettings={jest.fn()} />, { services });
    await waitFor(() => {
      expect(services.appSettings.get).toHaveBeenCalledTimes(1);
    });

    expect(screen.getByText('Karbantartás')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Újrapróbálás' }));

    await waitFor(() => {
      expect(services.appSettings.get).toHaveBeenCalledTimes(2);
    });
  });

  it('a Beállítások karbantartás alatt is megnyithatók', async () => {
    const onOpenSettings = jest.fn();
    const services = createFakeServices({ signedInAs: makeProfile(), maintenanceMode: true });
    await renderWithProviders(<MaintenanceScreen onOpenSettings={onOpenSettings} />, {
      services,
    });

    await fireEvent.press(screen.getByRole('button', { name: 'Beállítások' }));

    expect(onOpenSettings).toHaveBeenCalledTimes(1);
  });
});
