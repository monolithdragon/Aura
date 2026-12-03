import { screen } from '@testing-library/react-native';

import HomeScreen from '@/app/index';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

describe('HomeScreen', () => {
  it('megjeleníti az alkalmazás nevét és szlogenjét', async () => {
    await renderWithProviders(<HomeScreen />);

    expect(screen.getByText('Aura')).toBeTruthy();
    expect(screen.getByText('Itt mindig meghallgatnak.')).toBeTruthy();
  });

  it('angol nyelven angolul jelenik meg', async () => {
    await renderWithProviders(<HomeScreen />, { language: 'en' });

    expect(screen.getByText('Someone here always listens.')).toBeTruthy();
  });
});
