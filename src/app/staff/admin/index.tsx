import { Stack, useRouter } from 'expo-router';

import { auditLogSection, overviewSection } from '@/features/admin/ui/adminSections';
import { AdminDashboardScreen } from '@/features/admin/ui/AdminDashboardScreen';
import type { DashboardSection } from '@/features/admin/ui/DashboardSection';
import { appSettingsSection } from '@/features/app-settings/ui/appSettingsSection';
import { hostsSection } from '@/features/host-management/ui/hostsSection';
import { useTranslation } from '@/shared/i18n';

/**
 * A dashboard szekciói, ebben a sorrendben (Registry minta). Új szekció: a feature leírja a
 * sajátját (DashboardSection), kap egy útvonalat ebben a mappában, és bekerül ide egy sorral.
 */
const SECTIONS: readonly DashboardSection[] = [
  overviewSection,
  hostsSection,
  appSettingsSection,
  auditLogSection,
];

/**
 * Útvonal: aura://staff/admin
 * Az admin dashboard kezdőképernyője: a szekciók listája.
 */
export default function AdminDashboardRoute() {
  const router = useRouter();
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ title: t('admin.dashboard.title') }} />
      <AdminDashboardScreen
        sections={SECTIONS}
        onOpenSection={(section) => router.push(section.href)}
      />
    </>
  );
}
