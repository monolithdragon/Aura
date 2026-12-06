import type { DashboardSection } from '@/features/admin/ui/DashboardSection';

/** Az admin dashboard „Alkalmazás-beállítások” szekciója (pl. karbantartási mód). */
export const appSettingsSection: DashboardSection = {
  id: 'app-settings',
  href: '/staff/admin/settings',
  icon: '⚙️',
  title: (t) => t('appSettings.title'),
  description: (t) => t('appSettings.description'),
};
