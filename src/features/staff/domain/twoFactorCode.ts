/** A hitelesítő appok 6 jegyű kódot mutatnak, ami 30 másodpercenként változik. */
export const TOTP_CODE_LENGTH = 6;

/**
 * A beírt kód szóközök nélkül, ha pontosan 6 számjegy; különben `null`.
 * (Néhány app „123 456” alakban mutatja: a szóközt elfogadjuk.)
 */
export function normalizeTotpCode(input: string): string | null {
  const code = input.replace(/\s/g, '');
  return /^\d{6}$/.test(code) ? code : null;
}

/**
 * A titkos kulcs négyes csoportokban („JBSW Y3DP …”), hogy kézzel is könnyű legyen
 * begépelni a hitelesítő appba. A szóközöket az appok figyelmen kívül hagyják.
 */
export function formatSecretKey(secret: string): string {
  return secret.match(/.{1,4}/g)?.join(' ') ?? '';
}
