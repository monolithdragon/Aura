import { useRouter } from 'expo-router';

import { OnboardingScreen } from '@/features/onboarding/ui/OnboardingScreen';

/**
 * Útvonal: aura://onboarding
 * Csak addig érhető el, amíg nincs fiók vagy név (lásd _layout.tsx). A név mentése után az
 * app magától továbblép a kezdőképernyőre.
 */
export default function OnboardingRoute() {
  const router = useRouter();
  return <OnboardingScreen onOpenSettings={() => router.push('/settings')} />;
}
