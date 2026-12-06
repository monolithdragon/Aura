import { Stack } from 'expo-router';

import { OverviewScreen } from '@/features/admin/ui/OverviewScreen';
import { useTranslation } from '@/shared/i18n';

/** Útvonal: aura://staff/admin/overview – az „Áttekintés” szekció. */
export default function AdminOverviewRoute() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ title: t('admin.overview.title') }} />
      <OverviewScreen />
    </>
  );
}
