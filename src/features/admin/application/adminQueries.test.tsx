import { act, waitFor } from '@testing-library/react-native';

import { createFakeServices, makeAuditEntry, makeProfile } from '@/test-utils/fakeServices';
import { renderHookWithProviders } from '@/test-utils/renderWithProviders';

import { useAuditLog } from './adminQueries';

/** Egy admin 2FA-val, és a napló a megadott számú bejegyzéssel (1-től `count`-ig). */
function adminWithLog(count: number) {
  return createFakeServices({
    signedInAs: makeProfile({ id: 'admin-1', role: 'admin', displayName: 'Hajnal' }),
    aal: 'aal2',
    auditLog: Array.from({ length: count }, (_, index) => makeAuditEntry({ id: index + 1 })),
  });
}

describe('useAuditLog', () => {
  it('oldalanként tölt: a következő oldal az előző utolsó bejegyzése előtt folytatódik', async () => {
    const services = adminWithLog(45);
    const { result } = await renderHookWithProviders(() => useAuditLog(), { services });
    await waitFor(() => {
      expect(result.current.data?.pages).toHaveLength(1);
    });
    // Az első oldal: a legújabb 30 bejegyzés (45 … 16)
    expect(result.current.data?.pages[0]?.[0]?.id).toBe(45);
    expect(result.current.hasNextPage).toBe(true);

    await act(() => result.current.fetchNextPage());

    // A második oldal a 15-östől folytatódik, és mivel nem telt meg, a naplónak vége
    await waitFor(() => {
      expect(result.current.data?.pages).toHaveLength(2);
    });
    expect(services.admin.getAuditLog).toHaveBeenLastCalledWith(16);
    expect(result.current.data?.pages[1]?.map((entry) => entry.id)).toEqual(
      Array.from({ length: 15 }, (_, index) => 15 - index),
    );
    expect(result.current.hasNextPage).toBe(false);
  });

  it('ha az első oldal sem telik meg, nincs következő oldal', async () => {
    const { result } = await renderHookWithProviders(() => useAuditLog(), {
      services: adminWithLog(3),
    });

    await waitFor(() => {
      expect(result.current.data?.pages[0]).toHaveLength(3);
    });
    expect(result.current.hasNextPage).toBe(false);
  });
});
