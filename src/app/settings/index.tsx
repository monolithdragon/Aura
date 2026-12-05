import { Stack, useRouter } from 'expo-router';

import { SettingsScreen } from '@/features/settings/ui/SettingsScreen';
import { useTranslation } from '@/shared/i18n';

/**
 * Útvonal: aura://settings
 * Vékony képernyő: csak a fejlécet állítja be és a navigációt köti be, a tartalom a settings
 * feature-ben van.
 */
export default function SettingsRoute() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <>
      {/* Itt (és csak itt) látszik a fejléc a címmel és a „vissza” nyíllal */}
      <Stack.Screen options={{ headerShown: true, title: t('settings.title') }} />
      <SettingsScreen
        onEditDisplayName={() => router.push('/settings/display-name')}
        // A belépés a Beállítások HELYÉRE kerül (replace): belépés után így nem marad mögötte
        onSecretUnlock={() => router.replace('/staff/login')}
      />
    </>
  );
}
