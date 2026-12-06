import { useRouter } from 'expo-router';

import { MaintenanceScreen } from '@/features/app-settings/ui/MaintenanceScreen';

/**
 * Útvonal: aura://maintenance
 * Karbantartás alatt az anonim felhasználók ezt látják (lásd AppNavigator).
 */
export default function MaintenanceRoute() {
  const router = useRouter();
  return <MaintenanceScreen onOpenSettings={() => router.push('/settings')} />;
}
