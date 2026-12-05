/**
 * Mennyire erős a belépés (a belépőjegy „aal” mezője, _Authenticator Assurance Level_):
 * - `aal1`: anonim módon vagy csak jelszóval;
 * - `aal2`: jelszóval ÉS a hitelesítő app 6 jegyű kódjával (2FA). A staffnak ez kötelező.
 */
export type AssuranceLevel = 'aal1' | 'aal2';

/** A bejelentkezett felhasználó: ki ő, és milyen erős a belépése. */
export type SessionUser = { id: string; aal: AssuranceLevel };

/**
 * A bejelentkezés állapota:
 * - `loading`: induláskor, amíg a mentett munkamenetet betöltjük;
 * - `signedOut`: nincs munkamenet (első indítás, vagy kijelentkezett);
 * - `signedIn`: be van jelentkezve (az anonim felhasználó is!);
 * - `unreachable`: VAN mentett munkamenet, de most nem érjük el a szervert, ezért nem
 *   tudjuk megújítani. Ilyenkor TILOS új fiókot nyitni: a régi (és vele minden beszélgetés)
 *   elveszne. Az app hibaképernyőt mutat, és újrapróbálja.
 */
export type SessionState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'signedIn'; userId: string; aal: AssuranceLevel }
  | { status: 'unreachable' };

/** A betöltés eredménye: bármelyik állapot a `loading`-on kívül. */
export type RestoredSession = Exclude<SessionState, { status: 'loading' }>;

/**
 * A bejelentkezés „szerződése”. A domain nem tudja, hogy mögötte Supabase dolgozik:
 * a megvalósítás a data rétegben van (supabaseAuthService.ts), a tesztekben pedig egy
 * memóriában működő változat (test-utils/fakeServices.ts).
 */
export interface AuthService {
  /** Betölti a telefonra mentett munkamenetet (ha kell, megújítja). Soha nem dob hibát. */
  restoreSession(): Promise<RestoredSession>;
  /**
   * Szól, ha megváltozik a bejelentkezett felhasználó vagy a belépés erőssége (belépés,
   * kilépés, 2FA, megújítás). `null`: kijelentkezett. A visszaadott függvénnyel lehet
   * leiratkozni.
   */
  onUserChange(listener: (user: SessionUser | null) => void): () => void;
  /** Új anonim fiókot nyit, és belép vele. Az új felhasználó azonosítóját adja vissza. */
  signInAnonymously(): Promise<string>;
  /**
   * Munkatárs (host, admin) belépése e-mail-címmel és jelszóval. A felhasználó azonosítóját
   * adja vissza. Ha a telefonon már van (pl. anonim) munkamenet, ez a helyére lép.
   * Hibás e-mail-címnél vagy jelszónál `AppError('UNAUTHORIZED')`-t dob.
   */
  signInWithPassword(email: string, password: string): Promise<string>;
  /** Kijelentkezés ezen a telefonon. */
  signOut(): Promise<void>;
}

// Az AuthService felvétele az app szolgáltatásai közé (lásd core/di/ServiceProvider.tsx)
declare module '@/core/di/ServiceProvider' {
  interface Services {
    auth: AuthService;
  }
}
