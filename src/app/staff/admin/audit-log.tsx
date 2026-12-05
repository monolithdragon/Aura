import { Stack } from 'expo-router';

import { AuditLogScreen } from '@/features/admin/ui/AuditLogScreen';
import { useTranslation } from '@/shared/i18n';

/** Útvonal: aura://staff/admin/audit-log – a „Napló” szekció. */
export default function AdminAuditLogRoute() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ title: t('admin.auditLog.title') }} />
      <AuditLogScreen />
    </>
  );
}
