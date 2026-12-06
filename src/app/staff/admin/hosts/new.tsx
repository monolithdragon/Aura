import { Stack, useRouter } from 'expo-router';

import { NewHostScreen } from '@/features/host-management/ui/NewHostScreen';
import { useTranslation } from '@/shared/i18n';

/** Útvonal: aura://staff/admin/hosts/new – új host létrehozása. */
export default function AdminNewHostRoute() {
  const router = useRouter();
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ title: t('hosts.new.title') }} />
      <NewHostScreen onDone={() => router.back()} />
    </>
  );
}
