import { act, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { DEFAULT_ACCENT, DEFAULT_THEME_MODE } from './theme';
import { useThemeStore } from './themeStore';
import { useTheme } from './useTheme';

/** Kiírja az aktuális téma sémáját és akcentusát, hogy a teszt ellenőrizhesse. */
function ThemeProbe() {
  const theme = useTheme();
  return <Text>{`${theme.scheme}:${theme.accent}`}</Text>;
}

describe('ThemeProvider', () => {
  beforeEach(() => {
    useThemeStore.setState({ mode: DEFAULT_THEME_MODE, accent: DEFAULT_ACCENT });
  });

  it('a választott témát és akcentust adja tovább', async () => {
    useThemeStore.setState({ mode: 'dark', accent: 'teal' });

    await renderWithProviders(<ThemeProbe />);

    expect(screen.getByText('dark:teal')).toBeTruthy();
  });

  it('váltáskor azonnal frissül', async () => {
    useThemeStore.setState({ mode: 'light' });
    await renderWithProviders(<ThemeProbe />);
    expect(screen.getByText('light:violet')).toBeTruthy();

    await act(() => {
      useThemeStore.getState().setMode('dark');
      useThemeStore.getState().setAccent('amber');
    });

    expect(screen.getByText('dark:amber')).toBeTruthy();
  });

  it('Provider nélkül érthető hibát dob', async () => {
    // A React a hibát a konzolra is kiírja – ezt a teszt idejére elnémítjuk
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});

    await expect(render(<ThemeProbe />)).rejects.toThrow(/ThemeProvider/);

    spy.mockRestore();
  });
});
