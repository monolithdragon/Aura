import { useRouter } from 'expo-router';

import { HostDirectoryScreen } from '@/features/host-directory/ui/HostDirectoryScreen';

/**
 * Útvonal: aura://
 * Az anonim felhasználó kezdőképernyője: a hostlista (lásd AppNavigator).
 */
export default function HomeRoute() {
  const router = useRouter();
  return (
    <HostDirectoryScreen
      onOpenHost={(id) => router.push({ pathname: '/hosts/[id]', params: { id } })}
      onOpenSettings={() => router.push('/settings')}
      onOpenDesignSystem={() => router.push('/design-system')}
    />
  );
}
