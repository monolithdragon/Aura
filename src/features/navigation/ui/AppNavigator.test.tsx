import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter, screen, testRouter } from 'expo-router/testing-library';
import { Text } from 'react-native';

import ConversationRoute from '@/app/chat/[id]';
import HostProfileRoute from '@/app/hosts/[id]';
import HomeRoute from '@/app/index';
import {
  createFakeServices,
  FAKE_TOTP_CODE,
  type FakeServices,
  makeProfile,
  makeStaffAccount,
} from '@/test-utils/fakeServices';
import { StaffLoginScreen } from '@/features/staff/ui/StaffLoginScreen';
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
  'hosts/[id]': page('hostprofil'),
  'chat/[id]': page('beszélgetés'),
  onboarding: page('onboarding'),
  'design-system': page('design system'),
  'settings/index': page('beállítások'),
  'settings/display-name': page('névváltoztatás'),
  'staff/login': page('munkatárs belépés'),
  'staff/two-factor': page('2FA'),
  'staff/index': page('munkatársi kezdőképernyő'),
  'staff/bio': page('bemutatkozás'),
  maintenance: page('karbantartás'),
  'staff/admin/_layout': AdminNavigator,
  'staff/admin/index': page('admin dashboard'),
  'staff/admin/overview': page('áttekintés'),
  'staff/admin/hosts/index': page('hostok'),
  'staff/admin/hosts/new': page('új host'),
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

    // A bemutatkozás szerkesztése is munkatársi képernyő
    await act(() => router.push('/staff/bio'));
    await expectScreen('/', 'kezdőképernyő');
  });

  it('anonim felhasználó: a hostprofil és a beszélgetés megnyílik', async () => {
    await startApp(createFakeServices({ signedInAs: makeProfile() }));
    await expectScreen('/', 'kezdőképernyő');

    await act(() => router.push('/hosts/host-1'));
    await expectScreen('/hosts/host-1', 'hostprofil');

    await act(() => router.push('/chat/conversation-1'));
    await expectScreen('/chat/conversation-1', 'beszélgetés');
  });

  it('munkatárs 2FA-val: a bemutatkozását szerkesztheti, a hostprofilt nem nyithatja meg', async () => {
    const services = createFakeServices({ signedInAs: makeProfile({ role: 'host' }), aal: 'aal2' });
    await startApp(services);
    await expectScreen('/staff', 'munkatársi kezdőképernyő');

    await act(() => router.push('/staff/bio'));
    await expectScreen('/staff/bio', 'bemutatkozás');

    // A hostlista az anonim felhasználóké
    await act(() => router.push('/hosts/host-1'));
    await expectScreen('/staff', 'munkatársi kezdőképernyő');
  });

  it('a teljes út: hostlista → hostprofil → beszélgetés, vissza a hostlistára', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile(),
      otherProfiles: [makeProfile({ id: 'host-1', role: 'host', displayName: 'Napsugár' })],
    });
    // Itt a valódi útvonalak kellenek: azt nézzük, hogy jó címre lépnek-e tovább
    await renderRouter(
      {
        ...routes,
        index: HomeRoute,
        'hosts/[id]': HostProfileRoute,
        'chat/[id]': ConversationRoute,
      },
      { initialUrl: '/', wrapper: createTestProviders({ services }) },
    );

    await fireEvent.press(await screen.findByRole('button', { name: 'Napsugár' }));
    await waitFor(() => {
      expect(screen).toHavePathname('/hosts/host-1');
    });
    await fireEvent.press(await screen.findByRole('button', { name: 'Üzenet küldése' }));

    await waitFor(() => {
      expect(screen).toHavePathname('/chat/conversation-1');
    });
    expect(
      await screen.findByText('Itt fogtok beszélgetni. Az üzenetküldés hamarosan érkezik.'),
    ).toBeTruthy();

    // A beszélgetés a profil helyére került: visszalépve a hostlista jön
    await act(() => router.back());
    await waitFor(() => {
      expect(screen).toHavePathname('/');
    });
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

    // A szekciók almappái (pl. a Hostok) is ugyanígy nyílnak
    await act(() => router.push('/staff/admin/hosts/new'));
    await expectScreen('/staff/admin/hosts/new', 'új host');
  });

  it('a host nem nyithatja meg az admin dashboardot, mélylinkkel sem', async () => {
    const services = createFakeServices({ signedInAs: makeProfile({ role: 'host' }), aal: 'aal2' });
    await startApp(services, '/staff/admin/overview');

    await expectScreen('/staff', 'munkatársi kezdőképernyő');

    await act(() => router.push('/staff/admin'));
    await expectScreen('/staff', 'munkatársi kezdőképernyő');

    // Az almappák is védettek: a host nem hozhat létre hostot
    await act(() => router.push('/staff/admin/hosts/new'));
    await expectScreen('/staff', 'munkatársi kezdőképernyő');
  });

  it('karbantartás alatt az anonim felhasználó a karbantartás képernyőt látja, a Beállításokat elérheti', async () => {
    const services = createFakeServices({ signedInAs: makeProfile(), maintenanceMode: true });
    await startApp(services);

    await expectScreen('/maintenance', 'karbantartás');

    await act(() => router.push('/settings'));
    await expectScreen('/settings', 'beállítások');

    // A hostlistához és a beszélgetésekhez karbantartás alatt nem fér hozzá
    await act(() => router.push('/hosts/host-1'));
    await expectScreen('/maintenance', 'karbantartás');
  });

  it('letiltott host: a belépés után sem jut tovább, és a belépésnél megtudja, miért', async () => {
    const services = createFakeServices({
      staff: [
        makeStaffAccount({
          twoFactor: true,
          profile: makeProfile({
            id: 'host-1',
            role: 'host',
            displayName: 'Napsugár',
            isActive: false,
          }),
        }),
      ],
    });
    // A valódi kijelentkezés nem azonnali (a telefon tárolójából töröl): itt is várjon egy kicsit
    const signOut = services.auth.signOut.getMockImplementation();
    services.auth.signOut.mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
      await signOut?.();
    });
    // Itt a valódi belépési képernyő kell: azt nézzük, hogy a hibaüzenete megjelenik-e
    await renderRouter(
      { ...routes, 'staff/login': StaffLoginScreen },
      { initialUrl: '/staff/login', wrapper: createTestProviders({ services }) },
    );

    await fireEvent.changeText(screen.getByLabelText('E-mail-cím'), 'host@aura.test');
    await fireEvent.changeText(screen.getByLabelText('Jelszó'), 'jelszo-12345');
    await fireEvent.press(screen.getByRole('button', { name: 'Belépés' }));

    expect(await screen.findByText(/A fiókodat az admin letiltotta/)).toBeTruthy();
    expect(screen).toHavePathname('/staff/login');
    expect(services.auth.signOut).toHaveBeenCalled();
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
