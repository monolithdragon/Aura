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

/**
 * A navigációs „verem” a téma színeivel (különben képernyőváltáskor fehér villanás látszana).
 * A fejléc alapból rejtett; a képernyők maguk kapcsolják be (pl. Beállítások).
 */
function ThemedStack() {
  const theme = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.colors.background },
        // A fejléc színei a témából jönnek, így sötét témában is sötét a fejléc
        headerStyle: { backgroundColor: theme.colors.background },
        headerTitleStyle: { color: theme.colors.text },
        // A „vissza” nyíl színe
        headerTintColor: theme.colors.accent,
        // Ne legyen vonal/árnyék a fejléc alatt: a háttérrel egybeolvad
        headerShadowVisible: false,
        // iOS: csak a nyíl látszik, az előző képernyő neve nem
        headerBackButtonDisplayMode: 'minimal',
      }}
    />
  );
}
