import { screen } from '@testing-library/react-native';

import HomeScreen from '@/app/index';
import { renderWithTheme } from '@/test-utils/renderWithTheme';

describe('HomeScreen', () => {
  it('megjeleníti az alkalmazás nevét és szlogenjét', async () => {
    await renderWithTheme(<HomeScreen />);

    expect(screen.getByText('Aura')).toBeTruthy();
    expect(screen.getByText('Itt mindig meghallgatnak.')).toBeTruthy();
  });
});
