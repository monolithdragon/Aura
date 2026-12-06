// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier');

/** A beégetett színek tiltása: minden szín a témából jöjjön (theme.colors.*). */
const NO_HARDCODED_COLORS_MESSAGE =
  'Ne égess be színt! Használd a téma színeit (theme.colors.*). ' +
  'Új nyers színt csak a src/shared/theme/palette.ts-be vehetsz fel.';

/** A beégetett feliratok tiltása: minden szöveg a fordításokból jöjjön (t('...')). */
const NO_HARDCODED_TEXT_MESSAGE =
  'Ne égess be feliratot! Vedd fel a szöveget a src/shared/i18n/locales/hu.ts-be ' +
  "(és az en.ts-be, de.ts-be), majd használd így: t('kulcs').";

/** Azok a propok, amelyek a felhasználónak megjelenő (vagy felolvasott) szöveget kapnak. */
const TEXT_PROPS =
  '/^(title|label|placeholder|helperText|error|accessibilityLabel|accessibilityHint)$/';

module.exports = defineConfig([
  expoConfig,
  // Kikapcsolja a formázási szabályokat – azt a Prettier végzi
  prettierConfig,
  {
    // A generált fájlokat nem ellenőrizzük: azokat nem mi írjuk (npm run db:types).
    // Az Edge Function-öket a Deno ellenőrzi (npm run functions:check), nem az ESLint.
    ignores: [
      'dist/*',
      '.expo/*',
      'coverage/*',
      'src/infrastructure/supabase/database.types.ts',
      'supabase/functions/**',
    ],
  },
  {
    rules: {
      // console helyett a src/core/logger naplózót használjuk
      'no-console': 'warn',
    },
  },
  {
    // A naplózó az egyetlen hely, ahol a console használata megengedett
    files: ['src/core/logger/**'],
    rules: {
      'no-console': 'off',
    },
  },
  {
    // Színek csak a palettában, feliratok csak a fordításokban lehetnek.
    // (A tesztek kivételek: ott ezekkel ellenőrzünk.)
    // ⚠️ Mindkét tiltás EGY szabályban van: ha két külön blokk állítaná a
    // no-restricted-syntax-et, a második felülírná az elsőt.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/shared/theme/palette.ts', '**/*.test.ts', '**/*.test.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Literal[value=/^#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/]',
          message: NO_HARDCODED_COLORS_MESSAGE,
        },
        {
          selector: 'Literal[value=/^(rgb|hsl)a?[(]/]',
          message: NO_HARDCODED_COLORS_MESSAGE,
        },
        {
          // Betűt tartalmazó szöveg közvetlenül a JSX-ben: <AppText>Mentés</AppText>
          selector: 'JSXText[value=/[A-Za-zÀ-ž]/]',
          message: NO_HARDCODED_TEXT_MESSAGE,
        },
        {
          // Szöveg egy feliratot kapó propban: title="Mentés" vagy title={'Mentés'}.
          // A „>” KÖZVETLEN gyereket jelent, így a t('kulcs') kulcsa nem számít hibának.
          selector:
            `JSXAttribute[name.name=${TEXT_PROPS}] > Literal[value=/[A-Za-zÀ-ž]/], ` +
            `JSXAttribute[name.name=${TEXT_PROPS}] > JSXExpressionContainer > Literal[value=/[A-Za-zÀ-ž]/]`,
          message: NO_HARDCODED_TEXT_MESSAGE,
        },
      ],
    },
  },
]);
