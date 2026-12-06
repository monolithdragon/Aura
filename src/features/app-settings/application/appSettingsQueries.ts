import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useServices } from '@/core/di/ServiceProvider';
import { useSession } from '@/features/auth/application/SessionProvider';

import type { AppSettingsChange } from '../domain/AppSettings';

/** Karbantartás alatt ilyen gyakran nézi meg az app, véget ért-e (ezredmásodperc). */
export const MAINTENANCE_CHECK_INTERVAL_MS = 30_000;

/** A beállítások kulcsa a gyorsítótárban. Egy sor van, ezért egy kulcs is elég. */
export const appSettingsKeys = {
  current: ['appSettings'] as const,
};

/**
 * Az app beállításai (pl. a karbantartási mód). Csak bejelentkezve kérdezi le: az adatbázis
 * csak a bejelentkezett felhasználónak engedi olvasni.
 *
 * Hibánál nem próbálja újra magától (mint a profil): induláskor a kapuőr ettől is függ.
 * Karbantartás alatt félpercenként újra lekéri, így a karbantartás végén az app magától
 * visszaáll.
 */
export function useAppSettings() {
  const { appSettings } = useServices();
  const { session } = useSession();
  const signedIn = session.status === 'signedIn';

  return useQuery({
    queryKey: appSettingsKeys.current,
    queryFn: signedIn ? () => appSettings.get() : skipToken,
    retry: false,
    refetchInterval: (query) =>
      query.state.data?.maintenanceMode ? MAINTENANCE_CHECK_INTERVAL_MS : false,
  });
}

/**
 * A beállítások módosítása (csak admin, 2FA-val). Siker után a gyorsítótárba a szerver
 * válasza kerül, így mindenhol azonnal az új érték látszik.
 */
export function useUpdateAppSettings() {
  const { appSettings } = useServices();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (change: AppSettingsChange) => appSettings.update(change),
    onSuccess: (settings) => {
      queryClient.setQueryData(appSettingsKeys.current, settings);
    },
  });
}
