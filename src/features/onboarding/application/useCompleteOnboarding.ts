import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useServices } from '@/core/di/ServiceProvider';
import { AppError } from '@/core/errors/AppError';
import { useSession } from '@/features/auth/application/SessionProvider';
import { profileKeys } from '@/features/profile/application/profileQueries';

/**
 * Az onboarding befejezése: ha még nincs fiók, nyit egy anonimot, majd beállítja a nevet.
 *
 * A fiók csak itt, a „Kezdjük” gombra jön létre, nem már az app első indításakor. Így aki
 * csak belenéz az appba, annak nem marad üres fiókja a szerveren.
 *
 * ⚠️ Új fiókot CSAK kijelentkezett állapotban nyitunk. Ha már van fiók (pl. legutóbb a név
 * foglalt volt), ugyanazt használjuk tovább.
 */
export function useCompleteOnboarding() {
  const { auth, profiles } = useServices();
  const { session } = useSession();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (name: string) => {
      if (session.status === 'signedOut') {
        await auth.signInAnonymously();
      } else if (session.status !== 'signedIn') {
        // Ide elvileg nem juthatunk (az onboarding ilyenkor nem látszik), de ha mégis:
        // inkább hiba, mint egy második fiók
        throw new AppError(
          'NETWORK',
          `Ismeretlen munkamenet (${session.status}), nem nyitunk fiókot.`,
        );
      }
      return profiles.updateDisplayName(name);
    },
    // A frissített profillal az app magától továbblép az onboardingról (lásd useAppGate)
    onSuccess: () => queryClient.invalidateQueries({ queryKey: profileKeys.all }),
  });
}
