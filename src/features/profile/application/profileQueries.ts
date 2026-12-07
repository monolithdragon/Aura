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
 *
 * Hiba esetén NEM próbálja újra magától: induláskor ettől függ, mit mutat az app, és a
 * hibaképernyőnek gyorsan meg kell jelennie (az újrapróbálást a felhasználó indítja).
 */
export function useMyProfile() {
  const { profiles } = useServices();
  const { session } = useSession();
  const userId = session.status === 'signedIn' ? session.userId : null;

  return useQuery({
    queryKey: profileKeys.detail(userId),
    // skipToken: amíg nincs felhasználó, a lekérdezés „szünetel”
    queryFn: userId ? () => profiles.getProfile(userId) : skipToken,
    retry: false,
  });
}

/**
 * Egy felhasználó profilja (pl. a beszélgetőtársé). Csak azt kapja meg, akit a bejelentkezett
 * felhasználó láthat (a szerver dönti el). `null`, ha nincs ilyen, vagy nem láthatja.
 */
export function useProfile(userId: string | null) {
  const { profiles } = useServices();
  return useQuery({
    queryKey: profileKeys.detail(userId),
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

/**
 * A munkatárs bemutatkozásának mentése (a hostlistában látszik). Siker után újra lekéri a
 * profilt, és csak utána tér vissza (mint a névváltoztatás).
 */
export function useUpdateBio() {
  const { profiles } = useServices();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (bio: string) => profiles.updateBio(bio),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: profileKeys.all }),
  });
}
