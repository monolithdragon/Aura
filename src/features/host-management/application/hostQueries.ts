import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useServices } from '@/core/di/ServiceProvider';
import { adminKeys } from '@/features/admin/application/adminQueries';

import type { NewHost } from '../domain/HostManagement';

/** A hostok lekérdezéseinek kulcsai a gyorsítótárban. */
export const hostKeys = {
  all: ['hosts'] as const,
  list: () => ['hosts', 'list'] as const,
};

/**
 * A hostok listája. A `staleTime: 0` miatt a képernyő minden megnyitásakor frissül (közben a
 * legutóbbi lista látszik): pl. ha egy host közben beállította a 2FA-ját.
 */
export function useHosts() {
  const { hosts } = useServices();
  return useQuery({
    queryKey: hostKeys.list(),
    queryFn: () => hosts.listHosts(),
    staleTime: 0,
  });
}

/**
 * Egy host-művelet után a hostok listája és az Áttekintés számai elavulnak: újratöltjük őket.
 * A művelet addig „folyamatban” marad, amíg az új lista meg nem jön, így a gombok nem
 * nyomhatók újra a régi állapotra.
 *
 * Hiba után is frissítünk (`onSettled`): ha pl. a hálózat a válasz előtt szakadt meg, a művelet
 * a szerveren mégis megtörténhetett.
 */
function useRefreshHosts() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: hostKeys.all }),
      queryClient.invalidateQueries({ queryKey: adminKeys.overview() }),
    ]);
}

/** Új host létrehozása (az admin-create-host Edge Function). Az új host azonosítóját adja. */
export function useCreateHost() {
  const { hosts } = useServices();
  const refresh = useRefreshHosts();
  return useMutation({
    mutationFn: (host: NewHost) => hosts.createHost(host),
    onSettled: refresh,
  });
}

/** Host letiltása (minden eszközén kijelentkezik) vagy újraaktiválása. */
export function useSetHostActive() {
  const { hosts } = useServices();
  const refresh = useRefreshHosts();
  return useMutation({
    mutationFn: ({ hostId, active }: { hostId: string; active: boolean }) =>
      hosts.setActive(hostId, active),
    onSettled: refresh,
  });
}

/** A 2FA visszaállítása (a host minden eszközén kijelentkezik). A host azonosítóját kéri. */
export function useResetHostTwoFactor() {
  const { hosts } = useServices();
  const refresh = useRefreshHosts();
  return useMutation({
    mutationFn: (hostId: string) => hosts.resetTwoFactor(hostId),
    onSettled: refresh,
  });
}
