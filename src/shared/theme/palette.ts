/**
 * Nyers színskálák (primitív tokenek).
 *
 * ⚠️ Ez az EGYETLEN fájl, ahol hex vagy rgba szín állhat. Máshol mindig a
 * szemantikus színeket használd (`theme.colors.accent`, `theme.colors.text` …).
 * Az ESLint a többi fájlban hibát jelez a beégetett színekre.
 *
 * A skálák a Tailwind CSS nyílt (MIT) palettáján alapulnak:
 * 50 = legvilágosabb … 950 = legsötétebb.
 */

export type ColorScale = {
  50: string;
  100: string;
  200: string;
  300: string;
  400: string;
  500: string;
  600: string;
  700: string;
  800: string;
  900: string;
  950: string;
};

/** Meleg szürke – a felületek és szövegek alapja. */
export const stone: ColorScale = {
  50: '#FAFAF9',
  100: '#F5F5F4',
  200: '#E7E5E4',
  300: '#D6D3D1',
  400: '#A8A29E',
  500: '#78716C',
  600: '#57534E',
  700: '#44403C',
  800: '#292524',
  900: '#1C1917',
  950: '#0C0A09',
};

export const violet: ColorScale = {
  50: '#F5F3FF',
  100: '#EDE9FE',
  200: '#DDD6FE',
  300: '#C4B5FD',
  400: '#A78BFA',
  500: '#8B5CF6',
  600: '#7C3AED',
  700: '#6D28D9',
  800: '#5B21B6',
  900: '#4C1D95',
  950: '#2E1065',
};

export const blue: ColorScale = {
  50: '#EFF6FF',
  100: '#DBEAFE',
  200: '#BFDBFE',
  300: '#93C5FD',
  400: '#60A5FA',
  500: '#3B82F6',
  600: '#2563EB',
  700: '#1D4ED8',
  800: '#1E40AF',
  900: '#1E3A8A',
  950: '#172554',
};

export const teal: ColorScale = {
  50: '#F0FDFA',
  100: '#CCFBF1',
  200: '#99F6E4',
  300: '#5EEAD4',
  400: '#2DD4BF',
  500: '#14B8A6',
  600: '#0D9488',
  700: '#0F766E',
  800: '#115E59',
  900: '#134E4A',
  950: '#042F2E',
};

export const rose: ColorScale = {
  50: '#FFF1F2',
  100: '#FFE4E6',
  200: '#FECDD3',
  300: '#FDA4AF',
  400: '#FB7185',
  500: '#F43F5E',
  600: '#E11D48',
  700: '#BE123C',
  800: '#9F1239',
  900: '#881337',
  950: '#4C0519',
};

export const amber: ColorScale = {
  50: '#FFFBEB',
  100: '#FEF3C7',
  200: '#FDE68A',
  300: '#FCD34D',
  400: '#FBBF24',
  500: '#F59E0B',
  600: '#D97706',
  700: '#B45309',
  800: '#92400E',
  900: '#78350F',
  950: '#451A03',
};

/** Hibákhoz és veszélyes műveletekhez. */
export const red: ColorScale = {
  50: '#FEF2F2',
  100: '#FEE2E2',
  200: '#FECACA',
  300: '#FCA5A5',
  400: '#F87171',
  500: '#EF4444',
  600: '#DC2626',
  700: '#B91C1C',
  800: '#991B1B',
  900: '#7F1D1D',
  950: '#450A0A',
};

/** Sikeres műveletekhez. */
export const green: ColorScale = {
  50: '#F0FDF4',
  100: '#DCFCE7',
  200: '#BBF7D0',
  300: '#86EFAC',
  400: '#4ADE80',
  500: '#22C55E',
  600: '#16A34A',
  700: '#15803D',
  800: '#166534',
  900: '#14532D',
  950: '#052E16',
};

export const white = '#FFFFFF';

/** Félig átlátszó sötétítés (pl. felugró ablak mögött). */
export const overlay = {
  light: 'rgba(12, 10, 9, 0.45)',
  dark: 'rgba(0, 0, 0, 0.6)',
};

/** Árnyékok (CSS `box-shadow` formátum, a React Native `boxShadow` stílusához). */
export const shadow = {
  light: {
    sm: '0px 1px 2px rgba(28, 25, 23, 0.08)',
    md: '0px 4px 12px rgba(28, 25, 23, 0.10)',
    lg: '0px 12px 32px rgba(28, 25, 23, 0.14)',
  },
  dark: {
    sm: '0px 1px 2px rgba(0, 0, 0, 0.40)',
    md: '0px 4px 12px rgba(0, 0, 0, 0.50)',
    lg: '0px 12px 32px rgba(0, 0, 0, 0.60)',
  },
};
