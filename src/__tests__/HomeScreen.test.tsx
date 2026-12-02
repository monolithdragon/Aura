import { render, screen } from '@testing-library/react-native';

import HomeScreen from '@/app/index';

describe('HomeScreen', () => {
  it('megjeleníti az alkalmazás nevét és szlogenjét', async () => {
    // Az `await` biztonságos: az RNTL újabb verzióiban a render aszinkron is lehet
    await render(<HomeScreen />);

    expect(screen.getByText('Aura')).toBeTruthy();
    expect(screen.getByText('Itt mindig meghallgatnak.')).toBeTruthy();
  });
});
