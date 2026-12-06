import { generateHostPassword, validateEmail } from './newHost';

/** Kiszámítható „véletlen” bájtok: a megadott értékeket ismétli. */
function bytesOf(...values: number[]) {
  return (count: number) =>
    Uint8Array.from({ length: count }, (_, index) => values[index % values.length] ?? 0);
}

describe('generateHostPassword', () => {
  it('4 × 4 jel kötőjellel, csak kisbetű és számjegy', () => {
    const password = generateHostPassword(bytesOf(0, 7, 23, 31, 9));

    expect(password).toMatch(/^[a-z1-9]{4}-[a-z1-9]{4}-[a-z1-9]{4}-[a-z1-9]{4}$/);
  });

  it('a bájtokból egyenletesen választ (a 32 jel közül)', () => {
    // 0 → 'a', 31 → '9', 32 → újra 'a' (a maradékos osztás miatt)
    expect(generateHostPassword(bytesOf(0, 31, 32, 63))).toBe('a9a9-a9a9-a9a9-a9a9');
  });

  it('ha véletlenül egy szám sem lett, egy jelet számra cserél', () => {
    const password = generateHostPassword(bytesOf(0));

    expect(password).toBe('1aaa-aaaa-aaaa-aaaa');
  });

  it('ha véletlenül csak számok lettek, egy jelet betűre cserél', () => {
    // A 23 a „1” helye a jelkészletben: minden jel szám lenne
    const password = generateHostPassword(bytesOf(23));

    expect(password).toMatch(/[a-z]/);
    expect(password).toMatch(/[1-9]/);
  });

  it('megfelel a szerver jelszószabályának: legalább 12 karakter, betű és szám is', () => {
    for (let seed = 0; seed < 50; seed += 1) {
      const password = generateHostPassword(bytesOf(seed, seed * 7 + 3, seed * 13 + 5));
      expect(password.length).toBeGreaterThanOrEqual(12);
      expect(password).toMatch(/[a-z]/);
      expect(password).toMatch(/[1-9]/);
    }
  });
});

describe('validateEmail', () => {
  it('a jó címet kisbetűsítve, szóközök nélkül adja vissza', () => {
    expect(validateEmail('  Hajnal@Aura.TEST ')).toEqual({ ok: true, email: 'hajnal@aura.test' });
  });

  it('üres címnél: required', () => {
    expect(validateEmail('   ')).toEqual({ ok: false, problem: 'required' });
  });

  it.each(['hajnal', 'hajnal@', '@aura.test', 'hajnal@aura', 'haj nal@aura.test'])(
    'formailag hibás cím: %s',
    (email) => {
      expect(validateEmail(email)).toEqual({ ok: false, problem: 'invalid' });
    },
  );
});
