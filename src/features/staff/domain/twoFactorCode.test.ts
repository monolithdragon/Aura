import { formatSecretKey, normalizeTotpCode } from './twoFactorCode';

describe('normalizeTotpCode', () => {
  it('a 6 számjegyű kódot elfogadja, a szóközöket kiveszi', () => {
    expect(normalizeTotpCode('123456')).toBe('123456');
    expect(normalizeTotpCode(' 123 456 ')).toBe('123456');
  });

  it('a rövid, a hosszú és a nem csak számjegyből álló kódot elutasítja', () => {
    expect(normalizeTotpCode('12345')).toBeNull();
    expect(normalizeTotpCode('1234567')).toBeNull();
    expect(normalizeTotpCode('12345a')).toBeNull();
    expect(normalizeTotpCode('')).toBeNull();
  });
});

describe('formatSecretKey', () => {
  it('négyes csoportokra bontja a kulcsot', () => {
    expect(formatSecretKey('JBSWY3DPEHPK3PXP')).toBe('JBSW Y3DP EHPK 3PXP');
    expect(formatSecretKey('ABCDEF')).toBe('ABCD EF');
    expect(formatSecretKey('')).toBe('');
  });
});
