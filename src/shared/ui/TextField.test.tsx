import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { TextField } from './TextField';

describe('TextField', () => {
  it('a címke alapján megtalálható, és továbbítja a beírt szöveget', async () => {
    const onChangeText = jest.fn();
    await renderWithProviders(<TextField label="Felhasználónév" onChangeText={onChangeText} />);

    await fireEvent.changeText(screen.getByLabelText('Felhasználónév'), 'Bagoly');

    expect(onChangeText).toHaveBeenCalledWith('Bagoly');
  });

  it('hibánál a hibaüzenetet mutatja a segítő szöveg helyett', async () => {
    await renderWithProviders(
      <TextField label="Felhasználónév" helperText="3–24 karakter" error="Túl rövid" />,
    );

    expect(screen.getByText('Túl rövid')).toBeTruthy();
    expect(screen.queryByText('3–24 karakter')).toBeNull();
  });
});
