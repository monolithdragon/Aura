import { i18n } from './i18n';
import { SUPPORTED_LANGUAGES } from './languages';
import { resources } from './locales';

/** A beágyazott szövegeket „lapos” listává alakítja: { 'home.tagline': '...' }. */
function flatten(tree: object, prefix = ''): Record<string, string> {
  return Object.entries(tree).reduce<Record<string, string>>((result, [key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') {
      result[path] = value;
    } else {
      Object.assign(result, flatten(value as object, path));
    }
    return result;
  }, {});
}

/** A szövegben szereplő {{változók}} nevei, ábécérendben. */
function placeholders(text: string): string[] {
  return [...text.matchAll(/{{\s*(\w+)\s*}}/g)].map((match) => match[1] ?? '').sort();
}

const source = flatten(resources.hu.translation);

describe.each(SUPPORTED_LANGUAGES)('fordítások: %s', (language) => {
  const texts = flatten(resources[language].translation);

  it('ugyanazok a kulcsok, mint a magyarban', () => {
    expect(Object.keys(texts).sort()).toEqual(Object.keys(source).sort());
  });

  it('nincs üres szöveg', () => {
    for (const [key, text] of Object.entries(texts)) {
      expect({ key, empty: text.trim() === '' }).toEqual({ key, empty: false });
    }
  });

  it('ugyanazokat a {{változókat}} használja, mint a magyar', () => {
    // A TypeScript ezt nem tudja ellenőrizni: egy elfelejtett {{count}} csak itt derül ki
    for (const [key, text] of Object.entries(texts)) {
      expect({ key, vars: placeholders(text) }).toEqual({
        key,
        vars: placeholders(source[key] ?? ''),
      });
    }
  });
});

describe('i18n', () => {
  it('behelyettesíti a változókat', () => {
    expect(i18n.t('showcase.username.helper', { min: 3, max: 24, lng: 'en' })).toBe(
      '3–24 characters',
    );
  });

  it('a szám alapján választja a többes számú alakot', () => {
    const tooShort = (count: number, lng: string) =>
      i18n.t('showcase.username.tooShort', { count, lng });

    expect(tooShort(1, 'en')).toBe('Type 1 more character.');
    expect(tooShort(2, 'en')).toBe('Type 2 more characters.');
    expect(tooShort(2, 'hu')).toBe('Még 2 karakter kell.');
  });
});
