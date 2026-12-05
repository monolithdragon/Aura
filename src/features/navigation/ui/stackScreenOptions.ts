import type { NativeStackNavigationOptions } from 'expo-router';

import { useTheme } from '@/shared/theme';

/**
 * A navigáció (Stack) közös beállításai: a háttér és a fejléc a téma színeit kapja.
 * Az app fő navigációja (AppNavigator) és az admin dashboardé (AdminNavigator) is ezt
 * használja, így mindenhol egyforma.
 */
export function useStackScreenOptions(): NativeStackNavigationOptions {
  const theme = useTheme();
  return {
    headerShown: false,
    // A téma színei: így képernyőváltáskor nem villan fehéren a sötét téma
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
  };
}
