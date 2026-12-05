import { type Href, SplashScreen, Stack } from 'expo-router';
import { useEffect } from 'react';

import { StartupErrorScreen } from '@/features/onboarding/ui/StartupErrorScreen';
import { useTheme } from '@/shared/theme';

import { type AppGate, useAppGate } from '../application/useAppGate';

/**
 * Az app „kezdőképernyője” a kapuőr állapota szerint. Ha egy képernyő elérhetetlenné válik
 * (pl. belépés vagy kilépés után), vagy valaki egy tiltott képernyőt nyitna meg, ide kerül.
 */
export function homeOf(status: AppGate['status']): Href {
  switch (status) {
    case 'ready':
      return '/';
    case 'twoFactor':
      return '/staff/two-factor';
    case 'staff':
      return '/staff';
    default:
      // loading, onboarding (az error állapotban nincs navigáció, csak a hibaképernyő)
      return '/onboarding';
  }
}

/**
 * A navigáció. A „kapuőr” (useAppGate) alapján dönti el, ki mely képernyőket érheti el:
 * - név nélkül csak az onboardingot (és a Beállításokat);
 * - az anonim felhasználó névvel az app anonim részét;
 * - a munkatárs (host, admin) 2FA előtt csak a 2FA képernyőt, utána a munkatársi részt.
 *
 * Minden `Stack.Protected` a `redirectTo`-val az aktuális kezdőképernyőre visz. Enélkül az
 * Expo Router néha a Beállításokra lépne (azt mindenki elérheti).
 *
 * ⚠️ Ez csak a felületet rendezi. A valódi védelmet a szerver adja (RLS, 2FA a tokenben).
 */
export function AppNavigator() {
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

  const isAnonymousReady = gate.status === 'ready';
  const isStaff = gate.status === 'twoFactor' || gate.status === 'staff';
  const home = homeOf(gate.status);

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
      {/* Anonim, még fiók vagy név nélkül (és induláskor, amíg töltünk) */}
      <Stack.Protected guard={!isAnonymousReady && !isStaff} redirectTo={home}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>

      {/* Anonim, névvel */}
      <Stack.Protected guard={isAnonymousReady} redirectTo={home}>
        <Stack.Screen name="index" />
      </Stack.Protected>

      {/* Munkatárs: jelszóval belépett, a 2FA még hiányzik */}
      <Stack.Protected guard={gate.status === 'twoFactor'} redirectTo={home}>
        <Stack.Screen name="staff/two-factor" />
      </Stack.Protected>

      {/* Munkatárs, 2FA-val */}
      <Stack.Protected guard={gate.status === 'staff'} redirectTo={home}>
        <Stack.Screen name="staff/index" />
      </Stack.Protected>

      {/* Mindenki, aki már bent van (anonim névvel, vagy munkatárs 2FA-val) */}
      <Stack.Protected guard={isAnonymousReady || gate.status === 'staff'} redirectTo={home}>
        <Stack.Screen name="settings/display-name" />
        <Stack.Screen name="design-system" />
      </Stack.Protected>

      {/* A rejtett belépés: csak aki még nem munkatárs */}
      <Stack.Protected guard={!isStaff} redirectTo={home}>
        <Stack.Screen name="staff/login" />
      </Stack.Protected>

      {/* Mindig: a nyelv és a téma már az onboarding előtt is állítható */}
      <Stack.Screen name="settings/index" />
    </Stack>
  );
}
