import { fireEvent, screen } from '@testing-library/react-native';

import { AppError } from '@/core/errors/AppError';
import { createFakeServices, makeProfile } from '@/test-utils/fakeServices';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { OverviewScreen } from './OverviewScreen';

/** Egy admin 2FA-val, és néhány felhasználó a „szerveren”. */
function adminServices() {
  return createFakeServices({
    signedInAs: makeProfile({ id: 'admin-1', role: 'admin', displayName: 'Hajnal' }),
    aal: 'aal2',
    otherProfiles: [
      makeProfile({ id: 'host-1', role: 'host', displayName: 'Napsugár' }),
      makeProfile({ id: 'anon-1', displayName: 'Csendes Bagoly' }),
      makeProfile({ id: 'anon-2', displayName: 'Vidám Mókus' }),
      makeProfile({ id: 'anon-3', displayName: null }),
    ],
  });
}

describe('OverviewScreen', () => {
  it('megmutatja az összesített számokat', async () => {
    await renderWithProviders(<OverviewScreen />, { services: adminServices() });

    expect(await screen.findByLabelText('Aktív: 1')).toBeTruthy();
    expect(screen.getByLabelText('Letiltott: 0')).toBeTruthy();
    expect(screen.getByLabelText('Összesen: 3')).toBeTruthy();
    expect(screen.getByLabelText('Névvel: 2')).toBeTruthy();
    expect(screen.getByText('Hostok')).toBeTruthy();
    expect(screen.getByText('Anonim felhasználók')).toBeTruthy();
  });

  it('a nagy számokat a nyelv szerint tagolja', async () => {
    const services = adminServices();
    services.admin.getOverview.mockResolvedValueOnce({
      activeHosts: 4,
      inactiveHosts: 1,
      anonymousUsers: 12345,
      namedAnonymousUsers: 9876,
      newAnonymousUsers7d: 321,
    });

    await renderWithProviders(<OverviewScreen />, { services, language: 'en' });

    expect(await screen.findByLabelText('Total: 12,345')).toBeTruthy();
  });

  it('hibánál hibaüzenet, újrapróbálás után a számok', async () => {
    const services = adminServices();
    services.admin.getOverview.mockRejectedValueOnce(new AppError('NETWORK', 'Nincs internet'));
    await renderWithProviders(<OverviewScreen />, { services });

    await fireEvent.press(await screen.findByRole('button', { name: 'Újrapróbálás' }));

    expect(await screen.findByLabelText('Aktív: 1')).toBeTruthy();
  });
});
