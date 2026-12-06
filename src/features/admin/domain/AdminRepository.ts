/**
 * Az admin dashboard „Áttekintés” számai. Csak összesítések: személyes adat és üzenet
 * nincs bennük.
 */
export type AdminOverview = {
  activeHosts: number;
  inactiveHosts: number;
  /** Az összes anonim felhasználó */
  anonymousUsers: number;
  /** Ebből azok, akik már nevet is választottak (befejezték az onboardingot) */
  namedAnonymousUsers: number;
  /** Ebből az elmúlt 7 napban regisztráltak */
  newAnonymousUsers7d: number;
};

/** Milyen módosítás történt (a Postgres nevei). */
export type AuditAction = 'INSERT' | 'UPDATE' | 'DELETE';

/** Egy naplóbejegyzés: ki, mit, mikor módosított (régi → új érték). */
export type AuditEntry = {
  id: number;
  /** Mikor (ISO formátumú időpont) */
  createdAt: string;
  /** Ki módosított. `null`, ha nem felhasználó (pl. a Studio SQL-szerkesztője) */
  actorId: string | null;
  /** A módosító mostani neve, ha van */
  actorName: string | null;
  /** Melyik táblában (pl. `profiles`, `app_settings`) */
  table: string;
  /** A módosított sor azonosítója */
  recordId: string | null;
  action: AuditAction;
  /** A sor a módosítás előtt (új sornál `null`) */
  oldData: Record<string, unknown> | null;
  /** A sor a módosítás után (törlésnél `null`) */
  newData: Record<string, unknown> | null;
};

/** Ennyi bejegyzés jön egyszerre a naplóból (egy „oldal”). */
export const AUDIT_LOG_PAGE_SIZE = 30;

/**
 * Az admin dashboard adatai. Csak adminnak, 2FA után: mást a szerver elutasít
 * (`AppError('FORBIDDEN')`). A megvalósítás a data rétegben van.
 */
export interface AdminRepository {
  getOverview(): Promise<AdminOverview>;
  /**
   * Egy oldal a naplóból, a legújabb bejegyzés elöl.
   * @param beforeId az előző oldal utolsó (legrégebbi) bejegyzésének azonosítója; az első oldalnál nincs
   */
  getAuditLog(beforeId?: number): Promise<AuditEntry[]>;
}

// Az AdminRepository felvétele az app szolgáltatásai közé (lásd core/di/ServiceProvider.tsx)
declare module '@/core/di/ServiceProvider' {
  interface Services {
    admin: AdminRepository;
  }
}
