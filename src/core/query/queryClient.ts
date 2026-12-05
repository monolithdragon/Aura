import { QueryClient } from '@tanstack/react-query';

import { AppError } from '@/core/errors/AppError';

/** Hálózati hiba után legfeljebb ennyiszer próbálunk újra egy lekérdezést. */
const MAX_RETRIES = 2;

/** Ennyi ideig (ms) „friss” egy lekért adat: addig nem kérjük le újra. */
const STALE_TIME_MS = 60_000;

/**
 * Érdemes-e újrapróbálni egy sikertelen lekérdezést? Csak hálózati hibánál: egy
 * jogosultsági vagy „nincs ilyen” hiba újrapróbálva is ugyanaz maradna.
 *
 * @param failureCount Hányszor próbáltuk már újra (az első hibánál 0).
 */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  return failureCount < MAX_RETRIES && error instanceof AppError && error.code === 'NETWORK';
}

/**
 * Az app TanStack Query kliense: a szerverről érkezett adatok gyorsítótára (cache).
 * Egy adatot több képernyő is használhat, mégis csak egyszer kérjük le.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: STALE_TIME_MS,
        retry: shouldRetry,
      },
      mutations: {
        // Egy módosítást (pl. névváltoztatás) soha nem ismétlünk meg magától
        retry: false,
      },
    },
  });
}
