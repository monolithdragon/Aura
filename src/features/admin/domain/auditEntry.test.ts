import type { AuditEntry } from './AdminRepository';
import { auditChanges, auditSubject } from './auditEntry';

/** Egy naplóbejegyzés: alapból egy host kinevezése (anonim → host). */
function makeEntry(overrides: Partial<AuditEntry> = {}): AuditEntry {
  return {
    id: 1,
    createdAt: '2026-12-05T14:30:00Z',
    actorId: null,
    actorName: null,
    table: 'profiles',
    recordId: 'a1b2c3d4-0000-0000-0000-000000000000',
    action: 'UPDATE',
    oldData: { id: 'a1b2c3d4', role: 'anonymous', display_name: 'Napsugár', updated_at: '1' },
    newData: { id: 'a1b2c3d4', role: 'host', display_name: 'Napsugár', updated_at: '2' },
    ...overrides,
  };
}

describe('auditChanges', () => {
  it('módosításnál csak a változott mezőket adja (az időbélyeg nem számít)', () => {
    expect(auditChanges(makeEntry())).toEqual([{ field: 'role', from: 'anonymous', to: 'host' }]);
  });

  it('új sornál minden mező új érték, az azonosító nélkül', () => {
    const entry = makeEntry({
      action: 'INSERT',
      oldData: null,
      newData: { id: 7, name: 'moderátor', created_at: '1' },
    });

    expect(auditChanges(entry)).toEqual([{ field: 'name', from: undefined, to: 'moderátor' }]);
  });

  it('törlésnél minden mező régi érték', () => {
    const entry = makeEntry({ action: 'DELETE', oldData: { name: 'moderátor' }, newData: null });

    expect(auditChanges(entry)).toEqual([{ field: 'name', from: 'moderátor', to: undefined }]);
  });

  it('az összetett értékeket tartalom szerint hasonlítja össze', () => {
    const entry = makeEntry({ oldData: { limits: { max: 5 } }, newData: { limits: { max: 5 } } });

    expect(auditChanges(entry)).toEqual([]);
  });
});

describe('auditSubject', () => {
  it('profilnál a felhasználó neve', () => {
    expect(auditSubject(makeEntry())).toBe('Napsugár');
  });

  it('a 2FA visszaállításánál is a felhasználó neve', () => {
    const entry = makeEntry({
      table: 'mfa_factors',
      oldData: { display_name: 'Napsugár', two_factor: true },
      newData: { display_name: 'Napsugár', two_factor: false },
    });

    expect(auditSubject(entry)).toBe('Napsugár');
    expect(auditChanges(entry)).toEqual([{ field: 'two_factor', from: true, to: false }]);
  });

  it('név nélküli profilnál az azonosító eleje', () => {
    const entry = makeEntry({ oldData: { role: 'anonymous' }, newData: { role: 'host' } });

    expect(auditSubject(entry)).toBe('a1b2c3d4');
  });

  it('az egysoros beállítás-táblánál nincs külön alany', () => {
    expect(auditSubject(makeEntry({ table: 'app_settings', recordId: 'true' }))).toBeNull();
  });

  it('más táblánál a sor azonosítója', () => {
    expect(auditSubject(makeEntry({ table: 'reserved_names', recordId: 'moderátor' }))).toBe(
      'moderátor',
    );
  });
});
