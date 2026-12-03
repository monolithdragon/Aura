import type { TextStyle } from 'react-native';

/**
 * Témától független design tokenek: térközök, lekerekítések, betűk, mozgás.
 * (A színek témafüggők, azok a colors.ts-ben vannak.)
 */

/** Térközök 4-es lépésekben. Margóhoz, paddinghez, `gap`-hez. */
export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

/** Sarok-lekerekítések. A `full` kört vagy „pirulát” ad. */
export const radius = {
  sm: 6,
  md: 10,
  lg: 16,
  xl: 24,
  full: 999,
} as const;

export type TypographyVariant =
  'display' | 'title' | 'heading' | 'body' | 'bodyStrong' | 'label' | 'caption';

type TypographyStyle = Pick<TextStyle, 'fontSize' | 'lineHeight' | 'fontWeight' | 'letterSpacing'>;

/**
 * Betűstílusok. A `fontFamily` szándékosan nincs megadva: a rendszerbetűt használjuk
 * (Android: Roboto, iOS: SF Pro). Ha később egyedi betű kell, csak ide kell beírni.
 */
export const typography: Record<TypographyVariant, TypographyStyle> = {
  display: { fontSize: 32, lineHeight: 40, fontWeight: '700', letterSpacing: -0.5 },
  title: { fontSize: 24, lineHeight: 32, fontWeight: '700', letterSpacing: -0.25 },
  heading: { fontSize: 20, lineHeight: 28, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  bodyStrong: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '500' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400' },
};

/**
 * Akadálymentesség: a rendszer betűméret-nagyítását követjük, de legfeljebb
 * ennyiszeresre, hogy a felület ne essen szét.
 */
export const maxFontSizeMultiplier = 2;

/** Animációs időtartamok (ezredmásodperc) és a gombnyomás kicsinyítése. */
export const motion = {
  duration: {
    fast: 120,
    normal: 200,
    slow: 320,
  },
  pressScale: 0.97,
} as const;

/** A legkisebb kényelmesen megérinthető méret (Android: 48 dp, iOS: 44 pt). */
export const minTouchSize = 48;
