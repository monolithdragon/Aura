import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { useServices } from '@/core/di/ServiceProvider';

import { AUDIT_LOG_PAGE_SIZE } from '../domain/AdminRepository';

/** Az admin dashboard lekérdezéseinek kulcsai a gyorsítótárban. */
export const adminKeys = {
  all: ['admin'] as const,
  overview: () => ['admin', 'overview'] as const,
  auditLog: () => ['admin', 'auditLog'] as const,
};

/**
 * Az „Áttekintés” számai. A `staleTime: 0` miatt a képernyő minden megnyitásakor frissül
 * (közben a legutóbbi számok látszanak): az admin mindig a friss állapotot lássa.
 */
export function useAdminOverview() {
  const { admin } = useServices();
  return useQuery({
    queryKey: adminKeys.overview(),
    queryFn: () => admin.getOverview(),
    staleTime: 0,
  });
}

/**
 * A napló, oldalanként („végtelen” lista). Az első oldal a legújabb bejegyzésekkel jön,
 * a `fetchNextPage()` a következő (régebbi) oldalt tölti be, amíg a `hasNextPage` igaz.
 *
 * A következő oldal kurzora az előző oldal utolsó bejegyzésének azonosítója. Ha egy oldal
 * nem telt meg, a naplónak vége.
 */
export function useAuditLog() {
  const { admin } = useServices();
  return useInfiniteQuery({
    queryKey: adminKeys.auditLog(),
    queryFn: ({ pageParam }) => admin.getAuditLog(pageParam),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (lastPage) =>
      lastPage.length < AUDIT_LOG_PAGE_SIZE ? undefined : lastPage.at(-1)?.id,
    staleTime: 0,
  });
}
