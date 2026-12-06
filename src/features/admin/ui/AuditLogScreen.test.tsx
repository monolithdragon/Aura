import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import type { AuditEntry } from '@/features/admin/domain/AdminRepository';
import { createFakeServices, makeAuditEntry, makeProfile } from '@/test-utils/fakeServices';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { AuditLogScreen } from './AuditLogScreen';

/** Egy admin 2FA-val, és a megadott napló. */
function adminServices(auditLog: AuditEntry[]) {
  return createFakeServices({
    signedInAs: makeProfile({ id: 'admin-1', role: 'admin', displayName: 'Hajnal' }),
    aal: 'aal2',
    auditLog,
  });
}

describe('AuditLogScreen', () => {
  it('olvashatóan írja le, mi változott, és ki módosította', async () => {
    const services = adminServices([
      // Valaki SQL-ből hosttá tette Napsugarat
      makeAuditEntry({ id: 1 }),
      // Az admin bekapcsolta a karbantartási módot
      makeAuditEntry({
        id: 2,
        actorId: 'admin-1',
        actorName: 'Hajnal',
        table: 'app_settings',
        recordId: 'true',
        oldData: { id: true, maintenance_mode: false, updated_at: '1' },
        newData: { id: true, maintenance_mode: true, updated_at: '2' },
      }),
    ]);

    await renderWithProviders(<AuditLogScreen />, { services });

    expect(await screen.findByText('Profil: Napsugár')).toBeTruthy();
    expect(screen.getByText('Szerepkör: anonim → host')).toBeTruthy();
    expect(screen.getByText(/az adatbázisból \(pl\. Studio\)$/)).toBeTruthy();

    expect(screen.getByText('Alkalmazás-beállítások')).toBeTruthy();
    expect(screen.getByText('Karbantartási mód: nem → igen')).toBeTruthy();
    expect(screen.getByText(/ · Hajnal$/)).toBeTruthy();
  });

  it('a host-műveleteket is olvashatóan mutatja (9b. feladat)', async () => {
    const services = adminServices([
      // Az admin visszaállította Napsugár 2FA-ját
      makeAuditEntry({
        id: 1,
        actorId: 'admin-1',
        actorName: 'Hajnal',
        table: 'mfa_factors',
        oldData: { display_name: 'Napsugár', two_factor: true },
        newData: { display_name: 'Napsugár', two_factor: false },
      }),
      // Az admin letiltotta
      makeAuditEntry({
        id: 2,
        actorId: 'admin-1',
        actorName: 'Hajnal',
        oldData: { id: 'host-1', role: 'host', display_name: 'Napsugár', is_active: true },
        newData: { id: 'host-1', role: 'host', display_name: 'Napsugár', is_active: false },
      }),
    ]);

    await renderWithProviders(<AuditLogScreen />, { services });

    expect(await screen.findByText('Kétlépcsős azonosítás: Napsugár')).toBeTruthy();
    expect(screen.getByText('2FA beállítva: igen → nem')).toBeTruthy();
    expect(screen.getByText('Profil: Napsugár')).toBeTruthy();
    expect(screen.getByText('Aktív: igen → nem')).toBeTruthy();
  });

  it('üres naplónál ezt is megírja', async () => {
    await renderWithProviders(<AuditLogScreen />, { services: adminServices([]) });

    expect(await screen.findByText('Még nincs bejegyzés a naplóban.')).toBeTruthy();
  });

  it('a lista végén betölti a régebbi bejegyzéseket', async () => {
    const services = adminServices(
      Array.from({ length: 35 }, (_, index) =>
        makeAuditEntry({
          id: index + 1,
          recordId: `user-${index + 1}`,
          oldData: { role: 'anonymous', display_name: `Felhasználó ${index + 1}` },
          newData: { role: 'host', display_name: `Felhasználó ${index + 1}` },
        }),
      ),
    );
    await renderWithProviders(<AuditLogScreen />, { services });
    await screen.findByText('Profil: Felhasználó 35');

    // A görgetés végét „játsszuk el”: a lista szól, hogy közel a vége
    await fireEvent(screen.getByTestId('audit-log'), 'endReached');

    await waitFor(() => {
      expect(services.admin.getAuditLog).toHaveBeenLastCalledWith(6);
    });
    expect(await screen.findByText('Nincs több bejegyzés.')).toBeTruthy();
  });
});
