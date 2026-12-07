import { BIO_MAX_LENGTH, bioLength, normalizeBio } from './bio';

describe('bemutatkozás', () => {
  it('a szélein levágja a szóközöket és az üres sorokat, a belső sortörések maradnak', () => {
    expect(normalizeBio('  \nSzia!\n\nHanna vagyok.  \n')).toBe('Szia!\n\nHanna vagyok.');
  });

  it('NFC-re alakít: a szétbontott ékezetes betű egyetlen karakter lesz', () => {
    // „ő” két részből (o + kettős ékezet), ahogy egyes billentyűzetek küldik
    const decomposed = 'ő';

    expect(normalizeBio(decomposed)).toBe('ő');
    expect(bioLength(normalizeBio(decomposed))).toBe(1);
  });

  it('karaktereket számol, mint az adatbázis: egy emoji egy karakter', () => {
    expect(bioLength('Szia 👋')).toBe(6);
  });

  it('a leghosszabb engedett hossz 300 karakter', () => {
    expect(BIO_MAX_LENGTH).toBe(300);
  });
});
