import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { Button } from './Button';

describe('Button', () => {
  it('megnyomásra meghívja az onPress-t', async () => {
    const onPress = jest.fn();
    await renderWithProviders(<Button title="Küldés" onPress={onPress} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Küldés' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('letiltva nem nyomható, és a képernyőolvasó is letiltottnak jelzi', async () => {
    const onPress = jest.fn();
    await renderWithProviders(<Button title="Küldés" onPress={onPress} disabled />);

    const button = screen.getByRole('button', { name: 'Küldés' });
    await fireEvent.press(button);

    expect(onPress).not.toHaveBeenCalled();
    expect(button).toBeDisabled();
  });

  it('töltés közben nem nyomható, és „foglalt” állapotú', async () => {
    const onPress = jest.fn();
    await renderWithProviders(<Button title="Küldés" onPress={onPress} loading />);

    const button = screen.getByRole('button');
    await fireEvent.press(button);

    expect(onPress).not.toHaveBeenCalled();
    expect(button).toBeBusy();
    expect(screen.queryByText('Küldés')).toBeNull();
  });
});
