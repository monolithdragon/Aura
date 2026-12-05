import { formatDateTime, formatNumber } from './format';

describe('formatDateTime', () => {
  // Rögzített időzóna: így a teszt minden gépen (és a CI-ban is) ugyanazt adja
  it.each([
    ['hu', '2026. dec. 5. 14:30'],
    ['en', 'Dec 5, 2026, 2:30 PM'],
    ['de', '5. Dez. 2026, 14:30'],
  ] as const)('%s: a nyelv szokása szerint írja ki', (language, expected) => {
    expect(formatDateTime('2026-12-05T14:30:00Z', language, 'UTC')).toBe(expected);
  });
});

describe('formatNumber', () => {
  it('a nyelv szerint tagolja az ezreseket', () => {
    expect(formatNumber(12345, 'en')).toBe('12,345');
    expect(formatNumber(12345, 'de')).toBe('12.345');
  });
});
