/**
 * Az új host adatainak szabályai: a kezdő jelszó és az e-mail-cím. (A név szabályai a
 * profilban vannak: `validateDisplayName`.)
 */

/**
 * A kezdő jelszó jelei: kisbetűk és számjegyek, a könnyen összetéveszthetők (i, l, o, 0)
 * nélkül. Pontosan 32 jel, így egy véletlen bájtból torzítás nélkül választhatunk (256 / 32).
 */
const PASSWORD_ALPHABET = 'abcdefghjkmnpqrstuvwxyz123456789';
const PASSWORD_DIGITS = '123456789';
const PASSWORD_LETTERS = 'abcdefghjkmnpqrstuvwxyz';

/** 4 csoport, csoportonként 4 jel (pl. `kx7q-m3vh-9twp-ra4e`): 80 bitnyi véletlen. */
const PASSWORD_GROUPS = 4;
const PASSWORD_GROUP_LENGTH = 4;

/**
 * Véletlen kezdő jelszó egy új hostnak, pl. `kx7q-m3vh-9twp-ra4e`. Könnyű felolvasni és
 * begépelni, és megfelel a szerver szabályának (legalább 12 karakter, betű és szám is).
 *
 * @param randomBytes véletlen bájtok forrása: az appban az `expo-crypto` `getRandomBytes`-a
 *   (kriptográfiailag biztonságos), a tesztben egy kiszámítható változat
 */
export function generateHostPassword(randomBytes: (count: number) => Uint8Array): string {
  const length = PASSWORD_GROUPS * PASSWORD_GROUP_LENGTH;
  // A végén két tartalék bájt, ha javítani kell (lásd lent)
  const bytes = randomBytes(length + 2);
  const pick = (from: string, index: number) => from[(bytes[index] ?? 0) % from.length] ?? '';

  const chars = Array.from({ length }, (_, index) => pick(PASSWORD_ALPHABET, index));

  // A szerver betűt ÉS számot is kér. Ha véletlenül csak az egyik lett, egy jelet kicserélünk.
  const hasDigit = chars.some((char) => PASSWORD_DIGITS.includes(char));
  const hasLetter = chars.some((char) => PASSWORD_LETTERS.includes(char));
  const position = (bytes[length] ?? 0) % length;
  if (!hasDigit) {
    chars[position] = pick(PASSWORD_DIGITS, length + 1);
  } else if (!hasLetter) {
    chars[position] = pick(PASSWORD_LETTERS, length + 1);
  }

  const groups = [];
  for (let start = 0; start < length; start += PASSWORD_GROUP_LENGTH) {
    groups.push(chars.slice(start, start + PASSWORD_GROUP_LENGTH).join(''));
  }
  return groups.join('-');
}

/** Miért nem jó az e-mail-cím? */
export type EmailProblem = 'required' | 'invalid';

export type EmailCheck = { ok: true; email: string } | { ok: false; problem: EmailProblem };

/**
 * Durva formai ellenőrzés: van benne `@`, előtte és utána is valami, és a végén egy pont után
 * a tartomány (pl. `.hu`). A pontos ellenőrzést a szerver végzi.
 */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Az e-mail-cím ellenőrzése. Ha jó, kisbetűsítve, a szélein a szóközök nélkül adja vissza. */
export function validateEmail(raw: string): EmailCheck {
  const email = raw.trim().toLowerCase();
  if (!email) {
    return { ok: false, problem: 'required' };
  }
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return { ok: false, problem: 'invalid' };
  }
  return { ok: true, email };
}
