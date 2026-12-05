import { SUPPORTED_LANGUAGES } from '@/shared/i18n';

import { generateAlias } from './alias';
import { ALIAS_WORDS } from './aliasWords';
import { validateDisplayName } from './displayName';

describe.each(SUPPORTED_LANGUAGES)('álnév szavak: %s', (language) => {
  const { adjectives, nouns } = ALIAS_WORDS[language];

  it('nincs ismétlődő szó', () => {
    expect(new Set(adjectives).size).toBe(adjectives.length);
    expect(new Set(nouns).size).toBe(nouns.length);
  });

  it('minden szó nagybetűvel kezdődik, és csak betűkből áll', () => {
    for (const word of [...adjectives, ...nouns]) {
      expect({ word, ok: /^\p{Lu}\p{Ll}+$/u.test(word) }).toEqual({ word, ok: true });
    }
  });

  it('MINDEN párosítás érvényes név, számmal a végén is', () => {
    // Így az onboarding soha nem ajánlhat fel olyan nevet, amit a szerver elutasítana
    for (const adjective of adjectives) {
      for (const noun of nouns) {
        for (const name of [`${adjective} ${noun}`, `${adjective} ${noun} 99`]) {
          expect({ name, check: validateDisplayName(name) }).toEqual({
            name,
            check: { ok: true, name },
          });
        }
      }
    }
  });
});

describe('generateAlias', () => {
  it('a véletlenszámok alapján választ szót', () => {
    expect(generateAlias('hu', { random: () => 0 })).toBe('Csendes Bagoly');
    expect(generateAlias('hu', { random: () => 0.999 })).toBe('Mosolygós Bálna');
  });

  it('a felület nyelvén ad nevet', () => {
    expect(generateAlias('en', { random: () => 0 })).toBe('Quiet Owl');
    expect(generateAlias('de', { random: () => 0 })).toBe('Stille Eule');
  });

  it('kérésre kétjegyű számot tesz a végére', () => {
    expect(generateAlias('hu', { withNumber: true, random: () => 0 })).toBe('Csendes Bagoly 10');
    expect(generateAlias('hu', { withNumber: true, random: () => 0.999 })).toBe(
      'Mosolygós Bálna 99',
    );
  });
});
