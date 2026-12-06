import { Stack, useRouter } from 'expo-router';

import { HostsScreen } from '@/features/host-management/ui/HostsScreen';
import { useTranslation } from '@/shared/i18n';

/** Útvonal: aura://staff/admin/hosts – a „Hostok” szekció. */
export default function AdminHostsRoute() {
  const router = useRouter();
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ title: t('hosts.title') }} />
      <HostsScreen onAddHost={() => router.push('/staff/admin/hosts/new')} />
    </>
  );
}
