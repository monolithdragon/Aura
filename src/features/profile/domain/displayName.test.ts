import { normalizeDisplayName, validateDisplayName } from './displayName';

describe('normalizeDisplayName', () => {
  it('levágja a széleken lévő szóközöket, és a belső szóközsorozatot egy szóközre cseréli', () => {
    expect(normalizeDisplayName('  Csendes   Bagoly ')).toBe('Csendes Bagoly');
  });

  it('az ékezetes betűt egyetlen karakterré alakítja (NFC)', () => {
    // „O” + „kettős ékezet” jel: két karakter, ránézésre mégis „Ő”
    const decomposed = 'Őz';
    expect(normalizeDisplayName(decomposed)).toBe('Őz');
  });
});

describe('validateDisplayName', () => {
  it.each(['Csendes Bagoly', 'Ünnepi Őz 42', 'Straße', 'anna.kiss_1-2', 'abc', 'x'.repeat(24)])(
    'elfogadja: %s',
    (name) => {
      expect(validateDisplayName(name)).toEqual({ ok: true, name });
    },
  );

  it('az egységesített alakot adja vissza', () => {
    expect(validateDisplayName('  Csendes   Bagoly ')).toEqual({
      ok: true,
      name: 'Csendes Bagoly',
    });
  });

  it('túl rövid: 3 karakternél kevesebb (a szóközök nem számítanak)', () => {
    expect(validateDisplayName('ab')).toEqual({ ok: false, problem: 'tooShort' });
    expect(validateDisplayName('  a  ')).toEqual({ ok: false, problem: 'tooShort' });
  });

  it('túl hosszú: 24 karakternél több', () => {
    expect(validateDisplayName('x'.repeat(25))).toEqual({ ok: false, problem: 'tooLong' });
  });

  it.each([
    ['.anna', 'írásjellel kezdődik'],
    ['anna-', 'írásjellel végződik'],
    ['anna/kiss', 'nem megengedett jel'],
    ['Hi 😀 there', 'emoji'],
    ['Аura', 'cirill „А” betű (úgy néz ki, mint a latin „A”)'],
  ])('elutasítja: %s (%s)', (name) => {
    expect(validateDisplayName(name)).toEqual({ ok: false, problem: 'invalidCharacters' });
  });
});
