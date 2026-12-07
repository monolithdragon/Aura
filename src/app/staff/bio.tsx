import { Stack, useRouter } from 'expo-router';

import { EditBioScreen } from '@/features/profile/ui/EditBioScreen';
import { useTranslation } from '@/shared/i18n';

/**
 * Útvonal: aura://staff/bio
 * A munkatárs bemutatkozása (csak 2FA után, lásd AppNavigator). Mentés után visszalép.
 */
export default function EditBioRoute() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: t('profile.bio.title') }} />
      <EditBioScreen onDone={() => router.back()} />
    </>
  );
}
