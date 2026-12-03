import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { type ReactNode, useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { createLogger } from '@/core/logger/logger';

import { getTheme, resolveColorScheme } from './theme';
import { useThemeStore } from './themeStore';
import { ThemeContext } from './useTheme';

const logger = createLogger('ThemeProvider');

/**
 * Kiszámolja az aktuális témát (a felhasználó választása + a telefon beállítása),
 * és az egész alkalmazás számára elérhetővé teszi (`useTheme()`).
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const mode = useThemeStore((state) => state.mode);
  const accent = useThemeStore((state) => state.accent);

  const theme = getTheme(resolveColorScheme(mode, systemScheme), accent);
  const backgroundColor = theme.colors.background;

  useEffect(() => {
    // A natív gyökérnézet háttere: így képernyőváltáskor nem villan fehéren a sötét téma.
    SystemUI.setBackgroundColorAsync(backgroundColor).catch((error: unknown) => {
      logger.warn('A rendszer háttérszíne nem állítható be', { error });
    });
  }, [backgroundColor]);

  return (
    <ThemeContext value={theme}>
      {/* Sötét témán világos, világos témán sötét állapotsor-ikonok */}
      <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
      {children}
    </ThemeContext>
  );
}
