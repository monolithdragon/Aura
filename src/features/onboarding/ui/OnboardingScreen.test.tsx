import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { AppError } from '@/core/errors/AppError';
import { createFakeServices, makeProfile } from '@/test-utils/fakeServices';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { OnboardingScreen } from './OnboardingScreen';

/** A névmező (a címkéje alapján). */
const nameField = () => screen.getByLabelText('Hogyan szólítsunk?');
const pressStart = () => fireEvent.press(screen.getByRole('button', { name: 'Kezdjük' }));

describe('OnboardingScreen', () => {
  beforeEach(() => {
    // A „véletlen” álnév így mindig „Csendes Bagoly” (a listák első szavai)
    jest.spyOn(Math, 'random').mockReturnValue(0);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('véletlen álnévvel indul, és a 🎲 gomb újat ad', async () => {
    await renderWithProviders(<OnboardingScreen onOpenSettings={jest.fn()} />);
    expect(nameField()).toHaveDisplayValue('Csendes Bagoly');

    jest.spyOn(Math, 'random').mockReturnValue(0.999);
    await fireEvent.press(screen.getByRole('button', { name: 'Másik véletlen név' }));

    expect(nameField()).toHaveDisplayValue('Mosolygós Bálna');
  });

  it('a „Kezdjük” anonim fiókot nyit, és elmenti a nevet', async () => {
    const services = createFakeServices();
    await renderWithProviders(<OnboardingScreen onOpenSettings={jest.fn()} />, { services });

    await pressStart();

    await waitFor(() => {
      expect(services.profiles.updateDisplayName).toHaveBeenCalledWith('Csendes Bagoly');
    });
    expect(services.auth.signInAnonymously).toHaveBeenCalledTimes(1);
  });

  it('a hibás nevet már beküldés előtt jelzi, és nem nyit fiókot', async () => {
    const services = createFakeServices();
    await renderWithProviders(<OnboardingScreen onOpenSettings={jest.fn()} />, { services });

    await fireEvent.changeText(nameField(), 'ab');
    await pressStart();

    expect(screen.getByText('Legalább 3 karakter legyen.')).toBeTruthy();
    expect(services.auth.signInAnonymously).not.toHaveBeenCalled();
  });

  it('foglalt saját névnél szól, és az új próbálkozáshoz nem nyit második fiókot', async () => {
    const services = createFakeServices({
      otherProfiles: [makeProfile({ id: 'other', displayName: 'Bátor Róka' })],
    });
    await renderWithProviders(<OnboardingScreen onOpenSettings={jest.fn()} />, { services });

    await fireEvent.changeText(nameField(), 'bátor róka');
    await pressStart();
    expect(
      await screen.findByText('Ezt a nevet már valaki használja. Próbálj egy másikat.'),
    ).toBeTruthy();

    await fireEvent.changeText(nameField(), 'Bátor Sün');
    await pressStart();

    await waitFor(() => {
      expect(services.profiles.updateDisplayName).toHaveBeenLastCalledWith('Bátor Sün');
    });
    expect(services.auth.signInAnonymously).toHaveBeenCalledTimes(1);
  });

  it('ha a felajánlott álnév foglalt, kap egy újat (számmal), és szólunk neki', async () => {
    const services = createFakeServices({
      otherProfiles: [makeProfile({ id: 'other', displayName: 'Csendes Bagoly' })],
    });
    await renderWithProviders(<OnboardingScreen onOpenSettings={jest.fn()} />, { services });

    await pressStart();

    expect(
      await screen.findByText('Ez a név már foglalt volt, ezért kaptál egy újat.'),
    ).toBeTruthy();
    expect(nameField()).toHaveDisplayValue('Csendes Bagoly 10');
  });

  it('hálózati hibánál érthető üzenetet mutat', async () => {
    const services = createFakeServices();
    services.auth.signInAnonymously.mockRejectedValueOnce(new AppError('NETWORK', 'fetch failed'));
    await renderWithProviders(<OnboardingScreen onOpenSettings={jest.fn()} />, { services });

    await pressStart();

    expect(
      await screen.findByText(
        'Nem érjük el a szervert. Ellenőrizd az internetkapcsolatot, és próbáld újra.',
      ),
    ).toBeTruthy();
  });

  it('a Beállítások már fiók nélkül is megnyitható', async () => {
    const onOpenSettings = jest.fn();
    await renderWithProviders(<OnboardingScreen onOpenSettings={onOpenSettings} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Beállítások' }));

    expect(onOpenSettings).toHaveBeenCalledTimes(1);
  });
});
