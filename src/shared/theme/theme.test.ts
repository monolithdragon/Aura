import { getTheme, resolveColorScheme } from './theme';

describe('resolveColorScheme', () => {
  it('„system” módban a telefon beállítását követi', () => {
    expect(resolveColorScheme('system', 'dark')).toBe('dark');
    expect(resolveColorScheme('system', 'light')).toBe('light');
  });

  it('ismeretlen rendszerbeállításnál világos témát ad', () => {
    expect(resolveColorScheme('system', null)).toBe('light');
    expect(resolveColorScheme('system', undefined)).toBe('light');
    expect(resolveColorScheme('system', 'unspecified')).toBe('light');
  });

  it('a felhasználó választása felülírja a rendszert', () => {
    expect(resolveColorScheme('light', 'dark')).toBe('light');
    expect(resolveColorScheme('dark', 'light')).toBe('dark');
  });
});

describe('getTheme', () => {
  it('ugyanarra a kérésre ugyanazt az objektumot adja (stabil referencia)', () => {
    expect(getTheme('dark', 'teal')).toBe(getTheme('dark', 'teal'));
  });

  it('a séma és az akcentus is megjelenik a témában', () => {
    const theme = getTheme('dark', 'rose');

    expect(theme.scheme).toBe('dark');
    expect(theme.accent).toBe('rose');
    expect(theme.colors.background).not.toBe(getTheme('light', 'rose').colors.background);
    expect(theme.colors.accent).not.toBe(getTheme('dark', 'blue').colors.accent);
  });
});
