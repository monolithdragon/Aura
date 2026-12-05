import { Stack } from 'expo-router';

import { StaffLoginScreen } from '@/features/staff/ui/StaffLoginScreen';
import { useTranslation } from '@/shared/i18n';

/**
 * Útvonal: aura://staff/login
 * Rejtett munkatársi belépés (Beállítások → 7 koppintás a verziószámra). Sikeres belépés
 * után a kapuőr magától a 2FA képernyőre visz.
 */
export default function StaffLoginRoute() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: t('staff.login.title') }} />
      <StaffLoginScreen />
    </>
  );
}
