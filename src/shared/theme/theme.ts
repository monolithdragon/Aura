import {
  ACCENTS,
  type AccentName,
  type AvatarColor,
  buildAvatarColors,
  buildColors,
  type ColorScheme,
  type ColorTokens,
} from './colors';
import { shadow } from './palette';
import { maxFontSizeMultiplier, minTouchSize, motion, radius, spacing, typography } from './tokens';

/** A választható témamódok: a rendszert követi, vagy fixen világos/sötét. */
export const THEME_MODES = ['system', 'light', 'dark'] as const;
export type ThemeMode = (typeof THEME_MODES)[number];

export const DEFAULT_THEME_MODE: ThemeMode = 'system';
export const DEFAULT_ACCENT: AccentName = ACCENTS[0];

/** Minden, amit egy komponensnek a kinézetéhez tudnia kell. */
export type Theme = {
  scheme: ColorScheme;
  accent: AccentName;
  colors: ColorTokens;
  avatarColors: readonly AvatarColor[];
  elevation: { sm: string; md: string; lg: string };
  spacing: typeof spacing;
  radius: typeof radius;
  typography: typeof typography;
  maxFontSizeMultiplier: number;
  motion: typeof motion;
  minTouchSize: number;
};

/**
 * Eldönti, ténylegesen világos vagy sötét téma legyen-e.
 * @param mode a felhasználó választása
 * @param systemScheme a telefon beállítása (`useColorScheme()`); lehet ismeretlen is
 */
export function resolveColorScheme(
  mode: ThemeMode,
  systemScheme: string | null | undefined,
): ColorScheme {
  if (mode !== 'system') {
    return mode;
  }
  return systemScheme === 'dark' ? 'dark' : 'light';
}

function createTheme(scheme: ColorScheme, accent: AccentName): Theme {
  return {
    scheme,
    accent,
    colors: buildColors(scheme, accent),
    avatarColors: buildAvatarColors(scheme),
    elevation: shadow[scheme],
    spacing,
    radius,
    typography,
    maxFontSizeMultiplier,
    motion,
    minTouchSize,
  };
}

/**
 * Az összes lehetséges téma (2 séma × 5 akcentus), egyszer, előre kiszámolva.
 * Így ugyanarra a kérésre mindig UGYANAZT az objektumot kapjuk vissza, ezért a
 * React nem számolja újra feleslegesen a stílusokat.
 */
const THEMES = Object.fromEntries(
  (['light', 'dark'] as const).map((scheme) => [
    scheme,
    Object.fromEntries(ACCENTS.map((accent) => [accent, createTheme(scheme, accent)])),
  ]),
) as Record<ColorScheme, Record<AccentName, Theme>>;

export function getTheme(scheme: ColorScheme, accent: AccentName): Theme {
  return THEMES[scheme][accent];
}
