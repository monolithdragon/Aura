import { AppError } from '@/core/errors/AppError';

/** Egy host az admin hostlistájában. */
export type HostAccount = {
  id: string;
  /** Ezzel lép be (csak az admin látja) */
  email: string;
  displayName: string;
  /** Letiltott hostnál `false`: nem léphet be, és semmihez nem fér hozzá */
  isActive: boolean;
  /** Be van-e már állítva a hitelesítő appja (2FA) */
  twoFactorEnabled: boolean;
  /** Mikor jött létre (ISO formátumú időpont) */
  createdAt: string;
  /** Mikor lépett be utoljára. `null`, ha még soha */
  lastSignInAt: string | null;
};

/** Egy új host adatai: a név és az e-mail-cím már egységesítve (lásd newHost.ts). */
export type NewHost = {
  displayName: string;
  email: string;
  /** A kezdő jelszó (az app generálja, az admin adja át a hostnak) */
  password: string;
};

/**
 * Miért nem jött létre az új host? A név problémáit a profil `DisplayNameError`-ja jelzi
 * (ugyanazok, mint a névváltoztatásnál), ez a többi.
 */
export type NewHostProblem = 'emailInvalid' | 'emailTaken' | 'weakPassword';

/** A szerver elutasította az új host e-mail-címét vagy jelszavát. */
export class NewHostError extends AppError {
  readonly problem: NewHostProblem;

  constructor(problem: NewHostProblem, originalError?: unknown) {
    super('VALIDATION', problem, originalError);
    this.name = 'NewHostError';
    this.problem = problem;
  }
}

/**
 * A hostok kezelése az admin dashboardon. Csak az admin teheti meg, 2FA-val: másnál a szerver
 * elutasítja (`AppError('FORBIDDEN')`). Minden módosítás bekerül a naplóba.
 */
export interface HostManagement {
  /** A hostok, az aktívak elöl, név szerint */
  listHosts(): Promise<HostAccount[]>;
  /**
   * Új host létrehozása, az azonosítójával tér vissza. Elutasított adatnál `NewHostError`-t
   * (e-mail-cím, jelszó) vagy `DisplayNameError`-t (név) dob.
   */
  createHost(host: NewHost): Promise<string>;
  /** Letiltás (minden eszközén kijelentkezik) vagy újraaktiválás */
  setActive(hostId: string, active: boolean): Promise<void>;
  /** A 2FA visszaállítása: minden eszközén kijelentkezik, és újra beállítja a hitelesítő appot */
  resetTwoFactor(hostId: string): Promise<void>;
}

// A HostManagement felvétele az app szolgáltatásai közé (lásd core/di/ServiceProvider.tsx)
declare module '@/core/di/ServiceProvider' {
  interface Services {
    hosts: HostManagement;
  }
}
