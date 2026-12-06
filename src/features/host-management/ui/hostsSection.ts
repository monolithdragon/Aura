import type { DashboardSection } from '@/features/admin/ui/DashboardSection';

/** Az admin dashboard „Hostok” szekciója: új host, letiltás, a 2FA visszaállítása. */
export const hostsSection: DashboardSection = {
  id: 'hosts',
  href: '/staff/admin/hosts',
  icon: '👥',
  title: (t) => t('hosts.title'),
  description: (t) => t('hosts.description'),
};
