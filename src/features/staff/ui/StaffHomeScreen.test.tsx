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
    await renderWithProviders(
      <StaffHomeScreen onOpenSettings={jest.fn()} onOpenDashboard={jest.fn()} />,
      { services },
    );

    expect(await screen.findByText('Szia, Hajnal!')).toBeTruthy();
    expect(screen.getByText('Munkatársként vagy bejelentkezve (admin).')).toBeTruthy();
  });

  it('az adminnak megmutatja az admin dashboard gombját', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ id: 'admin-1', role: 'admin', displayName: 'Hajnal' }),
      aal: 'aal2',
    });
    const onOpenDashboard = jest.fn();
    await renderWithProviders(
      <StaffHomeScreen onOpenSettings={jest.fn()} onOpenDashboard={onOpenDashboard} />,
      { services },
    );

    await fireEvent.press(await screen.findByRole('button', { name: 'Admin dashboard' }));

    expect(onOpenDashboard).toHaveBeenCalledTimes(1);
  });

  it('a Beállítások gomb megnyitja a beállításokat, a Kijelentkezés kiléptet', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ id: 'host-1', role: 'host', displayName: null }),
      aal: 'aal2',
    });
    const onOpenSettings = jest.fn();
    await renderWithProviders(
      <StaffHomeScreen onOpenSettings={onOpenSettings} onOpenDashboard={jest.fn()} />,
      { services },
    );

    // Név nélkül is köszön. A host nem látja az admin dashboard gombját
    expect(await screen.findByText('Szia!')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Admin dashboard' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Beállítások' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Kijelentkezés' }));

    expect(onOpenSettings).toHaveBeenCalledTimes(1);
    expect(services.auth.signOut).toHaveBeenCalledTimes(1);
  });
});
