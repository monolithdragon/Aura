import { useRouter } from 'expo-router';

import { StaffHomeScreen } from '@/features/staff/ui/StaffHomeScreen';

/**
 * Útvonal: aura://staff
 * A munkatársak kezdőképernyője (csak 2FA után érhető el, lásd AppNavigator).
 */
export default function StaffHomeRoute() {
  const router = useRouter();
  return (
    <StaffHomeScreen
      onOpenSettings={() => router.push('/settings')}
      onOpenDashboard={() => router.push('/staff/admin')}
      onEditBio={() => router.push('/staff/bio')}
    />
  );
}
