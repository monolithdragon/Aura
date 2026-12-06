# shared

Több feature által használt, **üzleti logikától mentes** építőelemek:

- `theme/` – design tokenek, világos/sötét/rendszer téma, akcentus színek (`useTheme`, `useThemedStyles`); a választás a telefonra mentődik – 2., 4. feladat
- `ui/` – alap komponensek: `AppText`, `Screen`, `Button`, `Card`, `TextField`, `Avatar`, `SegmentedControl`, `RadioList`, `AccentPicker`, `LanguagePicker` – 2., 4. feladat; `SwitchRow` (be/ki kapcsoló), `LoadState` (töltés vagy hiba „Újrapróbálás” gombbal) – 9. feladat
- `i18n/` – többnyelvűség (hu/en/de): fordítások, nyelvválasztás (`useTranslation`, `useLanguage`); a választás a telefonra mentődik – 3., 4. feladat; dátum és szám a nyelv szerint (`formatDateTime`, `formatNumber`), általános hibaüzenet (`errorMessage`) – 9. feladat
- `lib/` – apró segédfüggvények

**Szabályok:**

- A `shared` nem importálhat a `features/` mappából.
- Nyers színt (hex, rgba) csak a `theme/palette.ts` tartalmazhat. Máshol mindig `theme.colors.*` – ezt az ESLint ellenőrzi.
- Felhasználónak szóló szöveg csak az `i18n/locales/` fájljaiban lehet. Máshol mindig `t('kulcs')` – ezt is az ESLint ellenőrzi.
- Új szöveg először a `hu.ts`-be kerül, utána az `en.ts`-be és a `de.ts`-be (a TypeScript szól, ha kimaradt).
- Kívülről a mappák `index.ts`-éből importálj: `@/shared/theme`, `@/shared/ui`, `@/shared/i18n`.
