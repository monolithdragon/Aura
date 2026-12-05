import { fireEvent, screen } from '@testing-library/react-native';

import { createFakeServices, makeProfile } from '@/test-utils/fakeServices';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { StaffHomeScreen } from './StaffHomeScreen';

describe('StaffHomeScreen', () => {
  it('a nevén köszönti a munkatársat, és mutatja a szerepkörét', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ id: 'admin-1', role: 'admin', displayName: 'Hajnal' }),
      aal: 'aal2',
    });
    await renderWithProviders(<StaffHomeScreen onOpenSettings={jest.fn()} />, { services });

    expect(await screen.findByText('Szia, Hajnal!')).toBeTruthy();
    expect(screen.getByText('Munkatársként vagy bejelentkezve (admin).')).toBeTruthy();
  });

  it('a Beállítások gomb megnyitja a beállításokat, a Kijelentkezés kiléptet', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ id: 'host-1', role: 'host', displayName: null }),
      aal: 'aal2',
    });
    const onOpenSettings = jest.fn();
    await renderWithProviders(<StaffHomeScreen onOpenSettings={onOpenSettings} />, { services });

    // Név nélkül is köszön
    expect(await screen.findByText('Szia!')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Beállítások' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Kijelentkezés' }));

    expect(onOpenSettings).toHaveBeenCalledTimes(1);
    expect(services.auth.signOut).toHaveBeenCalledTimes(1);
  });
});
