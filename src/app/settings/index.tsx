import { Stack } from 'expo-router';

import { SettingsScreen } from '@/features/settings/ui/SettingsScreen';
import { useTranslation } from '@/shared/i18n';

/**
 * Útvonal: aura://settings
 * Vékony képernyő: csak a fejlécet állítja be, a tartalom a settings feature-ben van.
 */
export default function SettingsRoute() {
  const { t } = useTranslation();
  return (
    <>
      {/* Itt (és csak itt) látszik a fejléc a címmel és a „vissza” nyíllal */}
      <Stack.Screen options={{ headerShown: true, title: t('settings.title') }} />
      <SettingsScreen />
    </>
  );
}
