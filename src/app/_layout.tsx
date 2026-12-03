import { Stack } from 'expo-router';

import { env } from '@/core/config/env';
import { createLogger } from '@/core/logger/logger';
import { I18nProvider } from '@/shared/i18n';
import { ThemeProvider, useTheme } from '@/shared/theme';

const logger = createLogger('RootLayout');

logger.info('Az alkalmazás elindult', { appEnv: env.EXPO_PUBLIC_APP_ENV });

/**
 * Gyökér elrendezés – minden képernyő ebbe ágyazódik.
 * Itt vannak a globális providerek: nyelv, téma (később: adatlekérés, DI).
 */
export default function RootLayout() {
  return (
    <I18nProvider>
      <ThemeProvider>
        <ThemedStack />
      </ThemeProvider>
    </I18nProvider>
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
