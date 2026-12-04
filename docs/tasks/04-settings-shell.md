# 4. feladat – Beállítások képernyő és mentés (`feature/settings-shell`)

|                       |                             |
| --------------------- | --------------------------- |
| **Git ág**            | `feature/settings-shell`    |
| **Előző feladat**     | 3. `feature/i18n` ✅        |
| **Következő feladat** | 5. `feature/supabase-setup` |
| **Becsült idő**       | 3–4 óra                     |
| **Nehézség**          | ⭐⭐☆☆☆                     |

---

## 1. Cél és miért

Az Aura kap egy **Beállítások** képernyőt, és **megjegyzi** a felhasználó választásait.

A feladat végére:

- ✅ a kezdőképernyőn van egy **Beállítások** gomb, ami egy saját képernyőre visz, fejléccel és „vissza” nyíllal;
- ✅ a Beállításokban választható a **téma** (Rendszer / Világos / Sötét), az **akcentus szín** és a **nyelv**;
- ✅ a nyelvlista **akadálymentes rádiógombos lista**: minden nyelv a saját nevén, alatta halványan a felület nyelvén is (pl. „Deutsch – Német”), a „Rendszer” alatt pedig az, hogy most melyik nyelvet választja a telefon;
- ✅ a választás **a telefonra mentődik**: az app bezárása és újranyitása után is megmarad, és induláskor **nem villan fel** a rossz téma vagy nyelv;
- ✅ a **Névjegy** részben látszik az app verziószáma (erre épül majd a 8. feladat rejtett belépése);
- ✅ eltűnik a két `TODO(4. feladat)` a `themeStore`-ból és a `languageStore`-ból;
- ✅ **javítjuk** a 3. feladatból bent maradt tesztfájl-hibát (lásd [3. lépés](#3-lépés--javítás-a-3-feladatból-a-nyelvváltás-tesztje)).

**Miért most?** A téma és a nyelv már működik, de minden indításkor elfelejtődik. Ezt a hiányt most a legolcsóbb pótolni. Közben lerakjuk a **helyi tárolás** alapját is. Az 5. feladatban a Supabase is erre a tárolóra építhet, amikor a bejelentkezést kell megjegyeznie.

> 💬 **A meghozott döntések** (az [ARCHITECTURE.md 3. fejezetébe](../ARCHITECTURE.md#3-meghozott-döntések) is bekerült egy új sor):
>
> - **A mentés helye az expo-sqlite kulcs–érték tára.** Expo Go-ban is fut, és **szinkron**, ezért nincs villanás induláskor. Az összevetés a [3. fejezetben](#miért-az-expo-sqlite-a-három-lehetőség) van.
> - **Csak a téma, az akcentus és a nyelv mentődik, és csak a telefonra.** A szerverre semmi nem kerül.
> - **A mentett adatban sem bízunk meg vakon.** Betöltéskor ellenőrizzük. Ami hibás, az az alapértékre áll vissza, így egy sérült érték sem omlasztja össze az appot.
> - **A Beállítások natív fejlécet kap.** A „vissza” nyíl, az Android vissza-gombja, az iOS visszahúzó gesztusa és a képernyőolvasó maguktól működnek.
> - **A verziószám az `app.json`-ból jön.** Fejlesztés közben mellette a környezet is látszik („1.0.0 · development”), éles buildben csak a szám.

---

## 2. Előfeltételek

- A **3. feladat kész**, és be van olvasztva a `main`-be.
- `npm run validate` a `main` ágon zöld. Most **`Tests: 76 passed`**-et ír, nem 68-at. Ez egy apró hiba következménye, a [3. lépésben](#3-lépés--javítás-a-3-feladatból-a-nyelvváltás-tesztje) kijavítjuk.
- Az emulátor vagy az Expo Go a telefonon működik.

Egy új npm csomag lesz: **expo-sqlite**.

---

## 3. Háttértudás (röviden)

| Fogalom                              | Magyarázat                                                                                                                                                                                            |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Mentés (perzisztencia)**           | Az állapot elmentése a telefonra, hogy az app bezárása után is megmaradjon. A Zustand **`persist`** kiegészítője minden változáskor ment, induláskor pedig visszatölt                                 |
| **Visszatöltés (hydration)**         | Induláskor a mentett adat visszaolvasása a store-ba. Szinkron tárnál ez azonnal megtörténik, még az első képernyő kirajzolása előtt                                                                   |
| **Szinkron / aszinkron**             | **Szinkron:** a függvény azonnal visszaadja az eredményt. **Aszinkron:** az eredmény „majd később” jön (Promise), addig a kód továbbfut, és a képernyő még a régi értékkel rajzolódhat ki             |
| **expo-sqlite kulcs–érték tár**      | Az expo-sqlite csomag egyszerű „szótára”: egy szöveget ment egy kulcs alá (`setItemSync('aura.theme', '…')`). A háttérben egy kis SQLite adatbázis van a telefonon                                    |
| **`partialize`**                     | Megmondja, a store melyik részét mentjük. Csak az értékeket (`mode`, `accent`) mentjük, a függvényeket (`setMode`) nem                                                                                |
| **`version` / `migrate`**            | A mentett adat „alakjának” verziószáma. Ha egyszer megváltozik (pl. új mező kerül bele), a `migrate` függvény alakítja át a régi adatot az újra                                                       |
| **`merge` + zod**                    | Betöltéskor a `merge` fésüli össze a mentett adatot az alapállapottal. Mi itt ellenőrizzük is (zod): ami érvénytelen, az az alapértékre áll vissza                                                    |
| **Mock**                             | Teszthez készült helyettesítő egy valódi modul helyett. A `jest.mock('modul', () => …)` cseréli ki                                                                                                    |
| **`setupFiles`**                     | A Jest ezeket a fájlokat minden tesztfájl előtt lefuttatja. Ide kerülnek a mindenhol szükséges mockok és beállítások                                                                                  |
| **Natív fejléc**                     | A navigációs sáv a képernyő tetején, címmel és „vissza” nyíllal. A képernyő a `<Stack.Screen options={{ … }} />`-nel kapcsolja be                                                                     |
| **Típusos útvonalak (typed routes)** | Az Expo Router az `src/app` fájljaiból típusokat generál (`.expo/types/router.d.ts`). Így egy elgépelt útvonalnál (`/setings`) a TypeScript hibát jelez. Ezt a fájlt az **`npx expo start`** frissíti |

### Hogyan áll össze?

```mermaid
flowchart LR
  UI["Beállítások képernyő"] -->|"setMode() / setPreference()"| ST["themeStore · languageStore<br/>(Zustand + persist)"]
  ST -->|"JSON mentés"| KV["keyValueStorage<br/>(adapter)"]
  KV --> DB[("expo-sqlite<br/>a telefonon")]
  DB -.->|"induláskor szinkron visszatöltés<br/>+ ellenőrzés (zod)"| ST
  ST --> PR["ThemeProvider · I18nProvider"] --> APP["minden képernyő"]
```

1. A felhasználó választ a Beállításokban. A store (pl. `useThemeStore`) frissül, és **a képernyő azonnal átvált**, ugyanúgy, mint eddig.
2. A `persist` minden változás után JSON-ként **elmenti** az értékeket a `keyValueStorage`-on keresztül.
3. Az app következő indításakor a `persist` **szinkron visszaolvassa és ellenőrzi** a mentett értékeket, még mielőtt bármi megjelenne a képernyőn.

### Miért az expo-sqlite? (a három lehetőség)

|                                    | A) AsyncStorage                                               | **B) expo-sqlite kulcs–érték tár ✅**                                      | C) MMKV                                                        |
| ---------------------------------- | ------------------------------------------------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Expo Go-ban fut?                   | ✅                                                            | ✅                                                                         | ❌ Saját build kell (17. feladat)                              |
| Szinkron olvasás (nincs villanás)? | ❌ Aszinkron: villanás, vagy várakoztatni kell az indítóképet | ✅                                                                         | ✅                                                             |
| Supabase munkamenet (5. feladat)   | Régebbi útmutatók használják                                  | **Az Expo hivatalos Supabase-útmutatója ezt használja**                    | Külön illesztés kell                                           |
| Sebesség                           | Jó                                                            | Jó (beállításokhoz bőven elég)                                             | A leggyorsabb                                                  |
| Mikor jó választás?                | Ha csak aszinkron tár elérhető                                | **Most:** Expo Go + szinkron + egyetlen tár a beállításoknak és az authnak | Ha sok adatot kell nagyon gyorsan írni (most nem ez a helyzet) |

> 💡 Mivel az expo-sqlite csak a `keyValueStorage.ts` adapterben szerepel, egy későbbi csere (pl. MMKV-ra) **egyetlen fájl** módosítása lenne.

### Két tudnivaló, ami nem magától értetődő

**1. Miért fontos, hogy a tár szinkron?** A 3. feladat `i18n.ts`-e induláskor ezt olvassa: `useLanguageStore.getState().preference`. Szinkron tárnál ekkorra a mentett nyelv már be van töltve, így az első képernyő **rögtön a helyes nyelven** jelenik meg. Aszinkron tárnál egy pillanatra az alapértelmezés látszana (pl. világos téma), utána váltana át sötétre. Ez a „villanás”.

**2. Miért ellenőrizzük a saját mentett adatunkat?** A telefonon tárolt adat is megsérülhet, vagy elavulhat. Képzeld el, hogy egyszer kivesszük a „Borostyán” akcentust. Akinél ez van elmentve, annál a `getTheme()` nem találna témát, és az app **minden indításkor összeomlana**, amíg újra nem telepíti. Ezért betöltéskor a zod mezőnként ellenőriz: a hibás mező az alapértékre áll vissza, a jó mezők megmaradnak.

---

## 4. Lépésről lépésre

> 💡 Minden parancsot a **VS Code termináljában** futtass, az `Aura` mappában. A fájlok teljes tartalma az [5. fejezetben](#5-fájlok-részletezése) van. Mindig **másold be az egészet**, ne gépeld újra.

### 1. lépés – Új ág és a feladatleírás

```powershell
git switch main
git pull
git switch -c feature/settings-shell
git add docs
git commit -m "docs: add task 04 settings shell and record storage decision"
```

Az első commit ezt a feladatleírást és az `ARCHITECTURE.md` két változását menti: az új „Helyi tárolás” döntést, és egy elavult `renderWithTheme` említés javítását.

### 2. lépés – Az expo-sqlite telepítése

```powershell
npx expo install expo-sqlite
```

Elvárt verzió (a `package.json`-ban): `expo-sqlite` **58.0.x** (`~58.0.18`).

A telepítés végén ugyanazt az üzenetet látod, mint a 3. feladatban:

```text
Cannot automatically write to dynamic config at: app.config.ts
Add the following to your Expo config
{ "plugins": [ "expo-sqlite" ] }
```

Ez **várható**. Az `app.json` `"plugins"` listájának **végére** (az `expo-localization` blokkja után) vedd fel: `"expo-sqlite"` ([5. fejezet](#appjson-módosítás)).

> **Mit csinál ez a plugin?** Beállítások nélkül most még semmit. Az Expo ettől függetlenül kéri, és később ide kerülhetnek az expo-sqlite build-beállításai (pl. az adatbázis titkosítása). Az Expo Go a plugineket figyelmen kívül hagyja, a kulcs–érték tár ott is működik.

```powershell
git add package.json package-lock.json app.json
git commit -m "chore: add expo-sqlite for on-device storage"
```

### 3. lépés – Javítás a 3. feladatból: a nyelvváltás tesztje

A 3. feladatnál az `src/shared/i18n/I18nProvider.test.tsx` fájlba véletlenül a `locales.test.ts` tartalma került. Ellenőrizd:

```powershell
git diff --no-index --stat src/shared/i18n/locales.test.ts src/shared/i18n/I18nProvider.test.tsx
```

Ha **nem ír ki semmit**, a két fájl betűre azonos. Ezért fut most 76 teszt 68 helyett: a fordítások ellenőrzése kétszer fut le, a nyelvváltás 3 tesztje pedig egyszer sem. Most ez a teszt különösen fontos, mert ebben a feladatban a nyelv mentődni fog.

Cseréld le az `I18nProvider.test.tsx` tartalmát a helyesre ([5. fejezet](#srcsharedi18ni18nprovidertesttsx)).

```powershell
npm test
```

Elvárt eredmény: `Tests: 68 passed, 68 total` (12 tesztfájl).

> 💡 **Hogyan kerülheted el legközelebb?** Új fájl létrehozása után nézd meg a VS Code fülén a fájl nevét, mielőtt beilleszted a tartalmat. A fájl tetején lévő `import`-ok is árulkodók: az `I18nProvider.test.tsx` a `renderWithProviders`-t importálja, a `locales.test.ts` nem.

```powershell
git add src/shared/i18n/I18nProvider.test.tsx
git commit -m "test: restore i18n provider tests"
```

### 4. lépés – A téma és a nyelv mentése

**4/a. A tesztek előkészítése.** Az expo-sqlite natív modul, a Jest pedig nem telefonon fut. Ha egy teszt ilyenkor megpróbálná használni, ezt a hibát kapnád: _„TypeError: \_ExpoSQLite.default.NativeDatabase is not a constructor”_. Ezért a tesztek egy memóriában tároló helyettesítőt (mockot) kapnak.

- Hozd létre a projekt gyökerében (a `package.json` mellett) a **`jest.setup.ts`** fájlt ([5. fejezet](#jestsetupts)).
- A `package.json` `"jest"` részébe vedd fel a `"setupFiles"` sort ([5. fejezet](#packagejson-módosítás)).

**4/b. Új és módosított fájlok** ([5. fejezet](#srcinfrastructurestoragekeyvaluestoragets)):

| Fájl                                            | Mi változik?                                                            |
| ----------------------------------------------- | ----------------------------------------------------------------------- |
| `src/infrastructure/storage/keyValueStorage.ts` | 🆕 Adapter az expo-sqlite kulcs–érték tára köré                         |
| `src/shared/theme/theme.ts`                     | ✏️ Új `THEME_MODES` lista (a témamódok egy helyen)                      |
| `src/shared/theme/index.ts`                     | ✏️ A `THEME_MODES` exportja                                             |
| `src/shared/theme/themeStore.ts`                | ✏️ `persist` + a mentett adat ellenőrzése. Eltűnik a `TODO(4. feladat)` |
| `src/shared/theme/themeStore.test.ts`           | 🆕 Mentés, visszatöltés, hibás és sérült adat                           |
| `src/shared/i18n/languages.ts`                  | ✏️ Új `LANGUAGE_PREFERENCES` lista (Rendszer + a nyelvek)               |
| `src/shared/i18n/languageStore.ts`              | ✏️ `persist` + ellenőrzés. Eltűnik a `TODO(4. feladat)`                 |
| `src/shared/i18n/languageStore.test.ts`         | 🆕 Mentés, visszatöltés, nem támogatott nyelv                           |

```powershell
npm run typecheck
npm test
```

Elvárt eredmény: a típusellenőrzés hiba nélkül lefut, és `Tests: 75 passed, 75 total` (14 tesztfájl: 68 + 7 új).

> Ha a teszt közben ezt látod: `(node:…) ExperimentalWarning: localStorage is not available because --localstorage-file was not provided.` – **nem hiba**. A Node.js újabb verziói figyelmeztetnek, amikor a Zustand `persist` alapbeállítása egyszer belenéz a böngészős `localStorage`-ba. Mi a saját tárunkat adjuk meg, így ennek nincs hatása.

> 🔍 **Próbáld ki, hogy az ellenőrzés véd:** a `themeStore.ts`-ben a
>
> ```ts
>   mode: z.enum(THEME_MODES).catch(DEFAULT_THEME_MODE),
> ```
>
> sorból töröld a `.catch(DEFAULT_THEME_MODE)` részt, és futtasd: `npm test -- themeStore`. Egy teszt elbukik:
>
> ```text
> -   "accent": "teal",
> +   "accent": "violet",
> ```
>
> A mentett `mode` hibás volt (`'lila'`), és `.catch` nélkül emiatt az egész mentett adat elveszett, a jó `accent` is. A `.catch` miatt csak a hibás mező áll vissza alapértékre. **Utána tedd vissza a `.catch(DEFAULT_THEME_MODE)` részt!**

```powershell
git add jest.setup.ts package.json src
git commit -m "feat: persist theme and language choice on the device"
```

### 5. lépés – Rádiógombos lista és nyelvválasztó

**5/a. Új szövegek.** Cseréld le a három fordításfájlt: `hu.ts`, `en.ts`, `de.ts` ([5. fejezet](#srcsharedi18nlocaleshuts)). Új kulcsok: `language.systemDescription`, `language.names.*` és a `settings.*` csoport.

**5/b. Új és módosított fájlok** ([5. fejezet](#srcsharedi18nuselanguagets)):

| Fájl                                                       | Mi változik?                                                                 |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `src/shared/i18n/useLanguage.ts`                           | ✏️ Új hook: `useSystemLanguage()` – melyik nyelvet választaná a „Rendszer”   |
| `src/shared/i18n/index.ts`                                 | ✏️ Az új `LANGUAGE_PREFERENCES` és `useSystemLanguage` exportja              |
| `src/shared/ui/RadioList.tsx`                              | 🆕 Általános rádiógombos lista (felirat + nem kötelező leírás)               |
| `src/shared/ui/RadioList.test.tsx`                         | 🆕 Bejelölt állapot, érintés                                                 |
| `src/shared/ui/LanguagePicker.tsx`                         | 🆕 A nyelvválasztó, a `RadioList`-re építve                                  |
| `src/shared/ui/index.ts`                                   | ✏️ Az új komponensek exportja                                                |
| `src/features/design-showcase/ui/DesignShowcaseScreen.tsx` | ✏️ A közös listákat használja, és a Nyelv kártyán az új `LanguagePicker` van |

> 💡 **Miért kellett a `THEME_MODES` és a `LANGUAGE_PREFERENCES` a `shared`-be?** A kirakatban eddig saját listák voltak. Most a Beállítások is használja őket, és a mentett adat ellenőrzése (zod) is. Egy lista egy helyen: ha egyszer bővül, mindenhol egyszerre változik.

```powershell
npm run typecheck
npm run lint
npm test
```

Elvárt eredmény: nincs típus- és lint-hiba, és `Tests: 77 passed, 77 total` (15 tesztfájl).

```powershell
git add src
git commit -m "feat: add radio list and language picker"
```

### 6. lépés – A Beállítások képernyő

**6/a. Új és módosított fájlok** ([5. fejezet](#srccoreconfigappinfots)):

| Fájl                                               | Mi változik?                                                         |
| -------------------------------------------------- | -------------------------------------------------------------------- |
| `src/core/config/appInfo.ts`                       | 🆕 A verziószám (az `app.json`-ból) és a Névjegyben megjelenő szöveg |
| `src/features/settings/ui/SettingsScreen.tsx`      | 🆕 A képernyő: Megjelenés, Nyelv, Névjegy                            |
| `src/features/settings/ui/SettingsScreen.test.tsx` | 🆕 Csoportok, verzió, téma- és nyelvváltás mentéssel                 |
| `src/app/settings/index.tsx`                       | 🆕 Az útvonal (`/settings`): fejléc + a képernyő                     |
| `src/app/_layout.tsx`                              | ✏️ A fejléc színei a témából                                         |
| `src/app/index.tsx`                                | ✏️ Új **Beállítások** gomb; `useRouter()` a navigációhoz             |
| `src/__tests__/HomeScreen.test.tsx`                | ✏️ Új teszt: a gomb a `/settings`-re visz                            |

> ⚠️ **Az `src/app/settings/` egy mappa, benne `index.tsx`.** Így lesz az útvonal `/settings`. Később ide kerülnek a további beállítás-oldalak is (pl. értesítések, app-zár).

**6/b. Indítsd el az appot – még a típusellenőrzés ELŐTT:**

```powershell
npx expo start -c
```

> **Miért ebben a sorrendben?** Az `npx expo start` frissíti a `.expo/types/router.d.ts` fájlt, amiből a TypeScript tudja, milyen útvonalak vannak. Amíg ez nem frissül, a `typecheck` azt hiszi, hogy `/settings` nem létezik: _„Argument of type '"/settings"' is not assignable …”_. Mivel a `git push` előtt a `pre-push` hook is futtat típusellenőrzést, a push is elakadna.

**Próbáld ki kézzel:**

1. **Navigáció:** a kezdőképernyőn koppints a **Beállítások** gombra. Megnyílik a képernyő, fölül „Beállítások” címmel és egy akcentus színű „vissza” nyíllal. A nyíl és az Android vissza-gombja is visszavisz.
2. **Téma:** válaszd a **Sötét** módot. Az egész app azonnal elsötétül, a fejléc is. Válts **Türkiz** akcentusra: a kiválasztott mód gombja és a rádiógombok színe is átvált.
3. **Nyelv:** koppints a **Deutsch** sorra. Minden németre vált, a fejléc címe is („Einstellungen”). A nyelvek alatt most németül látszik a nevük („Ungarisch”, „Englisch”).
4. **Rendszer sor:** alatta ez áll: _„Folgt deinem Telefon (jetzt: Magyar)”_ (magyar telefonon). Válts vissza **Magyar**-ra: _„A telefon nyelvét követi (most: Magyar)”_.
5. **Névjegy:** _Verzió – 1.0.0 · development_.
6. **A legfontosabb – mentés:** állíts be valami feltűnőt: **Sötét**, **Rózsa**, **English**. Utána **zárd be teljesen** az Expo Go-t (Android: a „legutóbbi alkalmazások” listájából húzd ki), és nyisd meg újra a projektet. Az app **rögtön** sötétben, rózsaszín akcentussal és angolul indul, világos villanás nélkül.
7. **Kirakat:** a kezdőképernyőről nyisd meg a **Design system**-et. A Nyelv kártyán már az új rádiógombos lista van.
8. **(Ajánlott) Képernyőolvasó:** kapcsold be a TalkBacket, és érints meg egy nyelvsort. Ilyesmit mond: _„English, Angol, kijelölve, választógomb”_ (a pontos szöveg telefononként eltér).
9. Végül állítsd vissza, ami neked kényelmes (pl. **Rendszer** téma és nyelv).

Állítsd le az appot (**Ctrl + C**), majd:

```powershell
npm run typecheck
npm test
```

Elvárt eredmény: `Tests: 82 passed, 82 total` (16 tesztfájl).

```powershell
git add src
git commit -m "feat: add settings screen with about section"
```

### 7. lépés – A mappák leírása

Cseréld le az `src/infrastructure/README.md` ([5. fejezet](#srcinfrastructurereadmemd)) és az `src/shared/README.md` ([5. fejezet](#srcsharedreadmemd)) tartalmát.

```powershell
git add src/infrastructure/README.md src/shared/README.md
git commit -m "docs: describe storage folder and new ui components"
```

### 8. lépés – Végső ellenőrzés és beolvasztás

```powershell
npm run validate
```

**Mindennek zöldnek kell lennie** (`Tests: 82 passed`, 16 tesztfájl). Utána nézd végig a [Definition of Done](#6-ellenőrzés--definition-of-done) listát.

Feltöltés és Pull Request:

```powershell
git push -u origin feature/settings-shell
```

1. A GitHubon nyiss egy **Pull Requestet** (`feature/settings-shell` → `main`).
2. Várd meg, amíg a **CI zöld** lesz.
3. Kattints a _Merge pull request_ gombra.

Utána helyben:

```powershell
git switch main
git pull
git branch -d feature/settings-shell
```

---

## 5. Fájlok részletezése

### A projekt szerkezete a feladat végén

Csak az új (🆕) és a módosított (✏️) fájlok:

```text
Aura/
├── docs/
│   ├── ARCHITECTURE.md                         ✏️ (új döntés: helyi tárolás)
│   └── tasks/04-settings-shell.md              🆕 (ez a fájl)
├── src/
│   ├── __tests__/HomeScreen.test.tsx           ✏️
│   ├── app/
│   │   ├── _layout.tsx                         ✏️ (a fejléc színei)
│   │   ├── index.tsx                           ✏️ (Beállítások gomb)
│   │   └── settings/
│   │       └── index.tsx                       🆕
│   ├── core/config/
│   │   └── appInfo.ts                          🆕
│   ├── features/
│   │   ├── design-showcase/ui/
│   │   │   └── DesignShowcaseScreen.tsx        ✏️
│   │   └── settings/ui/
│   │       ├── SettingsScreen.test.tsx         🆕
│   │       └── SettingsScreen.tsx              🆕
│   ├── infrastructure/
│   │   ├── README.md                           ✏️
│   │   └── storage/
│   │       └── keyValueStorage.ts              🆕
│   └── shared/
│       ├── README.md                           ✏️
│       ├── i18n/
│       │   ├── I18nProvider.test.tsx           ✏️ (javítás)
│       │   ├── index.ts                        ✏️
│       │   ├── languages.ts                    ✏️
│       │   ├── languageStore.test.ts           🆕
│       │   ├── languageStore.ts                ✏️
│       │   ├── useLanguage.ts                  ✏️
│       │   └── locales/
│       │       ├── de.ts                       ✏️
│       │       ├── en.ts                       ✏️
│       │       └── hu.ts                       ✏️
│       ├── theme/
│       │   ├── index.ts                        ✏️
│       │   ├── theme.ts                        ✏️
│       │   ├── themeStore.test.ts              🆕
│       │   └── themeStore.ts                   ✏️
│       └── ui/
│           ├── index.ts                        ✏️
│           ├── LanguagePicker.tsx              🆕
│           ├── RadioList.test.tsx              🆕
│           └── RadioList.tsx                   🆕
├── app.json                                    ✏️ (expo-sqlite plugin)
├── jest.setup.ts                               🆕
├── package.json                                ✏️ (expo-sqlite, jest.setupFiles)
└── package-lock.json                           ✏️
```

**Import konvenció** (ugyanaz, mint eddig):

- Más mappából a „kirakaton” keresztül: `import { RadioList } from '@/shared/ui'`.
- Mappán belül relatívan: `import { useLanguageStore } from './languageStore'`.
- Az `infrastructure`-nek nincs kirakata, onnan a fájlt közvetlenül importáljuk: `@/infrastructure/storage/keyValueStorage`.

---

### `app.json` módosítás

**Cél:** az expo-sqlite plugin felvétele. Csak a `"plugins"` lista változik, a többi rész maradjon, ahogy van:

```json
{
  "expo": {
    "plugins": [
      "expo-router",
      [
        "expo-splash-screen",
        {
          "backgroundColor": "#208AEF",
          "image": "./assets/images/splash-icon.png",
          "imageWidth": 76
        }
      ],
      [
        "expo-localization",
        {
          "supportedLocales": ["hu", "en", "de"],
          "supportsRTL": false
        }
      ],
      "expo-sqlite"
    ]
  }
}
```

> ⚠️ Figyelj a vesszőre: az `expo-localization` blokkját lezáró `]` után **vessző** kell, mert utána még jön egy elem.

---

### `package.json` módosítás

**Cél:** a Jest minden tesztfájl előtt futtassa le a `jest.setup.ts`-t. Csak a `"jest"` rész változik (az `expo-sqlite` sort a `dependencies` részbe az `npx expo install` már beírta):

```json
  "jest": {
    "preset": "jest-expo",
    "resolver": "react-native-reanimated/jest/resolver",
    "setupFiles": [
      "<rootDir>/jest.setup.ts"
    ],
    "moduleNameMapper": {
      "^@/(.*)$": "<rootDir>/src/$1"
    }
  },
```

> A `<rootDir>` a projekt gyökere (ahol a `package.json` van). A jest-expo saját beállítófájljai ettől függetlenül továbbra is lefutnak, a Jest a kettőt összefűzi.
>
> A `"setupFiles"` tömböt a Prettier szándékosan több sorba tördeli: a `package.json`-t ugyanúgy formázza, ahogy az npm is írná.

---

### `jest.setup.ts`

**Cél:** két dolog, ami minden teszthez kell: a környezet (`.env`) értéke és a memóriában tároló expo-sqlite.

```ts
/**
 * Jest beállítás – minden tesztfájl előtt lefut (package.json → jest.setupFiles).
 */

/**
 * A Jest nem olvassa be a .env.local fájlt (a CI-ban nincs is ilyen), ezért a tesztek
 * környezetét itt adjuk meg. E nélkül az env.ts-t importáló kód hibát dobna.
 */
process.env.EXPO_PUBLIC_APP_ENV = 'development';

/**
 * Az expo-sqlite natív modul: a telefonon SQLite adatbázisba ír, a tesztkörnyezetben
 * viszont nincs telefon, ezért ott hibát dobna. Helyette egy MEMÓRIÁBAN tároló változatot
 * kapnak a tesztek. Ugyanúgy működik, de minden tesztfájl üres tárral indul.
 */
jest.mock('expo-sqlite/kv-store', () => {
  const data = new Map<string, string>();
  const storage = {
    getItemSync: (key: string) => data.get(key) ?? null,
    setItemSync: (key: string, value: string) => {
      data.set(key, value);
    },
    removeItemSync: (key: string) => data.delete(key),
    clearSync: () => {
      data.clear();
      return true;
    },
  };
  return { __esModule: true, default: storage, Storage: storage, AsyncStorage: storage };
});
```

**Mire figyelj?**

- **Miért kell a `EXPO_PUBLIC_APP_ENV`?** A Névjegy a környezetet is kiírja, ezért a Beállítások képernyő importálja az `env.ts`-t. Ez lesz az első teszt, amelyik ezt teszi. A Jest viszont nem olvassa a `.env.local`-t (a CI-ban pedig ilyen fájl nincs is), így az `env.ts` hibát dobna: _„Hibás környezeti beállítás (.env)”_.
- **Miért az expo-sqlite-ot mockoljuk, és nem a saját `keyValueStorage`-unkat?** Így a tesztekben a saját adapterünk kódja is lefut (a hibakezeléssel együtt), csak a legalsó, natív réteg helyett dolgozik a memória.
- **`new Map()`:** egy beépített kulcs–érték tároló a memóriában. Pont az, amire a mockhoz szükség van.

---

### `src/infrastructure/storage/keyValueStorage.ts`

**Cél:** az _Adapter_ minta, ugyanúgy, mint a 3. feladat `deviceLanguages.ts`-e: az expo-sqlite csak ebben a fájlban szerepel.

```ts
import Storage from 'expo-sqlite/kv-store';

import { createLogger } from '@/core/logger/logger';

const logger = createLogger('keyValueStorage');

/**
 * Egyszerű kulcs–érték tár: szöveget ment egy kulcs alá a telefonon.
 * A metódusok SZINKRONOK (azonnal visszatérnek), ezért a mentett beállítások már az első
 * képernyő kirajzolása előtt betöltődnek. Így nem villan fel a rossz téma vagy nyelv.
 *
 * A Zustand `persist` is ilyen alakú tárat vár, ezért közvetlenül átadható neki.
 */
export type KeyValueStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
};

/**
 * Adapter az expo-sqlite kulcs–érték tára köré: az expo-sqlite csak ebben a fájlban szerepel.
 *
 * Egy tárolási hiba (pl. betelt a telefon tárhelye) soha nem omlasztja össze az appot:
 * naplózzuk, és az app az alapértékekkel, illetve mentés nélkül megy tovább.
 */
export const keyValueStorage: KeyValueStorage = {
  getItem: (key) => {
    try {
      return Storage.getItemSync(key);
    } catch (error) {
      logger.warn('A mentett érték nem olvasható', { key, error });
      return null;
    }
  },
  setItem: (key, value) => {
    try {
      Storage.setItemSync(key, value);
    } catch (error) {
      logger.warn('Az érték nem menthető', { key, error });
    }
  },
  removeItem: (key) => {
    try {
      Storage.removeItemSync(key);
    } catch (error) {
      logger.warn('A mentett érték nem törölhető', { key, error });
    }
  },
};
```

**Mire figyelj?**

- **`try … catch`:** ha a mentés nem sikerül, az app nem omlik össze, csak egy figyelmeztetés kerül a naplóba. A választás ilyenkor az app bezárásáig él.
- **A naplóba csak a kulcs kerül** (pl. `aura.theme`), az érték nem. Ez most nem titok, de a szabály minden naplóra érvényes: személyes adat nem kerülhet bele ([ARCHITECTURE.md 8. fejezet](../ARCHITECTURE.md#8-biztonsági-modell)).
- **Szinkron hívás:** az első `getItemSync` megnyitja a kis adatbázist. Ez a telefonon néhány ezredmásodperc, és csak egyszer, indításkor történik meg.

---

### `src/shared/theme/theme.ts`

**Változás:** a `ThemeMode` típus egy `THEME_MODES` listából készül. A lista kell a Beállítások gombjaihoz és a mentett adat ellenőrzéséhez is. A fájl többi része nem változik.

```ts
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
```

> **`(typeof THEME_MODES)[number]`:** „a lista bármelyik eleme”, vagyis `'system' | 'light' | 'dark'`. Ugyanezt a mintát használja a `colors.ts` az `ACCENTS`-szel és a `languages.ts` a `SUPPORTED_LANGUAGES`-szel. Előnye, hogy a lista és a típus soha nem csúszhat szét.

---

### `src/shared/theme/index.ts`

```ts
// A téma nyilvános felülete – kívülről mindig innen importálj: import { useTheme } from '@/shared/theme';
export { ACCENTS, type AccentName, type ColorScheme, type ColorTokens } from './colors';
export { contrastRatio } from './contrast';
export {
  DEFAULT_ACCENT,
  DEFAULT_THEME_MODE,
  getTheme,
  resolveColorScheme,
  type Theme,
  THEME_MODES,
  type ThemeMode,
} from './theme';
export { ThemeProvider } from './ThemeProvider';
export { useThemeStore } from './themeStore';
export type { TypographyVariant } from './tokens';
export { useTheme, useThemedStyles } from './useTheme';
```

---

### `src/shared/theme/themeStore.ts`

**Változás:** a store a `persist` kiegészítőt kapja, és betöltéskor ellenőrzi a mentett adatot. Kívülről semmi nem változik: a `useThemeStore` ugyanúgy használható, mint eddig.

```ts
import { z } from 'zod';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { keyValueStorage } from '@/infrastructure/storage/keyValueStorage';

import { ACCENTS, type AccentName } from './colors';
import { DEFAULT_ACCENT, DEFAULT_THEME_MODE, THEME_MODES, type ThemeMode } from './theme';

type ThemeState = {
  mode: ThemeMode;
  accent: AccentName;
  setMode: (mode: ThemeMode) => void;
  setAccent: (accent: AccentName) => void;
};

/**
 * A mentett adat ellenőrzése. A telefonon tárolt adatban sem bízunk meg vakon:
 * egy hibás vagy elavult érték (pl. egy azóta megszűnt akcentus szín) mezőnként
 * az alapértékre áll vissza, ahelyett hogy minden indításkor összeomlasztaná az appot.
 */
const storedThemeSchema = z.object({
  mode: z.enum(THEME_MODES).catch(DEFAULT_THEME_MODE),
  accent: z.enum(ACCENTS).catch(DEFAULT_ACCENT),
});

/**
 * A felhasználó témaválasztása (helyi állapot, Zustand).
 * A `persist` minden változást elment a telefonra, és induláskor visszatölti.
 */
export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      mode: DEFAULT_THEME_MODE,
      accent: DEFAULT_ACCENT,
      setMode: (mode) => set({ mode }),
      setAccent: (accent) => set({ accent }),
    }),
    {
      // A kulcs, amely alatt a telefonon tároljuk. Ne nevezd át, különben elveszik a mentett érték!
      name: 'aura.theme',
      // Az adat „alakjának” verziója. Ha egyszer megváltozik, a `migrate` alakítja át a régit.
      version: 1,
      storage: createJSONStorage(() => keyValueStorage),
      // Csak az értékeket mentjük, a függvényeket (setMode, setAccent) nem
      partialize: ({ mode, accent }) => ({ mode, accent }),
      // Betöltéskor: a mentett adat ellenőrzése, majd összefésülése az alapállapottal
      merge: (stored, current) => {
        const result = storedThemeSchema.safeParse(stored);
        return result.success ? { ...current, ...result.data } : current;
      },
    },
  ),
);
```

**Mire figyelj?**

- **`create<ThemeState>()(persist(…))`:** a `persist` „becsomagolja” a store-t. A furcsa dupla zárójel (`create<…>()(…)`) a TypeScript miatt kell, így tudja kikövetkeztetni a típusokat. Ez a Zustand ajánlott írásmódja.
- **`createJSONStorage(() => keyValueStorage)`:** a store objektum, a tár viszont csak szöveget tud menteni. Ez az átalakító JSON-ná alakítja az adatot mentéskor, és vissza betöltéskor. A telefonon ez lesz: `{"state":{"mode":"dark","accent":"teal"},"version":1}`.
- **`.catch(…)` a zodban:** ha a mező érvénytelen vagy hiányzik, a megadott alapértéket adja, hiba helyett. Mezőnként van, ezért egy rossz mező nem viszi magával a jókat.
- **`safeParse`:** nem dob hibát, hanem `{ success, data }`-t ad vissza. Ha a mentett adat nem is objektum (pl. sérült), marad az alapállapot (`current`).
- **`merge` nélkül** a Zustand ellenőrzés nélkül írná felül az állapotot a mentett adattal. Ez a [3. fejezetben](#két-tudnivaló-ami-nem-magától-értetődő) leírt összeomláshoz vezethetne.

---

### `src/shared/theme/themeStore.test.ts`

```ts
import { keyValueStorage } from '@/infrastructure/storage/keyValueStorage';

import { DEFAULT_ACCENT, DEFAULT_THEME_MODE } from './theme';
import { useThemeStore } from './themeStore';

const KEY = 'aura.theme';

/** Úgy írja be az adatot a tárba, ahogy a `persist` menti: { state, version }. */
function saveToStorage(state: unknown, version = 1) {
  keyValueStorage.setItem(KEY, JSON.stringify({ state, version }));
}

describe('themeStore', () => {
  beforeEach(() => {
    useThemeStore.setState({ mode: DEFAULT_THEME_MODE, accent: DEFAULT_ACCENT });
    keyValueStorage.removeItem(KEY);
  });

  it('elmenti a választást a telefonra (a függvényeket nem)', () => {
    useThemeStore.getState().setMode('dark');
    useThemeStore.getState().setAccent('teal');

    expect(JSON.parse(keyValueStorage.getItem(KEY) ?? '{}')).toEqual({
      state: { mode: 'dark', accent: 'teal' },
      version: 1,
    });
  });

  it('újraindításkor visszatölti a mentett választást', async () => {
    saveToStorage({ mode: 'dark', accent: 'rose' });

    // A rehydrate() újra beolvassa a tárat – mintha az app újraindult volna
    await useThemeStore.persist.rehydrate();

    expect(useThemeStore.getState()).toMatchObject({ mode: 'dark', accent: 'rose' });
  });

  it('a hibás mentett értéket mezőnként az alapértékre állítja', async () => {
    saveToStorage({ mode: 'lila', accent: 'teal' });

    await useThemeStore.persist.rehydrate();

    expect(useThemeStore.getState()).toMatchObject({ mode: DEFAULT_THEME_MODE, accent: 'teal' });
    // A függvények a betöltés után is megmaradnak
    expect(typeof useThemeStore.getState().setMode).toBe('function');
  });

  it('sérült adatnál sem omlik össze, hanem az alapértékekkel megy tovább', async () => {
    keyValueStorage.setItem(KEY, 'ez nem JSON');

    await useThemeStore.persist.rehydrate();

    expect(useThemeStore.getState()).toMatchObject({
      mode: DEFAULT_THEME_MODE,
      accent: DEFAULT_ACCENT,
    });
  });
});
```

> **Mi az a `persist.rehydrate()`?** A `persist` minden store-hoz ad egy `persist` objektumot. A `rehydrate()` újra beolvassa a tárat. Tesztben ezzel utánozzuk az újraindítást, anélkül hogy a modult újra be kellene tölteni.

---

### `src/shared/i18n/languages.ts`

**Változás:** a `LanguagePreference` típus egy `LANGUAGE_PREFERENCES` listából készül (ugyanaz a minta, mint a `THEME_MODES`). A fájl többi része nem változik.

```ts
/**
 * A támogatott nyelvek és a nyelvválasztás logikája.
 * Tiszta TypeScript: nem függ se a Reacttól, se az i18nexttől, ezért egyszerűen tesztelhető.
 */

/** A felület nyelvei. Az első a forrásnyelv: a szövegek először magyarul készülnek. */
export const SUPPORTED_LANGUAGES = ['hu', 'en', 'de'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];

/** Ha a telefon egyik nyelvét sem támogatjuk (pl. francia), angolul jelenik meg az app. */
export const FALLBACK_LANGUAGE: Language = 'en';

/** A felhasználó választási lehetőségei: a telefon nyelvét követi, vagy fixen egy nyelv. */
export const LANGUAGE_PREFERENCES = ['system', ...SUPPORTED_LANGUAGES] as const;
export type LanguagePreference = (typeof LANGUAGE_PREFERENCES)[number];

export const DEFAULT_LANGUAGE_PREFERENCE: LanguagePreference = 'system';

/**
 * Minden nyelv a SAJÁT nevén (nem fordítjuk le). Így az is megtalálja a sajátját,
 * aki véletlenül egy általa nem értett nyelvre állította az appot.
 */
export const LANGUAGE_NAMES: Record<Language, string> = {
  hu: 'Magyar',
  en: 'English',
  de: 'Deutsch',
};

export function isSupportedLanguage(code: string): code is Language {
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(code);
}

/**
 * Eldönti, milyen nyelvű legyen a felület.
 * @param preference a felhasználó választása
 * @param deviceLanguages a telefon nyelvei a beállított sorrendben, pl. `['de-AT', 'en']`
 */
export function resolveLanguage(
  preference: LanguagePreference,
  deviceLanguages: readonly (string | null | undefined)[],
): Language {
  if (preference !== 'system') {
    return preference;
  }
  for (const tag of deviceLanguages) {
    // 'de-AT' → 'de', 'pt_BR' → 'pt'
    const code = tag?.split(/[-_]/)[0]?.toLowerCase();
    if (code && isSupportedLanguage(code)) {
      return code;
    }
  }
  return FALLBACK_LANGUAGE;
}
```

> **`['system', ...SUPPORTED_LANGUAGES] as const`:** a `...` (spread) „kiteríti” a nyelvek listáját, így az eredmény `['system', 'hu', 'en', 'de']`. Az `as const` miatt a típus is pontos marad. Ha egy negyedik nyelvet veszel fel, ez a lista magától bővül.

---

### `src/shared/i18n/languageStore.ts`

**Változás:** ugyanaz a minta, mint a `themeStore`-ban.

```ts
import { z } from 'zod';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { keyValueStorage } from '@/infrastructure/storage/keyValueStorage';

import {
  DEFAULT_LANGUAGE_PREFERENCE,
  LANGUAGE_PREFERENCES,
  type LanguagePreference,
} from './languages';

type LanguageState = {
  preference: LanguagePreference;
  setPreference: (preference: LanguagePreference) => void;
};

/** A mentett adat ellenőrzése: érvénytelen értéknél „Rendszer” lesz a nyelv. */
const storedLanguageSchema = z.object({
  preference: z.enum(LANGUAGE_PREFERENCES).catch(DEFAULT_LANGUAGE_PREFERENCE),
});

/**
 * A felhasználó nyelvválasztása (helyi állapot, Zustand) – ugyanaz a minta, mint a themeStore.
 * A `persist` minden változást elment a telefonra, és induláskor visszatölti.
 */
export const useLanguageStore = create<LanguageState>()(
  persist(
    (set) => ({
      preference: DEFAULT_LANGUAGE_PREFERENCE,
      setPreference: (preference) => set({ preference }),
    }),
    {
      // Ne nevezd át, különben elveszik a mentett érték!
      name: 'aura.language',
      version: 1,
      storage: createJSONStorage(() => keyValueStorage),
      partialize: ({ preference }) => ({ preference }),
      merge: (stored, current) => {
        const result = storedLanguageSchema.safeParse(stored);
        return result.success ? { ...current, ...result.data } : current;
      },
    },
  ),
);
```

> 💡 **Miért nem kell az `i18n.ts`-hez nyúlni?** Az `i18n.ts` induláskor a `useLanguageStore.getState().preference`-t olvassa. Mivel a tár szinkron, ekkorra a mentett nyelv már betöltődött. A 3. feladatban ezért írtuk: _„Ez a 4. feladatban lesz fontos.”_

---

### `src/shared/i18n/languageStore.test.ts`

```ts
import { keyValueStorage } from '@/infrastructure/storage/keyValueStorage';

import { DEFAULT_LANGUAGE_PREFERENCE } from './languages';
import { useLanguageStore } from './languageStore';

const KEY = 'aura.language';

describe('languageStore', () => {
  beforeEach(() => {
    useLanguageStore.setState({ preference: DEFAULT_LANGUAGE_PREFERENCE });
    keyValueStorage.removeItem(KEY);
  });

  it('elmenti a választott nyelvet a telefonra', () => {
    useLanguageStore.getState().setPreference('de');

    expect(JSON.parse(keyValueStorage.getItem(KEY) ?? '{}')).toEqual({
      state: { preference: 'de' },
      version: 1,
    });
  });

  it('újraindításkor visszatölti a mentett nyelvet', async () => {
    keyValueStorage.setItem(KEY, JSON.stringify({ state: { preference: 'en' }, version: 1 }));

    await useLanguageStore.persist.rehydrate();

    expect(useLanguageStore.getState().preference).toBe('en');
  });

  it('nem támogatott mentett nyelvnél „Rendszer” lesz', async () => {
    keyValueStorage.setItem(KEY, JSON.stringify({ state: { preference: 'fr' }, version: 1 }));

    await useLanguageStore.persist.rehydrate();

    expect(useLanguageStore.getState().preference).toBe('system');
  });
});
```

---

### `src/shared/i18n/I18nProvider.test.tsx`

**Javítás:** ez a fájl helyes tartalma, betűre ugyanaz, mint a 3. feladatban.

```tsx
import { act, screen } from '@testing-library/react-native';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { useLanguageStore } from './languageStore';
import { useLanguage } from './useLanguage';

/** Kiírja az aktuális nyelvet és egy lefordított szöveget, hogy a teszt ellenőrizhesse. */
function LanguageProbe() {
  const { t } = useTranslation();
  const language = useLanguage();
  return <Text>{`${language}: ${t('home.tagline')}`}</Text>;
}

describe('I18nProvider', () => {
  it('a választott nyelven jeleníti meg a szöveget', async () => {
    await renderWithProviders(<LanguageProbe />, { language: 'de' });

    expect(screen.getByText('de: Hier hört dir immer jemand zu.')).toBeTruthy();
  });

  it('nyelvváltáskor azonnal frissül', async () => {
    await renderWithProviders(<LanguageProbe />, { language: 'hu' });
    expect(screen.getByText('hu: Itt mindig meghallgatnak.')).toBeTruthy();

    await act(() => {
      useLanguageStore.getState().setPreference('en');
    });

    expect(screen.getByText('en: Someone here always listens.')).toBeTruthy();
  });

  it('„Rendszer” módban a telefon nyelvét követi', async () => {
    // A jest-expo „telefonja” angol (en-US) nyelvű
    await renderWithProviders(<LanguageProbe />, { language: 'system' });

    expect(screen.getByText('en: Someone here always listens.')).toBeTruthy();
  });
});
```

---

### `src/shared/i18n/locales/hu.ts`

**Változás:** a `language` csoport bővül (`systemDescription`, `names`), és új a `settings` csoport.

```ts
/**
 * Magyar szövegek – a FORRÁSNYELV.
 *
 * Új szöveg mindig ide kerül először. A TypeScript ezután az en.ts-ben és a de.ts-ben
 * hibát jelez, amíg ott is fel nem veszed (ugyanazzal a kulccsal).
 *
 * Szabályok:
 * - Hangnem: barátságos, tegező („Írj egy üzenetet”), németül „du”.
 * - Változó: {{nev}} – a t() második paraméterében kell átadni.
 * - Többes szám: kulcs_one / kulcs_other, a t()-nek `count`-ot kell átadni.
 *   Magyarul a szám után egyes szám áll („3 üzenet”), ezért itt a két alak gyakran azonos.
 *
 * Az `as const` miatt a TypeScript a konkrét szövegeket is ismeri, így ellenőrizni tudja,
 * hogy minden {{változót}} átadtál-e.
 */
export const hu = {
  common: {
    appName: 'Aura',
  },
  home: {
    tagline: 'Itt mindig meghallgatnak.',
    designSystem: 'Design system',
  },
  theme: {
    label: 'Téma',
    mode: {
      system: 'Rendszer',
      light: 'Világos',
      dark: 'Sötét',
    },
    accentLabel: 'Akcentus szín',
    accents: {
      violet: 'Ibolya',
      blue: 'Kék',
      teal: 'Türkiz',
      rose: 'Rózsa',
      amber: 'Borostyán',
    },
  },
  language: {
    label: 'Nyelv',
    system: 'Rendszer',
    systemDescription: 'A telefon nyelvét követi (most: {{language}})',
    // A nyelvek neve a felület nyelvén – a nyelvválasztóban a saját név alatt jelenik meg
    names: {
      hu: 'Magyar',
      en: 'Angol',
      de: 'Német',
    },
  },
  settings: {
    title: 'Beállítások',
    sections: {
      appearance: 'Megjelenés',
      about: 'Névjegy',
    },
    version: 'Verzió',
    storedLocally: 'Ezeket a beállításokat csak ezen a telefonon tároljuk.',
  },
  showcase: {
    title: 'Design system',
    subtitle: 'Fejlesztői nézet: az alap komponensek az aktuális témában és nyelven.',
    active: 'Aktív: {{scheme}} / {{accent}} / {{language}}',
    sections: {
      theme: 'Téma',
      language: 'Nyelv',
      typography: 'Tipográfia',
      buttons: 'Gombok',
      textField: 'Beviteli mező',
      avatars: 'Avatarok',
      colors: 'Színek',
    },
    typographySample: 'Árvíztűrő tükörfúrógép',
    buttons: {
      save: 'Mentés',
      secondary: 'Másodlagos',
      ghost: 'Szerény (ghost)',
      delete: 'Törlés',
      disabled: 'Letiltva',
      fullWidth: 'Teljes szélesség, nagy',
    },
    username: {
      label: 'Felhasználónév',
      placeholder: 'pl. Csendes Bagoly',
      helper: '{{min}}–{{max}} karakter',
      tooShort_one: 'Még {{count}} karakter kell.',
      tooShort_other: 'Még {{count}} karakter kell.',
    },
  },
} as const;

/**
 * A fordítások „alakja”: ugyanazok a kulcsok, mint a magyarban, de bármilyen szöveggel.
 * Az en.ts és a de.ts ezt kapja típusként, így hiányzó vagy elgépelt kulcsnál hibát kapsz.
 */
export type TranslationShape<T> = {
  readonly [K in keyof T]: T[K] extends string ? string : TranslationShape<T[K]>;
};

export type Translations = TranslationShape<typeof hu>;
```

> **A „Névjegy” szó nem véletlen:** az [ARCHITECTURE.md](../ARCHITECTURE.md#3-meghozott-döntések) is így hivatkozik rá („Beállítások → Névjegy → 7 koppintás a verziószámra”).

---

### `src/shared/i18n/locales/en.ts`

```ts
import type { Translations } from './hu';

/** Angol szövegek. A kulcsokat a hu.ts határozza meg – a TypeScript ellenőrzi. */
export const en: Translations = {
  common: {
    appName: 'Aura',
  },
  home: {
    tagline: 'Someone here always listens.',
    designSystem: 'Design system',
  },
  theme: {
    label: 'Theme',
    mode: {
      system: 'System',
      light: 'Light',
      dark: 'Dark',
    },
    accentLabel: 'Accent color',
    accents: {
      violet: 'Violet',
      blue: 'Blue',
      teal: 'Teal',
      rose: 'Rose',
      amber: 'Amber',
    },
  },
  language: {
    label: 'Language',
    system: 'System',
    systemDescription: 'Follows your phone (now: {{language}})',
    names: {
      hu: 'Hungarian',
      en: 'English',
      de: 'German',
    },
  },
  settings: {
    title: 'Settings',
    sections: {
      appearance: 'Appearance',
      about: 'About',
    },
    version: 'Version',
    storedLocally: 'These settings are stored only on this phone.',
  },
  showcase: {
    title: 'Design system',
    subtitle: 'Developer view: the base components in the current theme and language.',
    active: 'Active: {{scheme}} / {{accent}} / {{language}}',
    sections: {
      theme: 'Theme',
      language: 'Language',
      typography: 'Typography',
      buttons: 'Buttons',
      textField: 'Text field',
      avatars: 'Avatars',
      colors: 'Colors',
    },
    typographySample: 'The quick brown fox jumps over the lazy dog',
    buttons: {
      save: 'Save',
      secondary: 'Secondary',
      ghost: 'Subtle (ghost)',
      delete: 'Delete',
      disabled: 'Disabled',
      fullWidth: 'Full width, large',
    },
    username: {
      label: 'Username',
      placeholder: 'e.g. Quiet Owl',
      helper: '{{min}}–{{max}} characters',
      tooShort_one: 'Type {{count}} more character.',
      tooShort_other: 'Type {{count}} more characters.',
    },
  },
};
```

---

### `src/shared/i18n/locales/de.ts`

```ts
import type { Translations } from './hu';

/** Német szövegek (tegező „du” hangnem). A kulcsokat a hu.ts határozza meg. */
export const de: Translations = {
  common: {
    appName: 'Aura',
  },
  home: {
    tagline: 'Hier hört dir immer jemand zu.',
    designSystem: 'Design system',
  },
  theme: {
    label: 'Design',
    mode: {
      system: 'System',
      light: 'Hell',
      dark: 'Dunkel',
    },
    accentLabel: 'Akzentfarbe',
    accents: {
      violet: 'Violett',
      blue: 'Blau',
      teal: 'Türkis',
      rose: 'Rosa',
      amber: 'Bernstein',
    },
  },
  language: {
    label: 'Sprache',
    system: 'System',
    systemDescription: 'Folgt deinem Telefon (jetzt: {{language}})',
    names: {
      hu: 'Ungarisch',
      en: 'Englisch',
      de: 'Deutsch',
    },
  },
  settings: {
    title: 'Einstellungen',
    sections: {
      appearance: 'Darstellung',
      about: 'Über die App',
    },
    version: 'Version',
    storedLocally: 'Diese Einstellungen werden nur auf diesem Telefon gespeichert.',
  },
  showcase: {
    title: 'Design system',
    subtitle:
      'Entwickleransicht: die Basiskomponenten im aktuellen Design und in der aktuellen Sprache.',
    active: 'Aktiv: {{scheme}} / {{accent}} / {{language}}',
    sections: {
      theme: 'Design',
      language: 'Sprache',
      typography: 'Typografie',
      buttons: 'Schaltflächen',
      textField: 'Eingabefeld',
      avatars: 'Avatare',
      colors: 'Farben',
    },
    typographySample: 'Zwölf Boxkämpfer jagen Viktor quer über den großen Sylter Deich',
    buttons: {
      save: 'Speichern',
      secondary: 'Sekundär',
      ghost: 'Dezent (ghost)',
      delete: 'Löschen',
      disabled: 'Deaktiviert',
      fullWidth: 'Volle Breite, groß',
    },
    username: {
      label: 'Benutzername',
      placeholder: 'z. B. Stille Eule',
      helper: '{{min}}–{{max}} Zeichen',
      tooShort_one: 'Noch {{count}} Zeichen.',
      tooShort_other: 'Noch {{count}} Zeichen.',
    },
  },
};
```

---

### `src/shared/i18n/useLanguage.ts`

**Változás:** új hook, a `useSystemLanguage()`. A nyelvválasztó ezzel írja ki a „Rendszer” alá, hogy most melyik nyelvet választaná a telefon.

```ts
import { useDeviceLanguages } from './deviceLanguages';
import { type Language, resolveLanguage } from './languages';
import { useLanguageStore } from './languageStore';

/**
 * A felület aktuális nyelve (`'hu' | 'en' | 'de'`): a felhasználó választása,
 * vagy „Rendszer” módban a telefon nyelve.
 *
 * Ezt használd, ha a kódnak tudnia kell a nyelvet (pl. dátumformázás, később a fordítás).
 * Szöveghez a `useTranslation()` kell.
 */
export function useLanguage(): Language {
  const preference = useLanguageStore((state) => state.preference);
  const deviceLanguages = useDeviceLanguages();
  return resolveLanguage(preference, deviceLanguages);
}

/**
 * Az a nyelv, amelyet a „Rendszer” beállítás választana (a telefon nyelvéből),
 * függetlenül attól, hogy a felhasználó most mit választott.
 * A nyelvválasztó ezzel mutatja meg: „A telefon nyelvét követi (most: Magyar)”.
 */
export function useSystemLanguage(): Language {
  return resolveLanguage('system', useDeviceLanguages());
}
```

---

### `src/shared/i18n/index.ts`

```ts
// A többnyelvűség nyilvános felülete – kívülről mindig innen importálj:
// import { useTranslation } from '@/shared/i18n';
export { useTranslation } from 'react-i18next';

export { i18n } from './i18n';
export { I18nProvider } from './I18nProvider';
export {
  DEFAULT_LANGUAGE_PREFERENCE,
  FALLBACK_LANGUAGE,
  type Language,
  LANGUAGE_NAMES,
  LANGUAGE_PREFERENCES,
  type LanguagePreference,
  resolveLanguage,
  SUPPORTED_LANGUAGES,
} from './languages';
export { useLanguageStore } from './languageStore';
export { useLanguage, useSystemLanguage } from './useLanguage';
```

---

### `src/shared/ui/RadioList.tsx`

**Cél:** általános, akadálymentes rádiógombos lista. Akkor jó, ha a lehetőségek nem férnek el egy `SegmentedControl`-ban, vagy leírás is tartozik hozzájuk.

```tsx
import { Pressable, StyleSheet, View } from 'react-native';

import { type Theme, useThemedStyles } from '@/shared/theme';

import { AppText } from './AppText';

export type RadioOption<T extends string> = {
  value: T;
  label: string;
  /** Halványabb második sor a felirat alatt (nem kötelező) */
  description?: string;
};

export type RadioListProps<T extends string> = {
  options: readonly RadioOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** A lista neve a képernyőolvasónak (pl. „Nyelv”) */
  accessibilityLabel: string;
};

/**
 * Függőleges lista egymást kizáró lehetőségekből (rádiógombok).
 * Akkor jó, ha a lehetőségek nem férnek el egy SegmentedControlban, vagy leírás is tartozik
 * hozzájuk. Minden sor teljes szélességében megérinthető, és legalább 48 pont magas.
 */
export function RadioList<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: RadioListProps<T>) {
  const styles = useThemedStyles(createStyles);

  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel}>
      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            // A képernyőolvasó a feliratot és a leírást együtt olvassa fel
            accessibilityLabel={
              option.description ? `${option.label}, ${option.description}` : option.label
            }
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [
              styles.row,
              index > 0 && styles.divider,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.texts}>
              <AppText>{option.label}</AppText>
              {option.description ? (
                <AppText variant="caption" color="textSecondary">
                  {option.description}
                </AppText>
              ) : null}
            </View>
            <View style={[styles.radio, selected && styles.radioSelected]}>
              {selected ? <View style={styles.radioDot} /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const RADIO_SIZE = 22;
const DOT_SIZE = 10;

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    row: {
      minHeight: theme.minTouchSize,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
    },
    divider: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border,
    },
    pressed: {
      opacity: 0.6,
    },
    texts: {
      flex: 1,
      gap: theme.spacing.xxs,
    },
    radio: {
      width: RADIO_SIZE,
      height: RADIO_SIZE,
      borderRadius: RADIO_SIZE / 2,
      borderWidth: 2,
      borderColor: theme.colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    radioSelected: {
      borderColor: theme.colors.accent,
    },
    radioDot: {
      width: DOT_SIZE,
      height: DOT_SIZE,
      borderRadius: DOT_SIZE / 2,
      backgroundColor: theme.colors.accent,
    },
  });
```

**Mire figyelj?**

- **Generikus, mint a `SegmentedControl`:** a `T` a választható értékek típusa. Ha a `value` `'hu' | 'en' | …`, az `onChange` is pontosan ilyen értéket ad vissza.
- **Akadálymentesség:** `radiogroup` + `radio` szerepkör, `checked` állapot, és a felirat a leírással együtt egy címkében. A képernyőolvasó így egyben mondja: „English, Angol, kijelölve”.
- **`style={({ pressed }) => […]}`:** a `Pressable` stílusa függvény is lehet. Lenyomás közben a sor elhalványul, így a koppintásnak azonnali visszajelzése van.
- **A kör kerete `borderStrong`:** ez a téma „jól látható keret” színe, legalább 3:1 kontraszttal (WCAG). A kiválasztott kör akcentus színű.

---

### `src/shared/ui/RadioList.test.tsx`

```tsx
import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { RadioList } from './RadioList';

const OPTIONS = [
  { value: 'small', label: 'Kicsi' },
  { value: 'large', label: 'Nagy', description: 'Jobban olvasható' },
] as const;

describe('RadioList', () => {
  it('a kiválasztott sort bejelöltnek jelzi a képernyőolvasónak', async () => {
    await renderWithProviders(
      <RadioList accessibilityLabel="Méret" options={OPTIONS} value="small" onChange={jest.fn()} />,
    );

    expect(screen.getByRole('radio', { name: 'Kicsi' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Nagy, Jobban olvasható' })).not.toBeChecked();
  });

  it('a sor megérintésekor a sor értékét adja vissza', async () => {
    const onChange = jest.fn();
    await renderWithProviders(
      <RadioList accessibilityLabel="Méret" options={OPTIONS} value="small" onChange={onChange} />,
    );

    // A leírásra koppintva is működik: az egész sor megérinthető
    await fireEvent.press(screen.getByText('Jobban olvasható'));

    expect(onChange).toHaveBeenCalledWith('large');
  });
});
```

---

### `src/shared/ui/LanguagePicker.tsx`

**Cél:** a nyelvválasztó. A `RadioList`-et tölti fel a nyelvekkel. Ugyanúgy „vezérelt” komponens (`value` + `onChange`), mint az `AccentPicker`: nem maga olvassa a store-t, hanem kívülről kapja az értéket.

```tsx
import {
  LANGUAGE_NAMES,
  LANGUAGE_PREFERENCES,
  type LanguagePreference,
  useSystemLanguage,
  useTranslation,
} from '@/shared/i18n';

import { RadioList, type RadioOption } from './RadioList';

export type LanguagePickerProps = {
  value: LanguagePreference;
  onChange: (preference: LanguagePreference) => void;
};

/**
 * A felület nyelvének kiválasztása: Rendszer / Magyar / English / Deutsch.
 *
 * - A nyelvek a SAJÁT nevükön szerepelnek, alattuk halványan a felület nyelvén is
 *   (pl. magyar felületen: „Deutsch” – „Német”).
 * - A „Rendszer” alatt látszik, melyik nyelvet választja most a telefon alapján.
 */
export function LanguagePicker({ value, onChange }: LanguagePickerProps) {
  const { t } = useTranslation();
  const systemLanguage = useSystemLanguage();

  const options = LANGUAGE_PREFERENCES.map((preference): RadioOption<LanguagePreference> => {
    if (preference === 'system') {
      return {
        value: preference,
        label: t('language.system'),
        description: t('language.systemDescription', {
          language: LANGUAGE_NAMES[systemLanguage],
        }),
      };
    }
    const ownName = LANGUAGE_NAMES[preference];
    const translatedName = t(`language.names.${preference}`);
    return {
      value: preference,
      label: ownName,
      // Ha a két név ugyanaz (magyar felületen a „Magyar”), nem írjuk ki kétszer
      description:
        translatedName.toLocaleLowerCase() === ownName.toLocaleLowerCase()
          ? undefined
          : translatedName,
    };
  });

  return (
    <RadioList
      accessibilityLabel={t('language.label')}
      options={options}
      value={value}
      onChange={onChange}
    />
  );
}
```

> **Nem mond ellent a 3. feladat döntésének?** Nem. A nyelvek **elsődleges** neve továbbra is a saját nevük (Magyar, English, Deutsch), így az is visszatalál, aki nem érti az aktuális nyelvet. A halvány második sor csak segítség: egy német felületen a magyar felhasználó is látja, hogy a „Ungarisch” mellett ott a „Magyar”.

> **`(preference): RadioOption<LanguagePreference> =>`:** a kettőspont utáni rész a nyíl függvény **visszatérési típusa**. Így a TypeScript minden ágon ellenőrzi, hogy az objektum megfelel-e egy rádiósor alakjának.

---

### `src/shared/ui/index.ts`

```ts
// Az alap UI komponensek – kívülről mindig innen importálj: import { Button } from '@/shared/ui';
export { AccentPicker, type AccentPickerProps } from './AccentPicker';
export { AppText, type AppTextProps, type TextColor } from './AppText';
export { Avatar, type AvatarProps, type AvatarSize } from './Avatar';
export { Button, type ButtonProps, type ButtonSize, type ButtonVariant } from './Button';
export { Card, type CardProps } from './Card';
export { LanguagePicker, type LanguagePickerProps } from './LanguagePicker';
export { RadioList, type RadioListProps, type RadioOption } from './RadioList';
export { Screen, type ScreenProps } from './Screen';
export {
  SegmentedControl,
  type SegmentedControlProps,
  type SegmentedOption,
} from './SegmentedControl';
export { TextField, type TextFieldProps } from './TextField';
```

---

### `src/features/design-showcase/ui/DesignShowcaseScreen.tsx`

**Változások:** eltűnik a két saját lista (`THEME_MODES`, `LANGUAGE_PREFERENCES`), helyettük a `shared`-ből importáljuk őket; a Nyelv kártyán a gombsort az új `LanguagePicker` váltja. A többi rész nem változik.

```tsx
import { type ReactNode, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { LANGUAGE_NAMES, useLanguage, useLanguageStore, useTranslation } from '@/shared/i18n';
import {
  type ColorTokens,
  THEME_MODES,
  type Theme,
  type TypographyVariant,
  useTheme,
  useThemedStyles,
  useThemeStore,
} from '@/shared/theme';
import {
  AccentPicker,
  AppText,
  Avatar,
  Button,
  Card,
  LanguagePicker,
  Screen,
  SegmentedControl,
  TextField,
} from '@/shared/ui';

const TYPOGRAPHY_VARIANTS: readonly TypographyVariant[] = [
  'display',
  'title',
  'heading',
  'body',
  'bodyStrong',
  'label',
  'caption',
];

/** Minta-álnevek az avatarokhoz (adat, nem felirat – ezért nem fordítjuk). */
const SAMPLE_NAMES = [
  'Csendes Bagoly',
  'Mosolygó Napraforgó',
  'Őszi Szél',
  'Aura',
  'Kíváncsi Róka',
];

const MIN_NAME_LENGTH = 3;
const MAX_NAME_LENGTH = 24;

/**
 * Fejlesztői „kirakat”: minden alap komponens és szín egy helyen,
 * hogy téma-, akcentus- és nyelvváltáskor egyszerre lásd az összeset.
 */
export function DesignShowcaseScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const mode = useThemeStore((state) => state.mode);
  const setMode = useThemeStore((state) => state.setMode);
  const accent = useThemeStore((state) => state.accent);
  const setAccent = useThemeStore((state) => state.setAccent);
  const language = useLanguage();
  const languagePreference = useLanguageStore((state) => state.preference);
  const setLanguagePreference = useLanguageStore((state) => state.setPreference);

  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);

  // A „Mentés” gomb bemutatja a töltés állapotot: 1,5 mp után magától visszaáll
  useEffect(() => {
    if (!loading) {
      return;
    }
    const timer = setTimeout(() => setLoading(false), 1500);
    return () => clearTimeout(timer);
  }, [loading]);

  // ⚠️ A feliratot a komponensen belül, t()-vel rakjuk az értékek mellé (lásd 3. feladat)
  const modeOptions = THEME_MODES.map((value) => ({ value, label: t(`theme.mode.${value}`) }));

  // Többes szám: a `count` alapján választ a tooShort_one és a tooShort_other közül
  const missing = MIN_NAME_LENGTH - name.trim().length;
  const nameError =
    name.length > 0 && missing > 0
      ? t('showcase.username.tooShort', { count: missing })
      : undefined;

  return (
    <Screen scroll>
      <AppText variant="display">{t('showcase.title')}</AppText>
      <AppText color="textSecondary">{t('showcase.subtitle')}</AppText>

      <Section title={t('showcase.sections.theme')} index={0}>
        <SegmentedControl
          accessibilityLabel={t('theme.label')}
          options={modeOptions}
          value={mode}
          onChange={setMode}
        />
        <AccentPicker value={accent} onChange={setAccent} />
        <AppText variant="caption" color="textSecondary">
          {t('showcase.active', {
            scheme: t(`theme.mode.${theme.scheme}`),
            accent: t(`theme.accents.${theme.accent}`),
            language: LANGUAGE_NAMES[language],
          })}
        </AppText>
      </Section>

      <Section title={t('showcase.sections.language')} index={1}>
        <LanguagePicker value={languagePreference} onChange={setLanguagePreference} />
      </Section>

      <Section title={t('showcase.sections.typography')} index={2}>
        {TYPOGRAPHY_VARIANTS.map((variant) => (
          <AppText key={variant} variant={variant}>
            {`${variant} – ${t('showcase.typographySample')}`}
          </AppText>
        ))}
      </Section>

      <Section title={t('showcase.sections.buttons')} index={3}>
        <Button
          title={t('showcase.buttons.save')}
          loading={loading}
          onPress={() => setLoading(true)}
        />
        <Button title={t('showcase.buttons.secondary')} variant="secondary" />
        <Button title={t('showcase.buttons.ghost')} variant="ghost" />
        <Button title={t('showcase.buttons.delete')} variant="danger" />
        <Button title={t('showcase.buttons.disabled')} disabled />
        <Button title={t('showcase.buttons.fullWidth')} size="lg" fullWidth />
      </Section>

      <Section title={t('showcase.sections.textField')} index={4}>
        <TextField
          label={t('showcase.username.label')}
          placeholder={t('showcase.username.placeholder')}
          value={name}
          onChangeText={setName}
          error={nameError}
          helperText={t('showcase.username.helper', {
            min: MIN_NAME_LENGTH,
            max: MAX_NAME_LENGTH,
          })}
          maxLength={MAX_NAME_LENGTH}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </Section>

      <Section title={t('showcase.sections.avatars')} index={5}>
        <View style={styles.row}>
          {SAMPLE_NAMES.map((sample, i) => (
            <Avatar key={sample} name={sample} size={i === 0 ? 'lg' : i % 2 ? 'md' : 'sm'} />
          ))}
        </View>
      </Section>

      <Section title={t('showcase.sections.colors')} index={6}>
        <View style={styles.swatches}>
          {(Object.keys(theme.colors) as (keyof ColorTokens)[]).map((key) => (
            <View key={key} style={styles.swatchItem}>
              <View style={[styles.swatch, { backgroundColor: theme.colors[key] }]} />
              <AppText variant="caption" color="textSecondary" numberOfLines={1}>
                {key}
              </AppText>
            </View>
          ))}
        </View>
      </Section>
    </Screen>
  );
}

type SectionProps = { title: string; index: number; children: ReactNode };

/** Egy kártya címmel, ami lépcsőzetesen, alulról beúszva jelenik meg. */
function Section({ title, index, children }: SectionProps) {
  const theme = useTheme();
  return (
    <Animated.View entering={FadeInDown.delay(index * 60).duration(theme.motion.duration.slow)}>
      <Card>
        <AppText variant="heading">{title}</AppText>
        {children}
      </Card>
    </Animated.View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
      flexWrap: 'wrap',
    },
    swatches: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.md,
    },
    swatchItem: {
      width: 96,
      gap: theme.spacing.xs,
    },
    swatch: {
      height: 40,
      borderRadius: theme.radius.md,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.borderStrong,
    },
  });
```

---

### `src/core/config/appInfo.ts`

**Cél:** az app verziója egy helyről. Az `expo-constants` már telepítve van (az Expo sablon része).

```ts
import Constants from 'expo-constants';

import { env } from './env';

/**
 * Az app verziója az app.json `version` mezőjéből (pl. „1.0.0”).
 * Kiadáskor (31. feladat) ott emeljük, ezért a kódban sehol nincs beégetve.
 */
export function getAppVersion(): string {
  return Constants.expoConfig?.version ?? '0.0.0';
}

/**
 * A Névjegyben megjelenő verziószöveg. Éles buildben csak a szám („1.0.0”),
 * fejlesztés és tesztelés közben a környezet is látszik („1.0.0 · development”),
 * így egy hibajelzésnél azonnal kiderül, melyik változatról van szó.
 */
export function getVersionLabel(): string {
  const version = getAppVersion();
  const appEnv = env.EXPO_PUBLIC_APP_ENV;
  return appEnv === 'production' ? version : `${version} · ${appEnv}`;
}
```

> **Miért nem a `package.json` verziója?** Az áruházak és az Expo az `app.json` `version` mezőjét nézik, ez az app „hivatalos” verziója. A `package.json` verziója csak az npm-nek szól.

> **A `development` szót miért nem fordítjuk?** Ez a környezet **kódneve** (`EXPO_PUBLIC_APP_ENV`), nem felirat. Fejlesztőknek és tesztelőknek szól, éles buildben meg sem jelenik.

---

### `src/features/settings/ui/SettingsScreen.tsx`

**Cél:** a Beállítások képernyő. Az első „igazi” feature: a `src/features/settings/` mappában most még csak `ui/` van, mert nincs se szerveradat, se üzleti logika.

```tsx
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { getVersionLabel } from '@/core/config/appInfo';
import { useLanguageStore, useTranslation } from '@/shared/i18n';
import { THEME_MODES, type Theme, useThemedStyles, useThemeStore } from '@/shared/theme';
import { AccentPicker, AppText, Card, LanguagePicker, Screen, SegmentedControl } from '@/shared/ui';

/**
 * Beállítások: megjelenés (téma, akcentus szín), nyelv és névjegy.
 * Minden változás azonnal látszik, és a telefonra mentődik (lásd themeStore, languageStore).
 */
export function SettingsScreen() {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const mode = useThemeStore((state) => state.mode);
  const setMode = useThemeStore((state) => state.setMode);
  const accent = useThemeStore((state) => state.accent);
  const setAccent = useThemeStore((state) => state.setAccent);
  const languagePreference = useLanguageStore((state) => state.preference);
  const setLanguagePreference = useLanguageStore((state) => state.setPreference);

  // A feliratokat a komponensen belül, t()-vel rakjuk össze, hogy kövessék a nyelvváltást
  const modeOptions = THEME_MODES.map((value) => ({ value, label: t(`theme.mode.${value}`) }));

  return (
    // Fölül nem kell biztonsági sáv: a fejléc (a „vissza” nyíllal) már helyet hagy
    <Screen scroll edges={['bottom', 'left', 'right']}>
      <SettingsSection title={t('settings.sections.appearance')}>
        <AppText variant="label" color="textSecondary">
          {t('theme.label')}
        </AppText>
        <SegmentedControl
          accessibilityLabel={t('theme.label')}
          options={modeOptions}
          value={mode}
          onChange={setMode}
        />
        <AppText variant="label" color="textSecondary" style={styles.spaced}>
          {t('theme.accentLabel')}
        </AppText>
        <AccentPicker value={accent} onChange={setAccent} />
      </SettingsSection>

      <SettingsSection title={t('language.label')}>
        <LanguagePicker value={languagePreference} onChange={setLanguagePreference} />
      </SettingsSection>

      <SettingsSection title={t('settings.sections.about')}>
        {/* A 8. feladatban erre a sorra épül a rejtett belépés (7 koppintás) */}
        <View accessible style={styles.infoRow}>
          <AppText>{t('settings.version')}</AppText>
          <AppText color="textSecondary">{getVersionLabel()}</AppText>
        </View>
      </SettingsSection>

      <AppText variant="caption" color="textSecondary" align="center">
        {t('settings.storedLocally')}
      </AppText>
    </Screen>
  );
}

type SettingsSectionProps = { title: string; children: ReactNode };

/** Egy beállításcsoport: címsor és alatta egy kártya. */
function SettingsSection({ title, children }: SettingsSectionProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.section}>
      <AppText variant="label" color="textSecondary" accessibilityRole="header">
        {title}
      </AppText>
      <Card>{children}</Card>
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    section: {
      gap: theme.spacing.sm,
    },
    spaced: {
      marginTop: theme.spacing.sm,
    },
    infoRow: {
      minHeight: theme.minTouchSize,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.md,
    },
  });
```

**Mire figyelj?**

- **`edges={['bottom', 'left', 'right']}`:** a `Screen` alapból mind a négy szélen helyet hagy (notch, állapotsor). Itt viszont fölül a fejléc van, ami ezt már megoldja. A `'top'` nélkül nem lesz dupla üres sáv.
- **`accessibilityRole="header"`:** a csoportcímek kisebb betűsek (`label`), ezért nem kapják meg maguktól a címsor szerepet, mint a `heading`. Így a képernyőolvasóval címsorról címsorra lehet ugrani.
- **`<View accessible>`:** a „Verzió” és a „1.0.0” két külön szöveg, de a képernyőolvasó **egyben** olvassa fel őket („Verzió, 1.0.0 · development”).
- **Az utolsó sor („csak ezen a telefonon tároljuk”)** egy lelki támogató appban fontos üzenet: a felhasználó lássa, hogy ezek a beállítások nem kerülnek szerverre.

---

### `src/features/settings/ui/SettingsScreen.test.tsx`

```tsx
import { fireEvent, screen } from '@testing-library/react-native';

import { keyValueStorage } from '@/infrastructure/storage/keyValueStorage';
import { useLanguageStore } from '@/shared/i18n';
import { DEFAULT_ACCENT, DEFAULT_THEME_MODE, useThemeStore } from '@/shared/theme';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { SettingsScreen } from './SettingsScreen';

// A tesztben nincs valódi app.json, ezért megadjuk, milyen verziót „lásson” az app
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { version: '1.2.3' } },
}));

describe('SettingsScreen', () => {
  beforeEach(() => {
    useThemeStore.setState({ mode: DEFAULT_THEME_MODE, accent: DEFAULT_ACCENT });
  });

  it('megmutatja a csoportokat és a verziószámot', async () => {
    await renderWithProviders(<SettingsScreen />);

    expect(screen.getByRole('header', { name: 'Megjelenés' })).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Nyelv' })).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Névjegy' })).toBeTruthy();
    // Nem éles környezetben a verzió mellett a környezet neve is látszik
    expect(screen.getByText('1.2.3 · development')).toBeTruthy();
  });

  it('a téma kiválasztása azonnal érvényes, és a telefonra mentődik', async () => {
    await renderWithProviders(<SettingsScreen />);

    await fireEvent.press(screen.getByRole('radio', { name: 'Sötét' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Türkiz' }));

    expect(useThemeStore.getState()).toMatchObject({ mode: 'dark', accent: 'teal' });
    expect(keyValueStorage.getItem('aura.theme')).toContain('"mode":"dark"');
    expect(screen.getByRole('radio', { name: 'Sötét' })).toBeChecked();
  });

  it('nyelvváltáskor az egész képernyő átvált, és a választás mentődik', async () => {
    await renderWithProviders(<SettingsScreen />);

    // Magyar felületen a nyelv saját neve alatt a magyar neve is ott van
    await fireEvent.press(screen.getByRole('radio', { name: 'English, Angol' }));

    expect(useLanguageStore.getState().preference).toBe('en');
    expect(screen.getByRole('header', { name: 'Appearance' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'English' })).toBeChecked();
    expect(keyValueStorage.getItem('aura.language')).toContain('"preference":"en"');
  });

  it('a „Rendszer” alatt látszik, milyen nyelvet választ a telefon', async () => {
    await renderWithProviders(<SettingsScreen />);

    // A jest-expo „telefonja” angol nyelvű
    expect(
      screen.getByRole('radio', { name: 'Rendszer, A telefon nyelvét követi (most: English)' }),
    ).toBeTruthy();
  });
});
```

> **Miért `'English'` a harmadik tesztben az átváltás után, és nem `'English, Angol'`?** Angol felületen az angol nyelv két neve ugyanaz („English”), ezért a `LanguagePicker` nem írja ki kétszer. A teszt így azt is ellenőrzi, hogy a leírás a nyelvvel együtt változik.

> **Mi a `jest.mock('expo-constants', …)`?** A jest-expo „telefonján” nincs verziószám (`0.0.0` lenne). A mock egy ismert verziót ad (`1.2.3`), így a teszt pontosan ellenőrizheti a kiírt szöveget. A `jest.mock` csak ebben a tesztfájlban érvényes.

---

### `src/app/settings/index.tsx`

**Cél:** a `/settings` útvonal. Vékony képernyő: csak a fejlécet állítja be, a tartalom a feature-ben van ([ARCHITECTURE.md 5. fejezet](../ARCHITECTURE.md#5-rétegek-és-mappaszerkezet)).

```tsx
import { Stack } from 'expo-router';

import { SettingsScreen } from '@/features/settings/ui/SettingsScreen';
import { useTranslation } from '@/shared/i18n';

/**
 * Útvonal: aura://settings
 * Vékony képernyő: csak a fejlécet állítja be, a tartalom a settings feature-ben van.
 */
export default function SettingsRoute() {
  const { t } = useTranslation();
  return (
    <>
      {/* Itt (és csak itt) látszik a fejléc a címmel és a „vissza” nyíllal */}
      <Stack.Screen options={{ headerShown: true, title: t('settings.title') }} />
      <SettingsScreen />
    </>
  );
}
```

> **`<Stack.Screen options={…} />` egy oldalon belül:** az Expo Router így engedi, hogy egy képernyő maga állítsa be a saját fejlécét. A cím `t()`-vel készül, ezért nyelvváltáskor a fejléc is átvált. Az Expo Router 58-ban erre van egy újabb, „komponens” írásmód is (`<Stack.Title>`), de az `options` változat továbbra is teljesen támogatott, és kezdőként egyszerűbb.

---

### `src/app/_layout.tsx`

**Változás:** a fejléc színei a témából jönnek. A fejléc alapból továbbra is rejtett.

```tsx
import { Stack } from 'expo-router';

import { env } from '@/core/config/env';
import { createLogger } from '@/core/logger/logger';
import { I18nProvider } from '@/shared/i18n';
import { ThemeProvider, useTheme } from '@/shared/theme';

const logger = createLogger('RootLayout');

logger.info('Az alkalmazás elindult', { appEnv: env.EXPO_PUBLIC_APP_ENV });

/**
 * Gyökér elrendezés – minden képernyő ebbe ágyazódik.
 * Itt vannak a globális providerek: nyelv, téma (később: adatlekérés, DI).
 */
export default function RootLayout() {
  return (
    <I18nProvider>
      <ThemeProvider>
        <ThemedStack />
      </ThemeProvider>
    </I18nProvider>
  );
}

/**
 * A navigációs „verem” a téma színeivel (különben képernyőváltáskor fehér villanás látszana).
 * A fejléc alapból rejtett; a képernyők maguk kapcsolják be (pl. Beállítások).
 */
function ThemedStack() {
  const theme = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.colors.background },
        // A fejléc színei a témából jönnek, így sötét témában is sötét a fejléc
        headerStyle: { backgroundColor: theme.colors.background },
        headerTitleStyle: { color: theme.colors.text },
        // A „vissza” nyíl színe
        headerTintColor: theme.colors.accent,
        // Ne legyen vonal/árnyék a fejléc alatt: a háttérrel egybeolvad
        headerShadowVisible: false,
        // iOS: csak a nyíl látszik, az előző képernyő neve nem
        headerBackButtonDisplayMode: 'minimal',
      }}
    />
  );
}
```

> **iOS-en (később):** az Expo Router 58 az iOS 26-tól alapból „üveghatású”, átlátszó fejlécet használ. Mivel mi háttérszínt adunk meg (`headerStyle.backgroundColor`), a fejlécünk minden platformon egyforma, nem átlátszó, és a tartalom nem csúszik alá. Windows alatt ezt nem tudod kipróbálni, ez csak a 17. feladat iOS-buildjénél lesz érdekes.

---

### `src/app/index.tsx`

**Változások:** új **Beállítások** gomb; a fejlesztői gomb `ghost` stílust kap, hogy ne versenyezzen vele; a navigáció a `useRouter()` hookkal megy.

```tsx
import { useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Button, Screen } from '@/shared/ui';

/** Ideiglenes kezdőképernyő (a 7. feladatban az onboarding váltja fel). */
export default function HomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const styles = useThemedStyles(createStyles);

  return (
    <Screen style={styles.container}>
      <AppText variant="display" color="accent">
        {t('common.appName')}
      </AppText>
      <AppText color="textSecondary">{t('home.tagline')}</AppText>

      <Button
        title={t('settings.title')}
        variant="secondary"
        onPress={() => router.push('/settings')}
        style={styles.firstButton}
      />

      {/* Csak fejlesztés közben látszik */}
      {__DEV__ ? (
        <Button
          title={t('home.designSystem')}
          variant="ghost"
          onPress={() => router.push('/design-system')}
          style={styles.button}
        />
      ) : null}
    </Screen>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.sm,
    },
    firstButton: {
      alignSelf: 'center',
      marginTop: theme.spacing.xl,
    },
    button: {
      alignSelf: 'center',
    },
  });
```

> **Miért `useRouter()` a régi `import { router }` helyett?** Az Expo Router 58 [frissítési útmutatója](https://docs.expo.dev/router/migrate/sdk-57-to-58/) a hookot ajánlja. Tesztben is egyszerűbb: a `useRouter` egy sima függvény, amit a teszt egy „kémre” cserélhet (lásd a következő fájlt).

> A gomb felirata a `settings.title` kulcs („Beállítások”), ugyanaz, mint a képernyő címe. Nem kell rá külön kulcs.

---

### `src/__tests__/HomeScreen.test.tsx`

```tsx
import { fireEvent, screen } from '@testing-library/react-native';

import HomeScreen from '@/app/index';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

// A navigációt egy „kém” függvénnyel helyettesítjük, így ellenőrizhető, hová lépne az app.
// (A jest.mock gyárfüggvényében csak `mock` kezdetű külső változó használható.)
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

describe('HomeScreen', () => {
  beforeEach(() => {
    mockPush.mockClear();
  });

  it('megjeleníti az alkalmazás nevét és szlogenjét', async () => {
    await renderWithProviders(<HomeScreen />);

    expect(screen.getByText('Aura')).toBeTruthy();
    expect(screen.getByText('Itt mindig meghallgatnak.')).toBeTruthy();
  });

  it('angol nyelven angolul jelenik meg', async () => {
    await renderWithProviders(<HomeScreen />, { language: 'en' });

    expect(screen.getByText('Someone here always listens.')).toBeTruthy();
  });

  it('a Beállítások gomb a beállítások képernyőre visz', async () => {
    await renderWithProviders(<HomeScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Beállítások' }));

    expect(mockPush).toHaveBeenCalledWith('/settings');
  });
});
```

> **Miért kell a `mock` előtag?** A Jest a `jest.mock(…)` hívásokat a fájl **legelejére** emeli, még az `import`-ok elé. Ezért a gyárfüggvény csak olyan külső változót használhat, amiről a Jest tudja, hogy szándékos. Ezt a `mock` kezdetű név jelzi.

---

### `src/infrastructure/README.md`

```markdown
# infrastructure

Külső rendszerek **technikai** beállítása és illesztése (Adapter minta):

- `storage/` – kulcs–érték tár a telefonon (expo-sqlite), a beállítások mentéséhez – 4. feladat
- Supabase kliens (5. feladat), ML Kit, LiveKit, push értesítések – később

**Szabály:** képernyők és komponensek nem importálnak innen közvetlenül –
csak a feature-ök `data/` rétege, a store-ok mentése (Zustand `persist`) és a
kompozíciós gyökér (DI).
```

> A szabály egy új kivétellel bővült: a store-ok mentése. A `themeStore` és a `languageStore` nem képernyő és nem komponens, hanem állapot, aminek a mentéshez kell a tár.

---

### `src/shared/README.md`

```markdown
# shared

Több feature által használt, **üzleti logikától mentes** építőelemek:

- `theme/` – design tokenek, világos/sötét/rendszer téma, akcentus színek (`useTheme`, `useThemedStyles`); a választás a telefonra mentődik – 2., 4. feladat
- `ui/` – alap komponensek: `AppText`, `Screen`, `Button`, `Card`, `TextField`, `Avatar`, `SegmentedControl`, `RadioList`, `AccentPicker`, `LanguagePicker` – 2., 4. feladat
- `i18n/` – többnyelvűség (hu/en/de): fordítások, nyelvválasztás (`useTranslation`, `useLanguage`); a választás a telefonra mentődik – 3., 4. feladat
- `lib/` – apró segédfüggvények

**Szabályok:**

- A `shared` nem importálhat a `features/` mappából.
- Nyers színt (hex, rgba) csak a `theme/palette.ts` tartalmazhat. Máshol mindig `theme.colors.*` – ezt az ESLint ellenőrzi.
- Felhasználónak szóló szöveg csak az `i18n/locales/` fájljaiban lehet. Máshol mindig `t('kulcs')` – ezt is az ESLint ellenőrzi.
- Új szöveg először a `hu.ts`-be kerül, utána az `en.ts`-be és a `de.ts`-be (a TypeScript szól, ha kimaradt).
- Kívülről a mappák `index.ts`-éből importálj: `@/shared/theme`, `@/shared/ui`, `@/shared/i18n`.
```

---

## 6. Ellenőrzés / Definition of Done

Akkor vagy kész, ha **minden** pont teljesül:

- [ ] A kezdőképernyő **Beállítások** gombja megnyitja a képernyőt, fejléccel és akcentus színű „vissza” nyíllal. A nyíl és az Android vissza-gombja is visszavisz.
- [ ] A téma, az akcentus szín és a nyelv a Beállításokban **azonnal** átvált, a fejléc címe is.
- [ ] A „Rendszer” nyelvsor alatt látszik, melyik nyelvet választja a telefon (pl. „most: Magyar”).
- [ ] A Névjegyben ez áll: _Verzió – 1.0.0 · development_.
- [ ] **Sötét + Rózsa + English** beállítás után az Expo Go teljes bezárása és újranyitása után az app **rögtön** így indul, világos villanás nélkül.
- [ ] A kirakat Nyelv kártyáján az új rádiógombos lista van.
- [ ] A `.catch(DEFAULT_THEME_MODE)` törlésekor a `themeStore` tesztje elbukik (kipróbáltad, majd visszaállítottad).
- [ ] A `src/` alatt nincs több `TODO(4. feladat)`: `git grep -n "TODO(4" -- src` nem ír ki semmit.
- [ ] Az `I18nProvider.test.tsx` már nem azonos a `locales.test.ts`-sel: `git diff --no-index --stat src/shared/i18n/locales.test.ts src/shared/i18n/I18nProvider.test.tsx` kiír egy sort a változásokról.
- [ ] `npm run validate`: végig zöld, `Tests: 82 passed, 82 total` (16 tesztfájl).
- [ ] A CI zöld a Pull Requesten.
- [ ] Az ág be van olvasztva a `main`-be, és helyben törölve van.

---

## 7. Commit üzenetek összefoglalója

```text
docs: add task 04 settings shell and record storage decision
chore: add expo-sqlite for on-device storage
test: restore i18n provider tests
feat: persist theme and language choice on the device
feat: add radio list and language picker
feat: add settings screen with about section
docs: describe storage folder and new ui components
Merge pull request #4 from .../feature/settings-shell     ← a GitHub készíti
```

---

## 8. Gyakori hibák és megoldásuk

| Tünet                                                                                              | Ok                                                                                                            | Megoldás                                                                                                                                                          |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npx expo install` végén: _„Cannot automatically write to dynamic config at: app.config.ts”_       | Az Expo nem módosítja a `.ts` konfigurációt                                                                   | Várható. A plugint kézzel vedd fel az `app.json`-ba ([2. lépés](#2-lépés--az-expo-sqlite-telepítése))                                                             |
| `typecheck` (vagy `git push`): _„Argument of type '"/settings"' is not assignable to parameter …”_ | A `.expo/types/router.d.ts` még a régi útvonalakat ismeri                                                     | Futtasd egyszer az `npx expo start`-ot (ez frissíti), állítsd le, és futtasd újra a `typecheck`-et                                                                |
| Teszt: _„TypeError: \_ExpoSQLite.default.NativeDatabase is not a constructor”_                     | Nem él az expo-sqlite mockja: hiányzik a `jest.setup.ts`, vagy nincs felvéve a `package.json`-ba              | Ellenőrizd, hogy a `jest.setup.ts` a projekt gyökerében van, és a `"jest"` részben ott a `"setupFiles": ["<rootDir>/jest.setup.ts"]`                              |
| Teszt: _„AppError: Hibás környezeti beállítás (.env): EXPO_PUBLIC_APP_ENV …”_                      | A Jest nem olvassa a `.env.local`-t, és a `jest.setup.ts`-ből hiányzik a környezet megadása                   | A `jest.setup.ts` elején legyen ott: `process.env.EXPO_PUBLIC_APP_ENV = 'development';`                                                                           |
| `(node:…) ExperimentalWarning: localStorage is not available because --localstorage-file …`        | Az újabb Node.js figyelmeztet, amikor a Zustand `persist` alapbeállítása belenéz a `localStorage`-ba          | Nem hiba, nem kell vele foglalkozni. A mi tárunkat ez nem érinti                                                                                                  |
| `npm test` 76 tesztet mutat, nem 68-at                                                             | Még nem cserélted le az `I18nProvider.test.tsx` tartalmát                                                     | [3. lépés](#3-lépés--javítás-a-3-feladatból-a-nyelvváltás-tesztje)                                                                                                |
| Teszt: _„Unable to find an element with role: radio, name: English, Angol”_                        | Hiányzik a `language.names` a `hu.ts`-ből, vagy a `LanguagePicker` nem kapja meg a leírást                    | Hasonlítsd össze a `hu.ts`-t és a `LanguagePicker.tsx`-et az 5. fejezettel                                                                                        |
| Újraindítás után visszaáll az alapértelmezett téma/nyelv                                           | Csak az `r`-rel töltötted újra a régi kóddal, vagy a `name` (`aura.theme`) közben megváltozott                | Ellenőrizd a `persist` beállítását. A `name`-et soha ne nevezd át: az új kulcs alatt nincs mentett adat                                                           |
| Nem jelenik meg a fejléc a Beállításokon                                                           | Hiányzik a `headerShown: true` a `src/app/settings/index.tsx`-ből                                             | `<Stack.Screen options={{ headerShown: true, title: t('settings.title') }} />`                                                                                    |
| Fölül dupla üres sáv van a fejléc alatt                                                            | A `Screen` a `'top'` szélen is helyet hagy                                                                    | `<Screen scroll edges={['bottom', 'left', 'right']}>`                                                                                                             |
| Teszt: _„Attempted to navigate from a component rendered outside the Expo Router root …”_          | A `HomeScreen` tesztből hiányzik a `jest.mock('expo-router', …)`, ezért a valódi navigáció próbálna elindulni | Másold be a teljes `HomeScreen.test.tsx`-et az 5. fejezetből                                                                                                      |
| Szeretnéd törölni a mentett beállításokat                                                          | –                                                                                                             | A Beállításokban válaszd vissza a Rendszert. Vagy Android: _Beállítások → Alkalmazások → Expo Go → Tárhely → Adatok törlése_ (ez az Expo Go más adatait is törli) |
| `npm warn install-scripts ... @parcel/watcher`                                                     | Egy fejlesztői segédcsomag opcionális telepítő szkriptje le van tiltva                                        | Nem kell vele foglalkozni, a telepítés sikeres                                                                                                                    |

---

## 9. Mit tanultál?

- Hogyan **ment** a Zustand a telefonra (`persist`), és mire jó a `name`, a `version`, a `partialize` és a `merge`.
- Miért számít, hogy a tár **szinkron** vagy **aszinkron**, és mi az a „villanás” induláskor.
- Miért nem bízunk meg a **saját mentett adatunkban** sem, és hogyan ellenőrizzük mezőnként a zod `.catch()`-csel.
- Hogyan készül egy **mock** (`jest.mock`), és mire való a Jest **`setupFiles`**: közös beállítások minden teszthez.
- Hogyan ad egy képernyő magának **natív fejlécet** (`Stack.Screen options`), és hogyan kapja a fejléc a téma színeit.
- Mik a **típusos útvonalak**, és miért kell az `npx expo start` egy új útvonal után.
- Hogyan épül egy **általános komponensre** (`RadioList`) egy konkrét (`LanguagePicker`), és mitől akadálymentes egy rádiógombos lista.
- Hogyan veszel észre egy **tesztfájl-hibát**: a tesztek száma (76 a várt 68 helyett) árulkodó jel volt.

---

## ➡️ Következő feladat előnézete: 5. `feature/supabase-setup`

Jön a **backend**:

- **Supabase projekt** az EU-ban (Frankfurt), és a kulcsok biztonságos kezelése (`.env.local`, `EXPO_PUBLIC_` szabály);
- **Supabase CLI** és **helyi fejlesztői adatbázis**. Ehhez a **Docker Desktop** kell. Ha teheted, telepítsd előre (a telepítés és az első indítás eltarthat egy ideig);
- a **Supabase kliens** az appban, a mostani expo-sqlite tárra építve, és döntés arról, hogyan tároljuk biztonságosan a bejelentkezési munkamenetet;
- **típusgenerálás**: az adatbázis tábláiból TypeScript típusok.

> Szólj, ha végeztél (vagy elakadtál), és jöhet az 5. feladat!
