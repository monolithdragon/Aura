import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { AppError } from '@/core/errors/AppError';
import { createFakeServices, makeProfile } from '@/test-utils/fakeServices';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { EditBioScreen } from './EditBioScreen';

/** Napsugár, a host, 2FA-val, és a mostani bemutatkozása. */
function createServices() {
  return createFakeServices({
    signedInAs: makeProfile({
      id: 'host-1',
      role: 'host',
      displayName: 'Napsugár',
      bio: 'Szívesen meghallgatlak.',
    }),
    aal: 'aal2',
  });
}

describe('EditBioScreen', () => {
  it('a mostani bemutatkozással indul, és mutatja a hosszát', async () => {
    await renderWithProviders(<EditBioScreen onDone={jest.fn()} />, {
      services: createServices(),
    });

    expect(await screen.findByDisplayValue('Szívesen meghallgatlak.')).toBeTruthy();
    expect(screen.getByText('23/300')).toBeTruthy();
  });

  it('a mentés a szélein levágott szöveget küldi el, utána visszalép', async () => {
    const services = createServices();
    const onDone = jest.fn();
    await renderWithProviders(<EditBioScreen onDone={onDone} />, { services });

    await fireEvent.changeText(
      await screen.findByLabelText('Bemutatkozás'),
      '  Szia! Napsugár vagyok.\nSzívesen meghallgatlak.  ',
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Mentés' }));

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledTimes(1);
    });
    expect(services.profiles.updateBio).toHaveBeenCalledWith(
      'Szia! Napsugár vagyok.\nSzívesen meghallgatlak.',
    );
  });

  it('300 karakternél hosszabbat nem enged menteni', async () => {
    const services = createServices();
    await renderWithProviders(<EditBioScreen onDone={jest.fn()} />, { services });

    await fireEvent.changeText(await screen.findByLabelText('Bemutatkozás'), 'a'.repeat(301));

    expect(screen.getByText('Legfeljebb 300 karakter lehet.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Mentés' })).toBeDisabled();
  });

  it('ha a szerver elutasítja, megírja, és nem lép vissza', async () => {
    const services = createServices();
    services.profiles.updateBio.mockRejectedValueOnce(new AppError('FORBIDDEN', 'forbidden'));
    const onDone = jest.fn();
    await renderWithProviders(<EditBioScreen onDone={onDone} />, { services });

    await fireEvent.press(await screen.findByRole('button', { name: 'Mentés' }));

    expect(await screen.findByText('Ehhez nincs jogosultságod.')).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
  });
});
