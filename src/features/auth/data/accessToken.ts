import type { AssuranceLevel } from '../domain/AuthService';

/**
 * A belépőjegy (access token) „aal” mezője: `aal1` = anonim vagy csak jelszó, `aal2` = 2FA-val.
 *
 * A belépőjegy egy JWT: három, ponttal elválasztott, base64url kódolású rész. A középső
 * a tartalom (payload), benne az `aal` mező.
 *
 * Az aláírást itt NEM ellenőrizzük, és nem is kell: ez csak azt dönti el, melyik képernyőt
 * mutassuk. A szerver minden kérésnél maga ellenőrzi a jegyet (RLS, `private.has_aal2()`).
 * Hibás jegynél `aal1`-et ad: kétség esetén inkább kérjük még egyszer a 2FA-t.
 */
export function readAssuranceLevel(accessToken: string): AssuranceLevel {
  try {
    const payload = accessToken.split('.')[1] ?? '';
    // base64url → base64: más a két „különleges” karakter, és hiányozhat a végéről a kitöltés (=)
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const claims: unknown = JSON.parse(atob(padded));
    const isAal2 =
      typeof claims === 'object' && claims !== null && 'aal' in claims && claims.aal === 'aal2';
    return isAal2 ? 'aal2' : 'aal1';
  } catch {
    return 'aal1';
  }
}
