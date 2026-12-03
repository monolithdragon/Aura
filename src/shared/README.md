# shared

Több feature által használt, **üzleti logikától mentes** építőelemek:

- `theme/` – design tokenek, világos/sötét/rendszer téma, akcentus színek (`useTheme`, `useThemedStyles`) – 2. feladat
- `ui/` – alap komponensek: `AppText`, `Screen`, `Button`, `Card`, `TextField`, `Avatar`, `SegmentedControl`, `AccentPicker` – 2. feladat
- `i18n/` – fordítások, nyelvváltás – 3. feladat
- `lib/` – apró segédfüggvények

**Szabályok:**

- A `shared` nem importálhat a `features/` mappából.
- Nyers színt (hex, rgba) csak a `theme/palette.ts` tartalmazhat. Máshol mindig `theme.colors.*` – ezt az ESLint ellenőrzi.
- Kívülről a mappák `index.ts`-éből importálj: `@/shared/theme`, `@/shared/ui`.
