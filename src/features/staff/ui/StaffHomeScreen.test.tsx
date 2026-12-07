import { fireEvent, screen } from '@testing-library/react-native';

import { createFakeServices, type FakeServices, makeProfile } from '@/test-utils/fakeServices';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { StaffHomeScreen, type StaffHomeScreenProps } from './StaffHomeScreen';

/** A munkatársi kezdőképernyő; a gombok „kém” függvényeket kapnak (a teszt felülírhatja). */
function renderStaffHome(services: FakeServices, props: Partial<StaffHomeScreenProps> = {}) {
  return renderWithProviders(
    <StaffHomeScreen
      onOpenSettings={jest.fn()}
      onOpenDashboard={jest.fn()}
      onEditBio={jest.fn()}
      {...props}
    />,
    { services },
  );
}

describe('StaffHomeScreen', () => {
  it('a nevén köszönti a munkatársat, és mutatja a szerepkörét', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ id: 'admin-1', role: 'admin', displayName: 'Hajnal' }),
      aal: 'aal2',
    });
    await renderStaffHome(services);

    expect(await screen.findByText('Szia, Hajnal!')).toBeTruthy();
    expect(screen.getByText('Munkatársként vagy bejelentkezve (admin).')).toBeTruthy();
  });

  it('az adminnak megmutatja az admin dashboard gombját', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ id: 'admin-1', role: 'admin', displayName: 'Hajnal' }),
      aal: 'aal2',
    });
    const onOpenDashboard = jest.fn();
    await renderStaffHome(services, { onOpenDashboard });

    await fireEvent.press(await screen.findByRole('button', { name: 'Admin dashboard' }));

    expect(onOpenDashboard).toHaveBeenCalledTimes(1);
  });

  it('a Bemutatkozásom gomb megnyitja a bemutatkozás szerkesztését', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ id: 'host-1', role: 'host', displayName: 'Napsugár' }),
      aal: 'aal2',
    });
    const onEditBio = jest.fn();
    await renderStaffHome(services, { onEditBio });

    await fireEvent.press(await screen.findByRole('button', { name: 'Bemutatkozásom' }));

    expect(onEditBio).toHaveBeenCalledTimes(1);
  });

  it('a Beállítások gomb megnyitja a beállításokat, a Kijelentkezés kiléptet', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ id: 'host-1', role: 'host', displayName: null }),
      aal: 'aal2',
    });
    const onOpenSettings = jest.fn();
    await renderStaffHome(services, { onOpenSettings });

    // Név nélkül is köszön. A host nem látja az admin dashboard gombját
    expect(await screen.findByText('Szia!')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Admin dashboard' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Beállítások' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Kijelentkezés' }));

    expect(onOpenSettings).toHaveBeenCalledTimes(1);
    expect(services.auth.signOut).toHaveBeenCalledTimes(1);
  });
});
