import type { Language } from '@/shared/i18n';

/** Legalább egy elemű szólista (így a TypeScript tudja, hogy az első elem biztosan létezik). */
export type WordList = readonly [string, ...string[]];

export type AliasWords = {
  adjectives: WordList;
  nouns: WordList;
};

/**
 * A véletlen álnevek szavai nyelvenként: melléknév + főnév, pl. „Csendes Bagoly”.
 * Nyelvenként 30 × 30 = 900 párosítás.
 *
 * Szabályok új szó felvételéhez (az alias.test.ts ellenőrzi):
 * - barátságos, semleges szavak (állatok, természet), semmi bántó vagy kétértelmű;
 * - nagybetűvel kezdődik, csak betű (szóköz, szám, írásjel nélkül);
 * - a leghosszabb melléknév + szóköz + leghosszabb főnév legfeljebb 20 karakter,
 *   mert a végére még egy szám is kerülhet („… 42”), és a név legfeljebb 24 karakter.
 *
 * ⚠️ Németül a melléknév végződése a főnév nemétől függ (stiller Fuchs, stille Eule,
 * stilles Reh). Ezért a német lista CSAK nőnemű főneveket tartalmaz, a melléknevek
 * pedig a hozzájuk illő „-e” végű alakban vannak.
 *
 * (A `prettier-ignore` miatt a Prettier itt nem tördeli a szavakat soronként egyre.)
 */
// prettier-ignore
export const ALIAS_WORDS: Record<Language, AliasWords> = {
  hu: {
    adjectives: [
      'Csendes', 'Szelíd', 'Bátor', 'Vidám', 'Bölcs', 'Kedves', 'Nyugodt', 'Derűs', 'Fürge',
      'Hűséges', 'Ragyogó', 'Álmodozó', 'Kíváncsi', 'Türelmes', 'Merész', 'Halk', 'Lágy',
      'Meleg', 'Tiszta', 'Napsugaras', 'Ezüst', 'Arany', 'Csillogó', 'Barátságos', 'Békés',
      'Játékos', 'Figyelmes', 'Gondos', 'Szerény', 'Mosolygós',
    ],
    nouns: [
      'Bagoly', 'Róka', 'Mókus', 'Sün', 'Cinege', 'Rigó', 'Fecske', 'Szarvas', 'Delfin',
      'Vidra', 'Panda', 'Méhecske', 'Pillangó', 'Katica', 'Felhő', 'Hullám', 'Csillag', 'Hold',
      'Szellő', 'Patak', 'Fenyő', 'Tölgy', 'Levendula', 'Gyöngy', 'Toll', 'Sziget', 'Mező',
      'Hajnal', 'Kolibri', 'Bálna',
    ],
  },
  en: {
    adjectives: [
      'Quiet', 'Gentle', 'Brave', 'Cheerful', 'Wise', 'Kind', 'Calm', 'Bright', 'Swift',
      'Loyal', 'Curious', 'Patient', 'Bold', 'Soft', 'Warm', 'Clear', 'Dreamy', 'Sunny',
      'Silver', 'Golden', 'Shiny', 'Peaceful', 'Playful', 'Friendly', 'Mellow', 'Lucky', 'Cozy',
      'Humble', 'Merry', 'Steady',
    ],
    nouns: [
      'Owl', 'Fox', 'Squirrel', 'Hedgehog', 'Robin', 'Swallow', 'Deer', 'Dolphin', 'Otter',
      'Panda', 'Bee', 'Butterfly', 'Ladybug', 'Cloud', 'Wave', 'Star', 'Moon', 'Breeze',
      'Brook', 'Pine', 'Oak', 'Lavender', 'Pearl', 'Feather', 'Island', 'Meadow', 'Dawn',
      'Hummingbird', 'Whale', 'Sparrow',
    ],
  },
  de: {
    adjectives: [
      'Stille', 'Sanfte', 'Mutige', 'Fröhliche', 'Weise', 'Freundliche', 'Ruhige', 'Helle',
      'Flinke', 'Treue', 'Neugierige', 'Geduldige', 'Kühne', 'Leise', 'Warme', 'Klare',
      'Träumende', 'Sonnige', 'Silberne', 'Goldene', 'Glänzende', 'Friedliche', 'Verspielte',
      'Heitere', 'Muntere', 'Gütige', 'Kluge', 'Tapfere', 'Wache', 'Zarte',
    ],
    nouns: [
      'Eule', 'Katze', 'Biene', 'Möwe', 'Taube', 'Lerche', 'Meise', 'Amsel', 'Schwalbe',
      'Libelle', 'Hummel', 'Robbe', 'Gazelle', 'Wolke', 'Welle', 'Blume', 'Rose', 'Tulpe',
      'Linde', 'Birke', 'Eiche', 'Tanne', 'Quelle', 'Brise', 'Perle', 'Feder', 'Muschel',
      'Insel', 'Lilie', 'Sonne',
    ],
  },
};
