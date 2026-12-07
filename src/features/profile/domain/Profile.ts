/** Az app szerepkörei (az adatbázisban: `profiles.role`). */
export type UserRole = 'anonymous' | 'host' | 'admin';

/** A munkatársak szerepkörei: nekik jelszavuk és kötelező 2FA-juk van. */
export type StaffRole = Exclude<UserRole, 'anonymous'>;

/** Munkatárs-e (host vagy admin)? */
export function isStaffRole(role: UserRole): role is StaffRole {
  return role === 'host' || role === 'admin';
}

/** Egy felhasználó profilja. */
export type Profile = {
  id: string;
  role: UserRole;
  /** A megjelenített név. `null`, amíg az onboardingon nem választott nevet. */
  displayName: string | null;
  /** Aktív-e a fiók. A letiltott munkatárs nem léphet be (9b. feladat). */
  isActive: boolean;
  /**
   * A munkatárs rövid bemutatkozása: ezt látják róla az anonim felhasználók a hostlistában
   * (10. feladat). `null`, ha nincs (az anonim felhasználónak soha nincs).
   */
  bio: string | null;
};

/** A profilok elérése. A megvalósítás a data rétegben van (supabaseProfileRepository.ts). */
export interface ProfileRepository {
  /** Egy felhasználó profilja. `null`, ha nincs ilyen (pl. a fiókot törölték). */
  getProfile(userId: string): Promise<Profile | null>;
  /**
   * Beállítja a bejelentkezett felhasználó nevét, és a mentett nevet adja vissza.
   * Elutasított névnél `DisplayNameError`-t, más hibánál `AppError`-t dob.
   */
  updateDisplayName(name: string): Promise<string>;
  /**
   * Beállítja a bejelentkezett munkatárs bemutatkozását (üres szöveg: törli), és a mentett
   * szöveget adja vissza (`null`, ha törölte). Csak aktív munkatárs teheti meg, 2FA-val:
   * másnál a szerver elutasítja (`AppError('FORBIDDEN')`).
   */
  updateBio(bio: string): Promise<string | null>;
}

// A ProfileRepository felvétele az app szolgáltatásai közé (lásd core/di/ServiceProvider.tsx)
declare module '@/core/di/ServiceProvider' {
  interface Services {
    profiles: ProfileRepository;
  }
}
