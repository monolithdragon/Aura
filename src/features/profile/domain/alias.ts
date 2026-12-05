import type { Language } from '@/shared/i18n';

import { ALIAS_WORDS, type WordList } from './aliasWords';

/** Véletlenszám-forrás: 0 és 1 közötti számot ad (a 0-t igen, az 1-et nem). */
export type RandomSource = () => number;

export type AliasOptions = {
  /**
   * Kerüljön-e a végére egy kétjegyű szám („Csendes Bagoly 42”). Ha az álnév már foglalt,
   * így sokkal nagyobb eséllyel kapunk szabadot.
   */
  withNumber?: boolean;
  /** Alapból `Math.random`. A teszt rögzített értékeket ad át, így az eredmény kiszámítható. */
  random?: RandomSource;
};

/** Egy véletlen elem a listából. */
function pick(words: WordList, random: RandomSource): string {
  return words[Math.floor(random() * words.length)] ?? words[0];
}

/**
 * Véletlen álnév a megadott nyelven, pl. „Csendes Bagoly”, „Quiet Owl”, „Stille Eule”.
 * Az eredmény mindig megfelel a név szabályainak (lásd displayName.ts és alias.test.ts).
 */
export function generateAlias(
  language: Language,
  { withNumber = false, random = Math.random }: AliasOptions = {},
): string {
  const { adjectives, nouns } = ALIAS_WORDS[language];
  const alias = `${pick(adjectives, random)} ${pick(nouns, random)}`;
  if (!withNumber) {
    return alias;
  }
  // 10 és 99 között: mindig kétjegyű
  const number = 10 + Math.floor(random() * 90);
  return `${alias} ${number}`;
}
