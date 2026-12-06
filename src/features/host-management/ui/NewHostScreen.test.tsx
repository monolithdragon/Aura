import { fireEvent, screen } from '@testing-library/react-native';

import { AppError } from '@/core/errors/AppError';
import { createFakeServices, makeProfile, makeStaffAccount } from '@/test-utils/fakeServices';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { NewHostError } from '../domain/HostManagement';
import { NewHostScreen } from './NewHostScreen';

/** Egy admin 2FA-val. A „szerveren” már van egy host (Napsugár, host@aura.test). */
function adminServices() {
  return createFakeServices({
    signedInAs: makeProfile({ id: 'admin-1', role: 'admin', displayName: 'Hajnal' }),
    aal: 'aal2',
    staff: [makeStaffAccount()],
  });
}

/** A generált kezdő jelszó, ahogy a képernyőn látszik (pl. `kx7q-m3vh-9twp-ra4e`). */
const PASSWORD_PATTERN = /^[a-z1-9]{4}-[a-z1-9]{4}-[a-z1-9]{4}-[a-z1-9]{4}$/;
const shownPassword = () => screen.getByText(PASSWORD_PATTERN).props.children as string;

const nameField = () => screen.getByLabelText('Név');
const emailField = () => screen.getByLabelText('E-mail-cím');
const pressCreate = () => fireEvent.press(screen.getByRole('button', { name: 'Host létrehozása' }));

async function fillIn(name: string, email: string) {
  await fireEvent.changeText(nameField(), name);
  await fireEvent.changeText(emailField(), email);
}

describe('NewHostScreen', () => {
  it('véletlen kezdő jelszót mutat, és kérésre újat ad', async () => {
    await renderWithProviders(<NewHostScreen onDone={jest.fn()} />, {
      services: adminServices(),
    });

    const first = shownPassword();
    await fireEvent.press(screen.getByRole('button', { name: 'Másik véletlen jelszó' }));

    expect(shownPassword()).not.toBe(first);
  });

  it('üres vagy hibás adatnál szól, és nem küldi el', async () => {
    const services = adminServices();
    await renderWithProviders(<NewHostScreen onDone={jest.fn()} />, { services });

    await pressCreate();
    expect(screen.getByText('Legalább 3 karakter legyen.')).toBeTruthy();
    expect(screen.getByText('Add meg az e-mail-címet.')).toBeTruthy();

    await fillIn('Hajnal', 'hajnal@aura');
    await pressCreate();
    expect(screen.getByText('Ez nem érvényes e-mail-cím.')).toBeTruthy();

    expect(services.hosts.createHost).not.toHaveBeenCalled();
  });

  it('létrehozza a hostot, és megmutatja az átadandó adatokat', async () => {
    const services = adminServices();
    const onDone = jest.fn();
    await renderWithProviders(<NewHostScreen onDone={onDone} />, { services });
    const password = shownPassword();

    await fillIn('  Hajnal   Csillag ', ' Hajnal@Aura.test ');
    await pressCreate();

    expect(await screen.findByText('✅ Hajnal Csillag létrejött')).toBeTruthy();
    expect(services.hosts.createHost).toHaveBeenCalledWith({
      displayName: 'Hajnal Csillag',
      email: 'hajnal@aura.test',
      password,
    });
    expect(screen.getByText('hajnal@aura.test')).toBeTruthy();
    expect(screen.getByText(password)).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Kész' }));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('a szerver szerint foglalt e-mail-címet és nevet a mező alatt jelzi', async () => {
    await renderWithProviders(<NewHostScreen onDone={jest.fn()} />, {
      services: adminServices(),
    });

    await fillIn('Hajnal', 'host@aura.test');
    await pressCreate();
    expect(await screen.findByText('Ezzel az e-mail-címmel már van fiók.')).toBeTruthy();

    await fillIn('Napsugár', 'hajnal@aura.test');
    await pressCreate();
    expect(await screen.findByText(/Ezt a nevet már valaki használja/)).toBeTruthy();
  });

  it('a túl gyenge jelszót és a hálózati hibát a gomb fölött jelzi', async () => {
    const services = adminServices();
    services.hosts.createHost
      .mockRejectedValueOnce(new NewHostError('weakPassword'))
      .mockRejectedValueOnce(new AppError('NETWORK', 'Nincs internet'));
    await renderWithProviders(<NewHostScreen onDone={jest.fn()} />, { services });

    await fillIn('Hajnal', 'hajnal@aura.test');
    await pressCreate();
    expect(await screen.findByRole('alert')).toHaveTextContent(/túl gyengének találta/);

    await pressCreate();
    expect(await screen.findByRole('alert')).toHaveTextContent(/Nem érjük el a szervert/);
  });
});
