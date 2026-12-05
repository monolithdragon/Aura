import { SplashScreen, Stack } from 'expo-router';
import { useEffect } from 'react';

import { env } from '@/core/config/env';
import { ServiceProvider, type Services } from '@/core/di/ServiceProvider';
import { createLogger } from '@/core/logger/logger';
import { QueryProvider } from '@/core/query/QueryProvider';
import { SessionProvider } from '@/features/auth/application/SessionProvider';
import { createSupabaseAuthService } from '@/features/auth/data/supabaseAuthService';
import { createSupabaseTwoFactorService } from '@/features/auth/data/supabaseTwoFactorService';
import { useAppGate } from '@/features/onboarding/application/useAppGate';
import { StartupErrorScreen } from '@/features/onboarding/ui/StartupErrorScreen';
import { createSupabaseProfileRepository } from '@/features/profile/data/supabaseProfileRepository';
import { supabase } from '@/infrastructure/supabase/client';
import { logSupabaseDiagnostics } from '@/infrastructure/supabase/devDiagnostics';
import { I18nProvider } from '@/shared/i18n';
import { ThemeProvider, useTheme } from '@/shared/theme';

const logger = createLogger('RootLayout');

logger.info('Az alkalmazás elindult', { appEnv: env.EXPO_PUBLIC_APP_ENV });

// Az indítóképernyő (splash) addig marad, amíg ki nem derül, mit kell mutatni (lásd RootNavigator).
// Így nem villan fel az onboarding annak, aki már be van jelentkezve.
void SplashScreen.preventAutoHideAsync();

// Fejlesztés közben induláskor ellenőrizzük a backend-kapcsolatot (az eredmény a terminálban látszik)
if (__DEV__) {
  void logSupabaseDiagnostics();
}

/**
 * Kompozíciós gyökér: itt dől el, melyik interfész mögött melyik megvalósítás dolgozik.
 * Az app a Supabase-t használja, a tesztek ugyanezeket az interfészeket memóriában működő
 * „ál” változatokkal kapják meg (test-utils/fakeServices.ts).
 */
const services: Services = {
  auth: createSupabaseAuthService(supabase),
  twoFactor: createSupabaseTwoFactorService(supabase),
  profiles: createSupabaseProfileRepository(supabase),
};

/**
 * Gyökér elrendezés – minden képernyő ebbe ágyazódik.
 * Itt vannak a globális providerek: nyelv, téma, adatlekérés, szolgáltatások, munkamenet.
 */
export default function RootLayout() {
  return (
    <I18nProvider>
      <ThemeProvider>
        <QueryProvider>
          <ServiceProvider services={services}>
            <SessionProvider>
              <RootNavigator />
            </SessionProvider>
          </ServiceProvider>
        </QueryProvider>
      </ThemeProvider>
    </I18nProvider>
  );
}

/**
 * A navigáció. A „kapuőr” (useAppGate) alapján dönti el, mely képernyők érhetők el:
 * - név nélkül csak az onboarding (és a Beállítások),
 * - névvel minden más, az onboarding viszont már nem.
 * Ha egy képernyő elérhetetlenné válik, az Expo Router magától továbblép.
 *
 * ⚠️ Ez csak a felületet rendezi. A valódi védelmet a szerver adja (RLS, 6. feladat).
 */
function RootNavigator() {
  const theme = useTheme();
  const gate = useAppGate();

  useEffect(() => {
    if (gate.status !== 'loading') {
      SplashScreen.hide();
    }
  }, [gate.status]);

  if (gate.status === 'error') {
    return <StartupErrorScreen onRetry={gate.retry} />;
  }

  const onboarded = gate.status === 'ready';

  return (
    <Stack
      screenOptions={{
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
      }}
    >
      {/* Csak fiók és név nélkül */}
      <Stack.Protected guard={!onboarded}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>

      {/* Csak névvel */}
      <Stack.Protected guard={onboarded}>
        <Stack.Screen name="index" />
        <Stack.Screen name="settings/display-name" />
        <Stack.Screen name="design-system" />
      </Stack.Protected>

      {/* Mindig: a nyelv és a téma már az onboarding előtt is állítható */}
      <Stack.Screen name="settings/index" />
    </Stack>
  );
}
