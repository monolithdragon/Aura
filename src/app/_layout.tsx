import { Stack } from 'expo-router';

import { env } from '@/core/config/env';
import { createLogger } from '@/core/logger/logger';
import { ThemeProvider, useTheme } from '@/shared/theme';

const logger = createLogger('RootLayout');

logger.info('Az alkalmazás elindult', { appEnv: env.EXPO_PUBLIC_APP_ENV });

/**
 * Gyökér elrendezés – minden képernyő ebbe ágyazódik.
 * Később ide kerülnek a globális providerek (téma, nyelv, adatlekérés, DI).
 */
export default function RootLayout() {
  return (
    <ThemeProvider>
      <ThemedStack />
    </ThemeProvider>
  );
}

/** A navigációs „verem” a téma hátterével (különben képernyőváltáskor fehér villanás látszana). */
function ThemedStack() {
  const theme = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.colors.background },
      }}
    />
  );
}
