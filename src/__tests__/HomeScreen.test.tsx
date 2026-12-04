import { fireEvent, screen } from '@testing-library/react-native';

import HomeScreen from '@/app/index';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

// A navigációt egy „kém” függvénnyel helyettesítjük, így ellenőrizhető, hová lépne az app.
// (A jest.mock gyárfüggvényében csak `mock` kezdetű külső változó használható.)
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

describe('HomeScreen', () => {
  beforeEach(() => {
    mockPush.mockClear();
  });

  it('megjeleníti az alkalmazás nevét és szlogenjét', async () => {
    await renderWithProviders(<HomeScreen />);

    expect(screen.getByText('Aura')).toBeTruthy();
    expect(screen.getByText('Itt mindig meghallgatnak.')).toBeTruthy();
  });

  it('angol nyelven angolul jelenik meg', async () => {
    await renderWithProviders(<HomeScreen />, { language: 'en' });

    expect(screen.getByText('Someone here always listens.')).toBeTruthy();
  });

  it('a Beállítások gomb a beállítások képernyőre visz', async () => {
    await renderWithProviders(<HomeScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Beállítások' }));

    expect(mockPush).toHaveBeenCalledWith('/settings');
  });
});
