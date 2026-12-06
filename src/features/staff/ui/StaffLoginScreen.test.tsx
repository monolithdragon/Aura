import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { AppError } from '@/core/errors/AppError';
import { createFakeServices, makeProfile, makeStaffAccount } from '@/test-utils/fakeServices';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { StaffLoginScreen } from './StaffLoginScreen';

const emailField = () => screen.getByLabelText('E-mail-cím');
const passwordField = () => screen.getByLabelText('Jelszó');
const pressSignIn = () => fireEvent.press(screen.getByRole('button', { name: 'Belépés' }));

/** Kitölti a két mezőt, és megnyomja a „Belépés”-t. */
async function signIn(email: string, password: string) {
  await fireEvent.changeText(emailField(), email);
  await fireEvent.changeText(passwordField(), password);
  await pressSignIn();
}

describe('StaffLoginScreen', () => {
  it('üres mezőknél szól, és nem próbál belépni', async () => {
    const services = createFakeServices();
    await renderWithProviders(<StaffLoginScreen />, { services });

    await pressSignIn();
    expect(screen.getByText('Add meg az e-mail-címed.')).toBeTruthy();

    await fireEvent.changeText(emailField(), 'host@aura.test');
    await pressSignIn();
    expect(screen.getByText('Add meg a jelszavad.')).toBeTruthy();

    expect(services.auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it('helyes adatokkal belép (az e-mail-cím elejéről és végéről a szóköz lekerül)', async () => {
    const services = createFakeServices({ staff: [makeStaffAccount()] });
    await renderWithProviders(<StaffLoginScreen />, { services });

    await signIn('  host@aura.test ', 'jelszo-12345');

    await waitFor(() => {
      expect(services.profiles.getProfile).toHaveBeenCalledWith('host-1');
    });
    expect(services.auth.signInWithPassword).toHaveBeenCalledWith('host@aura.test', 'jelszo-12345');
    expect(services.auth.signOut).not.toHaveBeenCalled();
  });

  it('hibás jelszónál érthető üzenet', async () => {
    const services = createFakeServices({ staff: [makeStaffAccount()] });
    await renderWithProviders(<StaffLoginScreen />, { services });

    await signIn('host@aura.test', 'rossz-jelszo');

    expect(await screen.findByText('Hibás e-mail-cím vagy jelszó.')).toBeTruthy();
  });

  it('nem munkatársi fióknál kijelentkezik, és szól', async () => {
    // Pl. az admin létrehozta a fiókot, de a szerepkörét elfelejtette beállítani
    const account = makeStaffAccount({ profile: makeProfile({ id: 'user-9', role: 'anonymous' }) });
    const services = createFakeServices({ staff: [account] });
    await renderWithProviders(<StaffLoginScreen />, { services });

    await signIn('host@aura.test', 'jelszo-12345');

    expect(await screen.findByText(/Ez nem munkatársi fiók/)).toBeTruthy();
    expect(services.auth.signOut).toHaveBeenCalledTimes(1);
  });

  it('letiltott munkatársnál kijelentkezik, és szól', async () => {
    // Az admin letiltotta a hostot (9b. feladat)
    const account = makeStaffAccount({
      profile: makeProfile({
        id: 'host-1',
        role: 'host',
        displayName: 'Napsugár',
        isActive: false,
      }),
    });
    const services = createFakeServices({ staff: [account] });
    await renderWithProviders(<StaffLoginScreen />, { services });

    await signIn('host@aura.test', 'jelszo-12345');

    expect(await screen.findByText(/A fiókodat az admin letiltotta/)).toBeTruthy();
    expect(services.auth.signOut).toHaveBeenCalledTimes(1);
  });

  it('hálózati hibánál a közös üzenet jön', async () => {
    const services = createFakeServices({ staff: [makeStaffAccount()] });
    services.auth.signInWithPassword.mockRejectedValueOnce(new AppError('NETWORK', 'offline'));
    await renderWithProviders(<StaffLoginScreen />, { services });

    await signIn('host@aura.test', 'jelszo-12345');

    expect(await screen.findByText(/Nem érjük el a szervert/)).toBeTruthy();
  });

  it('ha a telefonon névvel rendelkező anonim fiók van, figyelmeztet, hogy elvész', async () => {
    const services = createFakeServices({ signedInAs: makeProfile() });
    await renderWithProviders(<StaffLoginScreen />, { services });

    expect(
      await screen.findByText(/most Csendes Bagoly néven, anonim felhasználóként/),
    ).toBeTruthy();
  });

  it('fiók nélkül nincs figyelmeztetés', async () => {
    await renderWithProviders(<StaffLoginScreen />);

    expect(screen.queryByText(/anonim felhasználóként/)).toBeNull();
  });
});
