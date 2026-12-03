// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier');

/** A beégetett színek tiltása: minden szín a témából jöjjön (theme.colors.*). */
const NO_HARDCODED_COLORS_MESSAGE =
  'Ne égess be színt! Használd a téma színeit (theme.colors.*). ' +
  'Új nyers színt csak a src/shared/theme/palette.ts-be vehetsz fel.';

module.exports = defineConfig([
  expoConfig,
  // Kikapcsolja a formázási szabályokat – azt a Prettier végzi
  prettierConfig,
  {
    ignores: ['dist/*', '.expo/*', 'coverage/*'],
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
    // Színek csak a palettában lehetnek (a tesztek kivételek: ott ellenőrzünk velük)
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
      ],
    },
  },
]);
