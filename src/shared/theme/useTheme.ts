import { createContext, useContext, useMemo } from 'react';

import type { Theme } from './theme';

/** A ThemeProvider ezen keresztül adja tovább az aktuális témát. */
export const ThemeContext = createContext<Theme | null>(null);

/** Az aktuális téma (színek, térközök, betűk …). */
export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) {
    throw new Error(
      'useTheme(): hiányzik a ThemeProvider. Tedd a komponenst a <ThemeProvider> alá ' +
        '(az appban a src/app/_layout.tsx, tesztben a renderWithProviders gondoskodik róla).',
    );
  }
  return theme;
}

/**
 * Témafüggő stílusok. A `factory` a témából StyleSheet-et készít; csak akkor fut
 * újra, ha a téma megváltozik.
 *
 * ⚠️ A `factory`-t a komponensen KÍVÜL definiáld (fájlszinten), különben minden
 * rendereléskor új függvény jön létre, és a gyorsítótár hatástalan.
 *
 * @example
 * const createStyles = (theme: Theme) => StyleSheet.create({ box: { padding: theme.spacing.lg } });
 * function MyComponent() { const styles = useThemedStyles(createStyles); … }
 */
export function useThemedStyles<T>(factory: (theme: Theme) => T): T {
  const theme = useTheme();
  return useMemo(() => factory(theme), [factory, theme]);
}
