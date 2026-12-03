import {
  amber,
  blue,
  type ColorScale,
  green,
  overlay,
  red,
  rose,
  stone,
  teal,
  violet,
  white,
} from './palette';

export type ColorScheme = 'light' | 'dark';

/** A választható akcentus színek. Az első az alapértelmezett. */
export const ACCENTS = ['violet', 'blue', 'teal', 'rose', 'amber'] as const;
export type AccentName = (typeof ACCENTS)[number];

const ACCENT_SCALES: Record<AccentName, ColorScale> = { violet, blue, teal, rose, amber };

/**
 * Világos témában a fehér szöveg csak elég sötét akcentuson olvasható jól.
 * A türkiz, a rózsa és a borostyán 600-as árnyalata ehhez túl világos,
 * ezért náluk a 700-ast használjuk. (A contrast.test.ts ezt ellenőrzi.)
 */
const LIGHT_ACCENT_SHADE: Record<AccentName, 600 | 700> = {
  violet: 600,
  blue: 600,
  teal: 700,
  rose: 700,
  amber: 700,
};

/**
 * Szemantikus színek: a szín SZEREPÉT nevezik meg, nem a kinézetét.
 * A komponensek mindig ezeket használják, így a téma és az akcentus
 * cseréjekor minden magától átszíneződik.
 */
export type ColorTokens = {
  /** A képernyő háttere */
  background: string;
  /** Kártyák, beviteli mezők háttere */
  surface: string;
  /** Kiemelt felület (pl. felugró panel) */
  surfaceRaised: string;
  /** Halvány elválasztó vonal (díszítés) */
  border: string;
  /** Jól látható keret (pl. beviteli mező) – min. 3:1 kontraszt */
  borderStrong: string;
  /** Fő szövegszín */
  text: string;
  /** Másodlagos szöveg (leírás, időbélyeg) */
  textSecondary: string;
  /** Halvány szöveg (helykitöltő, letiltott elem) */
  textMuted: string;
  /** A választott akcentus szín (fő gomb, link, kiemelés) */
  accent: string;
  /** Szöveg és ikon akcentus színű háttéren */
  onAccent: string;
  /** Halvány akcentus háttér (pl. kijelölés, saját üzenetbuborék) */
  accentSoft: string;
  /** Szöveg halvány akcentus háttéren */
  onAccentSoft: string;
  /** Hiba, veszélyes művelet */
  danger: string;
  /** Szöveg hiba színű háttéren */
  onDanger: string;
  /** Sikeres művelet */
  success: string;
  /** Figyelmeztetés */
  warning: string;
  /** Sötétítés felugró ablak mögött */
  overlay: string;
};

/** Monogramos avatar háttér- és betűszíne. */
export type AvatarColor = { background: string; foreground: string };

/** Az avatarok színei nem az akcentustól függenek, hanem a névtől (lásd avatarUtils.ts). */
const AVATAR_SCALES: readonly ColorScale[] = [violet, blue, teal, rose, amber, green];

export function buildColors(scheme: ColorScheme, accentName: AccentName): ColorTokens {
  const a = ACCENT_SCALES[accentName];

  if (scheme === 'light') {
    const shade = LIGHT_ACCENT_SHADE[accentName];
    return {
      background: stone[50],
      surface: white,
      surfaceRaised: white,
      border: stone[200],
      borderStrong: stone[500],
      text: stone[900],
      textSecondary: stone[600],
      textMuted: stone[500],
      accent: a[shade],
      onAccent: white,
      accentSoft: a[100],
      onAccentSoft: a[800],
      danger: red[600],
      onDanger: white,
      success: green[700],
      warning: amber[700],
      overlay: overlay.light,
    };
  }

  return {
    background: stone[950],
    surface: stone[900],
    surfaceRaised: stone[800],
    border: stone[800],
    borderStrong: stone[500],
    text: stone[50],
    textSecondary: stone[400],
    textMuted: stone[500],
    accent: a[400],
    onAccent: a[950],
    accentSoft: a[900],
    onAccentSoft: a[100],
    danger: red[400],
    onDanger: red[950],
    success: green[400],
    warning: amber[400],
    overlay: overlay.dark,
  };
}

export function buildAvatarColors(scheme: ColorScheme): readonly AvatarColor[] {
  return AVATAR_SCALES.map((scale) =>
    scheme === 'light'
      ? { background: scale[100], foreground: scale[800] }
      : { background: scale[800], foreground: scale[100] },
  );
}
