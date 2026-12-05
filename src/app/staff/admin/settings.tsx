import { Stack } from 'expo-router';

import { AppSettingsScreen } from '@/features/app-settings/ui/AppSettingsScreen';
import { useTranslation } from '@/shared/i18n';

/** Útvonal: aura://staff/admin/settings – az „Alkalmazás-beállítások” szekció. */
export default function AdminSettingsRoute() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ title: t('appSettings.title') }} />
      <AppSettingsScreen />
    </>
  );
}
