import { Stack } from 'expo-router';

import { TwoFactorScreen } from '@/features/staff/ui/TwoFactorScreen';
import { useTranslation } from '@/shared/i18n';

/**
 * Útvonal: aura://staff/two-factor
 * A munkatárs jelszóval már bent van, de a 2FA még hiányzik: beállítás vagy a kód kérése.
 */
export default function TwoFactorRoute() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: t('staff.twoFactor.title') }} />
      <TwoFactorScreen />
    </>
  );
}
