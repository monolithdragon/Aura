import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { createFakeServices, makeProfile } from '@/test-utils/fakeServices';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { ChangeDisplayNameScreen } from './ChangeDisplayNameScreen';

describe('ChangeDisplayNameScreen', () => {
  it('a mostani névvel indul; mentés után visszalép', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ displayName: 'Csendes Bagoly' }),
    });
    const onDone = jest.fn();
    await renderWithProviders(<ChangeDisplayNameScreen onDone={onDone} />, { services });

    const field = await screen.findByLabelText('Felhasználónév');
    expect(field).toHaveDisplayValue('Csendes Bagoly');

    await fireEvent.changeText(field, 'Derűs Sün');
    await fireEvent.press(screen.getByRole('button', { name: 'Mentés' }));

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledTimes(1);
    });
    expect(services.profiles.updateDisplayName).toHaveBeenCalledWith('Derűs Sün');
  });

  it('foglalt névnél hibát mutat, és nem lép vissza', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile(),
      otherProfiles: [makeProfile({ id: 'other', displayName: 'Bátor Róka' })],
    });
    const onDone = jest.fn();
    await renderWithProviders(<ChangeDisplayNameScreen onDone={onDone} />, { services });

    await fireEvent.changeText(await screen.findByLabelText('Felhasználónév'), 'Bátor Róka');
    await fireEvent.press(screen.getByRole('button', { name: 'Mentés' }));

    expect(
      await screen.findByText('Ezt a nevet már valaki használja. Próbálj egy másikat.'),
    ).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
  });
});
