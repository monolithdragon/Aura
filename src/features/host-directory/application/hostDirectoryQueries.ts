import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useServices } from '@/core/di/ServiceProvider';

import type { HostProfile } from '../domain/HostDirectory';

/** A hostlista lekérdezéseinek kulcsai a gyorsítótárban. */
export const hostDirectoryKeys = {
  all: ['hostDirectory'] as const,
  list: () => ['hostDirectory', 'list'] as const,
  detail: (hostId: string) => ['hostDirectory', 'detail', hostId] as const,
};

/** Az aktív hostok listája (név szerint). */
export function useHostDirectory() {
  const { hostDirectory } = useServices();
  return useQuery({
    queryKey: hostDirectoryKeys.list(),
    queryFn: () => hostDirectory.listHosts(),
  });
}

/**
 * Egy host profilja. Amíg a szerver válaszol, a hostlistából már ismert adatait mutatja
 * (`placeholderData`), így a profil a listából koppintva azonnal megjelenik.
 *
 * A `data` értéke: `undefined` = még nem tudjuk, `null` = nincs ilyen aktív host.
 */
export function useHostProfile(hostId: string) {
  const { hostDirectory } = useServices();
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: hostDirectoryKeys.detail(hostId),
    queryFn: () => hostDirectory.getHost(hostId),
    placeholderData: () =>
      queryClient
        .getQueryData<HostProfile[]>(hostDirectoryKeys.list())
        ?.find((host) => host.id === hostId),
  });
}
