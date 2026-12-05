import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useServices } from '@/core/di/ServiceProvider';
import { useSession } from '@/features/auth/application/SessionProvider';

/**
 * A profil-lekérdezések kulcsai a TanStack Query gyorsítótárában. A kulcs azonosítja az
 * adatot: ugyanazzal a kulccsal két képernyő is ugyanazt a (csak egyszer lekért) adatot kapja.
 */
export const profileKeys = {
  all: ['profile'] as const,
  detail: (userId: string | null) => ['profile', userId] as const,
};

/**
 * A bejelentkezett felhasználó profilja. Amíg nincs bejelentkezve, nem kérdez le semmit.
 *
 * A `data` értéke: `undefined` = még nem tudjuk, `null` = nincs ilyen profil, egyébként a profil.
 */
export function useMyProfile() {
  const { profiles } = useServices();
  const { session } = useSession();
  const userId = session.status === 'signedIn' ? session.userId : null;

  return useQuery({
    queryKey: profileKeys.detail(userId),
    // skipToken: amíg nincs felhasználó, a lekérdezés „szünetel”
    queryFn: userId ? () => profiles.getProfile(userId) : skipToken,
  });
}

/**
 * Névváltoztatás. Siker után újra lekéri a profilt, így mindenhol az új név látszik.
 * A `mutateAsync` csak akkor tér vissza, amikor az új profil is megérkezett.
 */
export function useUpdateDisplayName() {
  const { profiles } = useServices();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (name: string) => profiles.updateDisplayName(name),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: profileKeys.all }),
  });
}
