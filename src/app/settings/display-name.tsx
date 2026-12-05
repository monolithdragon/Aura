import { Stack, useRouter } from 'expo-router';

import { ChangeDisplayNameScreen } from '@/features/profile/ui/ChangeDisplayNameScreen';
import { useTranslation } from '@/shared/i18n';

/**
 * Útvonal: aura://settings/display-name
 * Névváltoztatás. Mentés után visszalép a Beállításokra.
 */
export default function DisplayNameRoute() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: t('profile.displayName.label') }} />
      <ChangeDisplayNameScreen onDone={() => router.back()} />
    </>
  );
}
