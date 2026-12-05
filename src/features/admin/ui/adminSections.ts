import type { DashboardSection } from './DashboardSection';

/** Az „Áttekintés” szekció: összesített számok. */
export const overviewSection: DashboardSection = {
  id: 'overview',
  href: '/staff/admin/overview',
  icon: '📊',
  title: (t) => t('admin.overview.title'),
  description: (t) => t('admin.overview.description'),
};

/** A „Napló” szekció: ki, mit, mikor módosított. */
export const auditLogSection: DashboardSection = {
  id: 'audit-log',
  href: '/staff/admin/audit-log',
  icon: '📜',
  title: (t) => t('admin.auditLog.title'),
  description: (t) => t('admin.auditLog.description'),
};
