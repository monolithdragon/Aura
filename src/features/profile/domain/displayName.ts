import { AppError } from '@/core/errors/AppError';

/** A név hossza (karakterben). Ugyanez a szabály az adatbázisban is (6. feladat). */
export const DISPLAY_NAME_MIN_LENGTH = 3;
export const DISPLAY_NAME_MAX_LENGTH = 24;

/**
 * Betűvel vagy számmal kezdődik és végződik, közte szóköz, pont, kötőjel és aláhúzás is lehet.
 *
 * Betűnek az angol ábécét és a latin ékezetes betűket (á, ő, ű, ä, ß …) fogadjuk el.
 * Más írásrendszert szándékosan nem: a cirill „а” pont úgy néz ki, mint a latin „a”, így
 * valaki hivatalosnak tűnő nevet választhatna (pl. „Аura”). Az adatbázis ennél engedékenyebb,
 * ott a 16. feladatban szigorítunk.
 */
const DISPLAY_NAME_PATTERN =
  /^[A-Za-z0-9À-ÖØ-öø-ÿĀ-ž][A-Za-z0-9À-ÖØ-öø-ÿĀ-ž ._-]*[A-Za-z0-9À-ÖØ-öø-ÿĀ-ž]$/;

/**
 * Miért nem fogadható el egy név? Az első hármat az app ellenőrzi (azonnal, beküldés előtt),
 * a többit a szerver (`update_display_name`).
 */
export type DisplayNameProblem =
  'tooShort' | 'tooLong' | 'invalidCharacters' | 'invalid' | 'reserved' | 'taken';

export type DisplayNameCheck =
  { ok: true; name: string } | { ok: false; problem: DisplayNameProblem };

/**
 * Egységesíti a beírt nevet, mielőtt ellenőrizzük és elküldjük:
 * - NFC: egy ékezetes betű mindig ugyanúgy, egyetlen karakterként legyen tárolva
 *   (különben két, ránézésre azonos név „különbözne”);
 * - a szélein levágja a szóközöket, a belső szóközsorozatokat pedig egyetlen szóközre cseréli.
 */
export function normalizeDisplayName(raw: string): string {
  return raw.normalize('NFC').trim().replace(/\s+/g, ' ');
}

/** Ellenőrzi a nevet. Ha jó, az egységesített (elküldendő) alakját adja vissza. */
export function validateDisplayName(raw: string): DisplayNameCheck {
  const name = normalizeDisplayName(raw);
  // Karaktereket számolunk (a `name.length` bizonyos jeleket kettőnek számolna)
  const length = [...name].length;

  if (length < DISPLAY_NAME_MIN_LENGTH) {
    return { ok: false, problem: 'tooShort' };
  }
  if (length > DISPLAY_NAME_MAX_LENGTH) {
    return { ok: false, problem: 'tooLong' };
  }
  if (!DISPLAY_NAME_PATTERN.test(name)) {
    return { ok: false, problem: 'invalidCharacters' };
  }
  return { ok: true, name };
}

/** A szerver elutasította a nevet (formátum, foglalt név, vagy már valaki használja). */
export class DisplayNameError extends AppError {
  readonly problem: DisplayNameProblem;

  constructor(problem: DisplayNameProblem, originalError?: unknown) {
    super('VALIDATION', `display_name_${problem}`, originalError);
    this.name = 'DisplayNameError';
    this.problem = problem;
  }
}
