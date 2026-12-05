/**
 * Egy tesztbeli belépőjegy (JWT) a megadott tartalommal. Az aláírás nem valódi: az app nem
 * ellenőrzi (azt a szerver teszi), csak a tartalmát olvassa (lásd features/auth/data/accessToken.ts).
 */
export function makeAccessToken(claims: object): string {
  const bytes = new TextEncoder().encode(JSON.stringify(claims));
  const base64 = btoa(String.fromCharCode(...bytes));
  // base64 → base64url: más a két „különleges” karakter, és nincs kitöltés (=) a végén
  const base64url = base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `header.${base64url}.signature`;
}
