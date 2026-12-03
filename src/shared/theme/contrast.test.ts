import { ACCENTS } from './colors';
import { contrastRatio } from './contrast';
import { getTheme } from './theme';

/** WCAG 2.2 AA: normál szöveg */
const TEXT = 4.5;
/** WCAG 2.2 AA: keretek, ikonok, nagy szöveg */
const UI = 3;

describe('contrastRatio', () => {
  it('fekete a fehéren 21:1, azonos színek 1:1', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#7C3AED', '#7C3AED')).toBe(1);
  });

  it('érvénytelen színformátumnál hibát dob', () => {
    expect(() => contrastRatio('red', '#FFFFFF')).toThrow(/#RRGGBB/);
  });
});

const COMBINATIONS = (['light', 'dark'] as const).flatMap((scheme) =>
  ACCENTS.map((accent) => [scheme, accent] as const),
);

describe.each(COMBINATIONS)('téma: %s, akcentus: %s', (scheme, accent) => {
  const { colors, avatarColors } = getTheme(scheme, accent);
  const surfaces = [colors.background, colors.surface, colors.surfaceRaised];

  it('a szövegek minden felületen olvashatók', () => {
    for (const surface of surfaces) {
      for (const text of [colors.text, colors.textSecondary, colors.accent, colors.danger]) {
        expect(contrastRatio(text, surface)).toBeGreaterThanOrEqual(TEXT);
      }
      for (const text of [colors.success, colors.warning]) {
        expect(contrastRatio(text, surface)).toBeGreaterThanOrEqual(TEXT);
      }
      // Halvány szöveg és mezőkeret: elég a 3:1
      expect(contrastRatio(colors.textMuted, surface)).toBeGreaterThanOrEqual(UI);
      expect(contrastRatio(colors.borderStrong, surface)).toBeGreaterThanOrEqual(UI);
    }
  });

  it('a színes hátterű elemek (gombok, kijelölés, avatarok) felirata olvasható', () => {
    expect(contrastRatio(colors.onAccent, colors.accent)).toBeGreaterThanOrEqual(TEXT);
    expect(contrastRatio(colors.onAccentSoft, colors.accentSoft)).toBeGreaterThanOrEqual(TEXT);
    expect(contrastRatio(colors.onDanger, colors.danger)).toBeGreaterThanOrEqual(TEXT);
    for (const avatar of avatarColors) {
      expect(contrastRatio(avatar.foreground, avatar.background)).toBeGreaterThanOrEqual(TEXT);
    }
  });
});
