/**
 * Monogram egy névből: két szónál az első és az utolsó szó kezdőbetűje,
 * egy szónál csak az első betű. Üres névnél kérdőjel.
 *
 * @example getInitials('Csendes Bagoly') // 'CB'
 * @example getInitials('őszi szél') // 'ŐS'
 */
export function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = firstCharacter(words[0]);
  const last = words.length > 1 ? firstCharacter(words[words.length - 1]) : '';
  const initials = (first + last).toUpperCase();
  return initials || '?';
}

/** Az első „látható” karakter. Az Array.from miatt az emoji sem esik szét két fél karakterre. */
function firstCharacter(word: string | undefined): string {
  return word ? (Array.from(word)[0] ?? '') : '';
}

/**
 * Ugyanarra a névre mindig ugyanazt a színindexet adja (0 … count-1).
 * A kis- és nagybetű nem számít, mert a felhasználónevek is kisbetű-függetlenül egyediek.
 */
export function pickAvatarColorIndex(seed: string, count: number): number {
  if (count <= 0) {
    return 0;
  }
  let hash = 0;
  for (const character of seed.trim().toLowerCase()) {
    // Egyszerű, gyors szöveg-hash (a `| 0` 32 bites egész számon tartja)
    hash = (hash * 31 + (character.codePointAt(0) ?? 0)) | 0;
  }
  return Math.abs(hash) % count;
}
