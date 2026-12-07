import { type Href, SplashScreen, Stack } from 'expo-router';
import { useEffect } from 'react';

import { StartupErrorScreen } from '@/features/onboarding/ui/StartupErrorScreen';

import { type AppGate, useAppGate } from '../application/useAppGate';
import { useStackScreenOptions } from './stackScreenOptions';

/**
 * Az app „kezdőképernyője” a kapuőr állapota szerint. Ha egy képernyő elérhetetlenné válik
 * (pl. belépés vagy kilépés után), vagy valaki egy tiltott képernyőt nyitna meg, ide kerül.
 */
export function homeOf(status: AppGate['status']): Href {
  switch (status) {
    case 'ready':
      return '/';
    case 'maintenance':
      return '/maintenance';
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
 * - az anonim felhasználó névvel az app anonim részét, karbantartás alatt csak a
 *   „Karbantartás” képernyőt;
 * - a munkatárs (host, admin) 2FA előtt csak a 2FA képernyőt, utána a munkatársi részt;
 * - az admin dashboardot (`staff/admin`) csak az admin, 2FA után.
 *
 * Minden `Stack.Protected` a `redirectTo`-val az aktuális kezdőképernyőre visz. Enélkül az
 * Expo Router néha a Beállításokra lépne (azt mindenki elérheti).
 *
 * ⚠️ Ez csak a felületet rendezi. A valódi védelmet a szerver adja (RLS, 2FA a tokenben).
 */
export function AppNavigator() {
  const screenOptions = useStackScreenOptions();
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
  const isAdmin = gate.status === 'staff' && gate.role === 'admin';
  const home = homeOf(gate.status);

  return (
    <Stack screenOptions={screenOptions}>
      {/* Anonim, még fiók vagy név nélkül (és induláskor, amíg töltünk) */}
      <Stack.Protected
        guard={gate.status === 'loading' || gate.status === 'onboarding'}
        redirectTo={home}
      >
        <Stack.Screen name="onboarding" />
      </Stack.Protected>

      {/* Anonim, névvel: a hostlista és a hostok profilja */}
      <Stack.Protected guard={isAnonymousReady} redirectTo={home}>
        <Stack.Screen name="index" />
        <Stack.Screen name="hosts/[id]" />
      </Stack.Protected>

      {/* Anonim, karbantartás alatt */}
      <Stack.Protected guard={gate.status === 'maintenance'} redirectTo={home}>
        <Stack.Screen name="maintenance" />
      </Stack.Protected>

      {/* Munkatárs: jelszóval belépett, a 2FA még hiányzik */}
      <Stack.Protected guard={gate.status === 'twoFactor'} redirectTo={home}>
        <Stack.Screen name="staff/two-factor" />
      </Stack.Protected>

      {/* Munkatárs, 2FA-val */}
      <Stack.Protected guard={gate.status === 'staff'} redirectTo={home}>
        <Stack.Screen name="staff/index" />
        <Stack.Screen name="staff/bio" />
      </Stack.Protected>

      {/* Az admin dashboard: a teljes staff/admin mappa (saját navigációval, lásd AdminNavigator) */}
      <Stack.Protected guard={isAdmin} redirectTo={home}>
        <Stack.Screen name="staff/admin" />
      </Stack.Protected>

      {/* Mindenki, aki már bent van (anonim névvel, vagy munkatárs 2FA-val). A beszélgetést a
          szerver csak a tagjainak adja ki (a hostok a 11. feladattól innen válaszolnak). */}
      <Stack.Protected guard={isAnonymousReady || gate.status === 'staff'} redirectTo={home}>
        <Stack.Screen name="chat/[id]" />
        <Stack.Screen name="settings/display-name" />
        <Stack.Screen name="design-system" />
      </Stack.Protected>

      {/* A rejtett belépés: csak aki még nem munkatárs (karbantartás alatt is) */}
      <Stack.Protected guard={!isStaff} redirectTo={home}>
        <Stack.Screen name="staff/login" />
      </Stack.Protected>

      {/* Mindig: a nyelv és a téma már az onboarding előtt is állítható */}
      <Stack.Screen name="settings/index" />
    </Stack>
  );
}
