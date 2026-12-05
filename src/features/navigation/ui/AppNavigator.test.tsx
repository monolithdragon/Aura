import { act, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter, screen, testRouter } from 'expo-router/testing-library';
import { Text } from 'react-native';

import {
  createFakeServices,
  FAKE_TOTP_CODE,
  type FakeServices,
  makeProfile,
  makeStaffAccount,
} from '@/test-utils/fakeServices';
import { createTestProviders } from '@/test-utils/renderWithProviders';

import { AdminNavigator } from './AdminNavigator';
import { AppNavigator } from './AppNavigator';

/** Egy „képernyő”, ami csak a nevét írja ki: itt a navigációt teszteljük, nem a képernyőket. */
const page = (name: string) =>
  function Page() {
    return <Text>{`képernyő: ${name}`}</Text>;
  };

/** Az app útvonalai (ugyanazok a nevek, mint a src/app mappában) az AppNavigatorral. */
const routes = {
  _layout: AppNavigator,
  index: page('kezdőképernyő'),
  onboarding: page('onboarding'),
  'design-system': page('design system'),
  'settings/index': page('beállítások'),
  'settings/display-name': page('névváltoztatás'),
  'staff/login': page('munkatárs belépés'),
  'staff/two-factor': page('2FA'),
  'staff/index': page('munkatársi kezdőképernyő'),
  maintenance: page('karbantartás'),
  'staff/admin/_layout': AdminNavigator,
  'staff/admin/index': page('admin dashboard'),
  'staff/admin/overview': page('áttekintés'),
};

/** Elindítja az „appot” a megadott címmel és szolgáltatásokkal. */
function startApp(services: FakeServices, initialUrl = '/') {
  return renderRouter(routes, { initialUrl, wrapper: createTestProviders({ services }) });
}

/** Megvárja, hogy az app a megadott képernyőn legyen. */
async function expectScreen(pathname: string, name: string) {
  await waitFor(() => {
    expect(screen).toHavePathname(pathname);
  });
  expect(screen.getByText(`képernyő: ${name}`)).toBeTruthy();
}

describe('AppNavigator', () => {
  it('fiók nélkül az onboarding jön', async () => {
    await startApp(createFakeServices());

    await expectScreen('/onboarding', 'onboarding');
  });

  it('névvel rendelkező anonim felhasználó: a kezdőképernyő', async () => {
    await startApp(createFakeServices({ signedInAs: makeProfile() }));

    await expectScreen('/', 'kezdőképernyő');
  });

  it('munkatárs 2FA nélkül: csak a 2FA képernyő érhető el', async () => {
    const services = createFakeServices({ signedInAs: makeProfile({ role: 'host' }), aal: 'aal1' });
    await startApp(services, '/staff');

    await expectScreen('/staff/two-factor', '2FA');
  });

  it('munkatárs 2FA-val: a munkatársi kezdőképernyő, az anonim képernyők nem nyílnak meg', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ role: 'admin' }),
      aal: 'aal2',
    });
    await startApp(services);
    await expectScreen('/staff', 'munkatársi kezdőképernyő');

    // Egy tiltott képernyő (pl. mélylinkből) a saját kezdőképernyőre visz vissza
    await act(() => router.push('/onboarding'));

    await expectScreen('/staff', 'munkatársi kezdőképernyő');
  });

  it('anonim felhasználó nem nyithatja meg a munkatársi képernyőt', async () => {
    await startApp(createFakeServices({ signedInAs: makeProfile() }), '/staff');

    await expectScreen('/', 'kezdőképernyő');
  });

  it('az admin 2FA-val megnyithatja a dashboardot és a szekcióit', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ role: 'admin' }),
      aal: 'aal2',
    });
    await startApp(services);
    await expectScreen('/staff', 'munkatársi kezdőképernyő');

    await act(() => router.push('/staff/admin'));
    await expectScreen('/staff/admin', 'admin dashboard');

    await act(() => router.push('/staff/admin/overview'));
    await expectScreen('/staff/admin/overview', 'áttekintés');
  });

  it('a host nem nyithatja meg az admin dashboardot, mélylinkkel sem', async () => {
    const services = createFakeServices({ signedInAs: makeProfile({ role: 'host' }), aal: 'aal2' });
    await startApp(services, '/staff/admin/overview');

    await expectScreen('/staff', 'munkatársi kezdőképernyő');

    await act(() => router.push('/staff/admin'));
    await expectScreen('/staff', 'munkatársi kezdőképernyő');
  });

  it('karbantartás alatt az anonim felhasználó a karbantartás képernyőt látja, a Beállításokat elérheti', async () => {
    const services = createFakeServices({ signedInAs: makeProfile(), maintenanceMode: true });
    await startApp(services);

    await expectScreen('/maintenance', 'karbantartás');

    await act(() => router.push('/settings'));
    await expectScreen('/settings', 'beállítások');
  });

  it('a teljes út: rejtett belépés → 2FA → munkatársi kezdőképernyő → kijelentkezés', async () => {
    const services = createFakeServices({ signedInAs: makeProfile(), staff: [makeStaffAccount()] });
    await startApp(services);
    await expectScreen('/', 'kezdőképernyő');

    // Beállítások, majd a verziószám koppintásai után a belépés a Beállítások helyére kerül
    await act(() => router.push('/settings'));
    await act(() => router.replace('/staff/login'));
    await expectScreen('/staff/login', 'munkatárs belépés');

    // Jelszóval belépett: a 2FA jön, és nincs „vissza” az anonim felületre
    await act(() => services.auth.signInWithPassword('host@aura.test', 'jelszo-12345'));
    await expectScreen('/staff/two-factor', '2FA');
    expect(testRouter.canGoBack()).toBe(false);

    // Helyes kód: a munkatársi kezdőképernyő
    await act(() => services.twoFactor.verify('factor-host-1', FAKE_TOTP_CODE));
    await expectScreen('/staff', 'munkatársi kezdőképernyő');

    // Kijelentkezés: a telefon újra „üres”, az onboarding jön
    await act(() => services.auth.signOut());
    await expectScreen('/onboarding', 'onboarding');
  });
});
