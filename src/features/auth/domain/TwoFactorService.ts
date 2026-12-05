/** Egy új, hitelesítő appos (TOTP) 2FA beállítás adatai. */
export type TotpEnrollment = {
  /** A szerveren létrejött, még nem igazolt „faktor” azonosítója */
  factorId: string;
  /** A titkos kulcs: ebből számolja a hitelesítő app a 6 jegyű kódokat */
  secret: string;
  /** `otpauth://` link: megnyitva a hitelesítő app magától felveszi az Aurát */
  uri: string;
};

/**
 * Kétlépcsős azonosítás (2FA) hitelesítő appal (TOTP). A staffnak kötelező: a jelszó után
 * a 6 jegyű kód emeli a belépést `aal2`-re. A megvalósítás: supabaseTwoFactorService.ts.
 */
export interface TwoFactorService {
  /** A már beállított (igazolt) hitelesítő app azonosítója, vagy `null`, ha még nincs. */
  getVerifiedFactorId(): Promise<string | null>;
  /** Új beállítást indít. Egy korábbi, félbehagyott beállítást előbb töröl. */
  startEnrollment(): Promise<TotpEnrollment>;
  /**
   * Ellenőrzi a 6 jegyű kódot. Siker után a belépés `aal2` lesz (az `onUserChange` szól róla).
   * Hibás kódnál `AppError('VALIDATION')`-t dob.
   */
  verify(factorId: string, code: string): Promise<void>;
}

// A TwoFactorService felvétele az app szolgáltatásai közé (lásd core/di/ServiceProvider.tsx)
declare module '@/core/di/ServiceProvider' {
  interface Services {
    twoFactor: TwoFactorService;
  }
}
