/** A bemutatkozás leghosszabb hossza (karakterben). Ugyanez a szabály az adatbázisban is. */
export const BIO_MAX_LENGTH = 300;

/**
 * Egységesíti a beírt bemutatkozást, mielőtt ellenőrizzük és elküldjük: NFC (egy ékezetes
 * betű mindig egyetlen karakter legyen, mint a névnél), és a szélein levágja a szóközöket és
 * az üres sorokat. A sorok közti sortörések maradnak.
 */
export function normalizeBio(raw: string): string {
  return raw.normalize('NFC').trim();
}

/**
 * Hány karakter a (már egységesített) bemutatkozás. Karaktereket számolunk, mint az
 * adatbázis (`char_length`): a `text.length` pl. egy emojit kettőnek számolna.
 */
export function bioLength(bio: string): number {
  return [...bio].length;
}
