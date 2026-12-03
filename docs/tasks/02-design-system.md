# 2. feladat – Design system (`feature/design-system`)

|                       |                             |
| --------------------- | --------------------------- |
| **Git ág**            | `feature/design-system`     |
| **Előző feladat**     | 1. `chore/project-setup` ✅ |
| **Következő feladat** | 3. `feature/i18n`           |
| **Becsült idő**       | 4–6 óra                     |
| **Nehézség**          | ⭐⭐☆☆☆                     |

---

## 1. Cél és miért

Felépítjük az Aura **vizuális alapjait**. Innentől minden képernyő ezekből az építőkockákból áll össze.

A feladat végére:

- ✅ van egy **design token** rendszer: színek, betűstílusok, térközök, lekerekítések, árnyékok, animációs idők;
- ✅ működik a **világos, sötét és rendszer** téma, és **5 választható akcentus szín** (ibolya, kék, türkiz, rózsa, borostyán);
- ✅ egy **automatikus teszt garantálja**, hogy minden téma × akcentus kombinációban olvasható a szöveg (WCAG AA kontraszt);
- ✅ elkészülnek az **alap UI komponensek**: `AppText`, `Screen`, `Button`, `Card`, `TextField`, `Avatar`, `SegmentedControl`, `AccentPicker`;
- ✅ finom **animációk**: a gomb megnyomáskor „besüpped”, a beviteli mező kerete fókuszkor átszíneződik, a kártyák beúsznak. Ha a telefonon be van kapcsolva a „Mozgás csökkentése”, az animációk maguktól kikapcsolnak;
- ✅ van egy fejlesztői **„Design system” kirakat** képernyő, ahol mindent egyszerre látsz, és élőben válthatsz témát;
- ✅ eltűnnek a beégetett színek az `index.tsx`-ből, és **az ESLint megtiltja**, hogy bárhová máshová újra bekerüljenek.

**Miért most, és miért ilyen alaposan?** A következő 29 feladat mind képernyőket épít. Ha most egyszer jól megcsináljuk a színeket és a komponenseket, később:

- a sötét téma és az akcentus szín **magától működik** minden új képernyőn;
- egy szín vagy betűméret módosítása **egyetlen helyen** történik;
- az akadálymentesség (kontraszt, képernyőolvasó, nagy betű) **alapból** benne van, nem utólag kell foltozni.

> 💬 **A meghozott döntések** (az [ARCHITECTURE.md 3. fejezetében](../ARCHITECTURE.md#3-meghozott-döntések) is szerepelnek): saját téma + `StyleSheet` (nincs külső stíluskönyvtár), rendszerbetűtípus, WCAG 2.2 AA kontraszt.

---

## 2. Előfeltételek

- Az **1. feladat kész**, és be van olvasztva a `main`-be.
- `npm run validate` a `main` ágon zöld.
- Az emulátor vagy az Expo Go a telefonon működik (mint az 1. feladatban).

Új eszközt nem kell telepíteni. Egyetlen új npm csomag lesz: a **Zustand**.

---

## 3. Háttértudás (röviden)

| Fogalom                             | Magyarázat                                                                                                                                                                                                                                              |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Design token**                    | Egy névvel ellátott tervezési érték, pl. `spacing.lg = 16` vagy `colors.accent`. A kód a nevet használja, nem a számot vagy a színkódot. Így egy érték módosítása egy helyen történik                                                                   |
| **Primitív vs. szemantikus szín**   | A **primitív** szín a nyers árnyalat (`violet[600] = #7C3AED`). A **szemantikus** szín a szerepet mondja meg (`colors.accent`, `colors.text`). A komponensek csak szemantikus színt használnak, ezért téma- és akcentusváltáskor maguktól átszíneződnek |
| **Világos / sötét / rendszer téma** | A „rendszer” mód a telefon beállítását követi (`useColorScheme()`). A felhasználó ezt fixen világosra vagy sötétre állíthatja                                                                                                                           |
| **Akcentus szín**                   | Az app „fő színe”: fő gombok, linkek, kijelölések. A felhasználó választhatja                                                                                                                                                                           |
| **Kontraszt (WCAG AA)**             | Mennyire válik el a szöveg a hátterétől (1:1 … 21:1). A nemzetközi akadálymentességi szabvány szerint normál szövegnél **legalább 4.5:1**, keretnél és ikonnál **legalább 3:1** kell                                                                    |
| **React Context**                   | Egy érték (itt: az aktuális téma) „szétosztása” az egész komponensfán, anélkül hogy minden szinten propként kellene továbbadni                                                                                                                          |
| **Zustand**                         | Pici könyvtár helyi állapothoz (itt: a választott téma és akcentus). Bárhonnan olvasható és módosítható, és csak azok a komponensek renderelődnek újra, amelyeket érint a változás                                                                      |
| **Reanimated**                      | Animációs könyvtár. Az animáció a telefon **UI szálán** fut, ezért akkor is folyamatos, ha a JavaScript éppen dolgozik. Az alapegysége a **shared value** (`useSharedValue`): egy szám, amit animálni lehet                                             |
| **Mozgás csökkentése**              | Akadálymentességi beállítás (Android: _Animációk eltávolítása_, iOS: _Mozgás csökkentése_). A Reanimated animációi alapból tiszteletben tartják (`ReduceMotion.System`)                                                                                 |
| **Akadálymentességi propok**        | `accessibilityRole`, `accessibilityLabel`, `accessibilityState`: ezekből tudja a képernyőolvasó (TalkBack, VoiceOver), hogy egy elem gomb, mi a neve, és le van-e tiltva                                                                                |
| **Barrel fájl (`index.ts`)**        | Egy mappa „kirakata”: összegyűjti, amit a mappa kifelé kínál. Így `import { Button } from '@/shared/ui'` működik, és a mappán belüli átszervezés nem töri el a többi kódot                                                                              |

### Hogyan áll össze a téma?

```mermaid
flowchart LR
  P["palette.ts<br/>nyers színek"] --> C["colors.ts<br/>szemantikus színek"]
  T["tokens.ts<br/>térköz, betű, mozgás"] --> TH["theme.ts<br/>getTheme()"]
  C --> TH
  ST["themeStore (Zustand)<br/>mode + accent"] --> TP["ThemeProvider"]
  SYS["useColorScheme()<br/>a telefon beállítása"] --> TP
  TH --> TP
  TP -->|"useTheme()"| UI["AppText, Button, Card …"]
```

1. A **`palette.ts`** az egyetlen hely, ahol színkód (`#7C3AED`) állhat.
2. A **`colors.ts`** ebből szemantikus színeket készít, külön világos és sötét témára.
3. A **`theme.ts`** mindent egy `Theme` objektumba gyűjt, és előre kiszámolja mind a 10 kombinációt (2 séma × 5 akcentus).
4. A **`ThemeProvider`** eldönti, melyik kell (a felhasználó választása + a telefon beállítása), és Contexten keresztül továbbadja.
5. A komponensek a **`useTheme()`** vagy a **`useThemedStyles()`** hookkal kérik el.

> ⚠️ **A témaválasztás még nem mentődik.** Újraindítás után visszaáll a „Rendszer” módra és az ibolya színre. A mentést a 4. feladat (Beállítások) hozza, egyetlen sor hozzáadásával.

---

## 4. Lépésről lépésre

> 💡 Minden parancsot a **VS Code termináljában** futtass, az `Aura` mappában. A fájlok teljes tartalma az [5. fejezetben](#5-fájlok-részletezése) van. Mindig **másold be az egészet**, ne gépeld újra.

### 1. lépés – Új ág és a feladatleírás

```powershell
git switch main
git pull
git switch -c feature/design-system
git add docs
git commit -m "docs: add task 02 design system and record styling decisions"
```

**Mit csinál?**

- `git pull`: letölti a GitHubról a `main` legfrissebb állapotát (a beolvasztott 1. feladatot).
- `git switch -c feature/design-system`: új ág a feladatnak. **Innentől minden ezen történik.**
- Az első commit ezt a feladatleírást és az `ARCHITECTURE.md` frissítését (új döntések) menti.

### 2. lépés – A Zustand telepítése

```powershell
npx expo install zustand
```

Az `npx expo install` az SDK 58-cal kompatibilis verziót választja (jelenleg `5.1.x`).

> Ha egy `npm warn install-scripts ... @parcel/watcher` figyelmeztetést látsz: nem baj, a telepítés sikeres. Ez egy fejlesztői segédcsomag opcionális lépése, nekünk nem kell.

```powershell
git add package.json package-lock.json
git commit -m "chore: add zustand for local ui state"
```

### 3. lépés – Design tokenek és színtémák

Hozd létre a `src/shared/theme/` mappát, benne ezeket a fájlokat ([5. fejezet](#srcsharedthemepalettets)):

| Fájl               | Mit tartalmaz?                                                      |
| ------------------ | ------------------------------------------------------------------- |
| `palette.ts`       | A nyers színskálák. **Csak itt lehet színkód**                      |
| `tokens.ts`        | Térközök, lekerekítések, betűstílusok, animációs idők               |
| `colors.ts`        | A szemantikus színek világos és sötét témára, minden akcentushoz    |
| `contrast.ts`      | A WCAG kontrasztarány kiszámítása (tiszta függvény)                 |
| `theme.ts`         | A `Theme` típus, a `resolveColorScheme()` és a `getTheme()`         |
| `contrast.test.ts` | Mind a 10 téma × akcentus kombinációban ellenőrzi az olvashatóságot |
| `theme.test.ts`    | A témaválasztás logikájának tesztje                                 |

Futtasd a teszteket:

```powershell
npm test
```

Elvárt eredmény: `Tests: 35 passed, 35 total` (a régi 8 + 27 új).

> 🔍 **Próbáld ki, hogy a kontrasztteszt véd:** a `colors.ts`-ben a `LIGHT_ACCENT_SHADE`-nél írd át a `teal: 700`-at `teal: 600`-ra, és futtasd újra az `npm test`-et. A teszt elbukik, mert a fehér szöveg a világosabb türkizen nehezen olvasható (3.7:1 < 4.5:1). **Utána állítsd vissza 700-ra!**

```powershell
git add src/shared/theme
git commit -m "feat: add design tokens and color themes"
```

### 4. lépés – Téma állapot és ThemeProvider

Hozd létre ([5. fejezet](#srcsharedthemethemestorets)):

- `src/shared/theme/themeStore.ts`: a felhasználó választása (Zustand).
- `src/shared/theme/useTheme.ts`: a `useTheme()` és a `useThemedStyles()` hook.
- `src/shared/theme/ThemeProvider.tsx`: kiszámolja és továbbadja a témát, beállítja az állapotsort.
- `src/shared/theme/index.ts`: a téma „kirakata” (barrel).
- `src/test-utils/renderWithTheme.tsx`: tesztsegéd, ami a komponenst a providerekbe csomagolja.
- `src/shared/theme/ThemeProvider.test.tsx`

> ⚠️ A `renderWithTheme.tsx` **nem** a `src/__tests__/` mappába kerül! Az onnan származó minden fájlt a Jest tesztnek tekint, és hibát jelezne, hogy nincs benne teszt.

```powershell
npm test
npm run typecheck
```

Elvárt eredmény: `Tests: 38 passed, 38 total`, és a típusellenőrzés hiba nélkül lefut.

```powershell
git add src/shared/theme src/test-utils
git commit -m "feat: add theme provider with light, dark and system modes"
```

### 5. lépés – Alap UI komponensek

**5/a. Jest beállítás a Reanimatedhez.** A Reanimated natív modult használ, ami tesztben nem létezik. A Reanimated ezért ad egy saját Jest „feloldót” (resolver), ami a natív részek helyett a tesztelhető változatot tölti be. Egészítsd ki a `package.json` `"jest"` részét egy `"resolver"` sorral ([5. fejezet](#packagejson-módosítás)).

> E nélkül minden teszt, ami animált komponenst renderel, ezzel a hibával áll le: _„Cannot read properties of undefined (reading 'loadUnpackersWithCode')”_.

**5/b. Komponensek.** Hozd létre a `src/shared/ui/` mappát ([5. fejezet](#srcshareduiapptexttsx)):

| Fájl                                                           | Mire jó?                                                                    |
| -------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `AppText.tsx`                                                  | Az app egyetlen szövegkomponense (betűstílus + szemantikus szín)            |
| `Screen.tsx`                                                   | Minden képernyő alapja: háttér + biztonságos terület (notch, állapotsor)    |
| `Button.tsx`                                                   | Gomb 4 változatban, töltés és letiltott állapottal, „besüppedő” animációval |
| `Card.tsx`                                                     | Enyhén árnyékolt felület                                                    |
| `TextField.tsx`                                                | Beviteli mező címkével, hibaüzenettel, animált fókuszkerettel               |
| `avatarUtils.ts`                                               | Monogram és névből számolt szín (tiszta függvények)                         |
| `Avatar.tsx`                                                   | Kör alakú monogram                                                          |
| `SegmentedControl.tsx`                                         | Választó néhány lehetőség közül (pl. Rendszer / Világos / Sötét)            |
| `AccentPicker.tsx`                                             | Színminták az akcentus kiválasztásához                                      |
| `index.ts`                                                     | A komponensek „kirakata”                                                    |
| `avatarUtils.test.ts`, `Button.test.tsx`, `TextField.test.tsx` | Tesztek                                                                     |

**Két fontos minta, amit itt látsz először:**

1. **Stílus a témából:** a stílusokat egy fájlszintű függvény (`createStyles`) készíti a témából, és a komponens a `useThemedStyles(createStyles)` hookkal kéri el. A stílus csak témaváltáskor számolódik újra.
2. **Animáció React Compilerrel:** a projektben be van kapcsolva a React Compiler (`app.json` → `"reactCompiler": true`). Mellette a shared value-t a **`.get()`** és **`.set()`** metódussal olvassuk és írjuk, a régi `.value` helyett. Így a Compiler nem keveri össze a sima React állapottal.

```powershell
npm test
npm run typecheck
```

Elvárt eredmény: `Tests: 48 passed, 48 total`.

> A `HomeScreen` teszt ebben a lépésben még a régi kezdőképernyőt teszteli, ezért még átmegy. A 6. lépésben frissítjük.

```powershell
git add package.json src/shared/ui
git commit -m "feat: add base ui components"
```

### 6. lépés – Bekötés: gyökér, kezdőképernyő, kirakat

Hozd létre vagy cseréld le ([5. fejezet](#srcfeaturesdesign-showcaseuidesignshowcasescreentsx)):

- `src/features/design-showcase/ui/DesignShowcaseScreen.tsx` (új): a fejlesztői kirakat.
- `src/app/design-system.tsx` (új): a kirakat útvonala. Éles buildben a kezdőképernyőre irányít.
- `src/app/_layout.tsx` (csere): a `ThemeProvider` az egész app köré kerül.
- `src/app/index.tsx` (csere): a kezdőképernyő tokenekkel, beégetett színek nélkül.
- `src/__tests__/HomeScreen.test.tsx` (csere): `renderWithTheme`-mel renderel.

> ⚠️ **Expo Router szabály:** a kirakat komponense a `src/features/` alatt van, a `src/app/design-system.tsx` csak egy vékony útvonal, ami megjeleníti. A `src/app/`-ban minden fájl útvonal lesz.

**Indítsd el az appot** (ez egyben frissíti az útvonalak típusait is, lásd lent):

```powershell
npx expo start -c
```

**Próbáld ki kézzel:**

1. A kezdőképernyőn az **„Aura”** felirat az akcentus színben látszik, alatta a szlogen, és egy **„Design system”** gomb.
2. A gombra koppintva megnyílik a kirakat. A kártyák lépcsőzetesen beúsznak.
3. **Téma:** válts _Világos_ ↔ _Sötét_ között. Minden azonnal átszíneződik, az állapotsor ikonjai is (sötét témán világosak).
4. **Rendszer mód:** válaszd a _Rendszer_-t, majd a telefon beállításaiban kapcsold be/ki a sötét módot. Az app követi.
5. **Akcentus:** koppints a színmintákra. A gombok, a kijelölés és a fókuszkeret színe változik.
6. **Gombok:** a gombok megnyomáskor kicsit „besüppednek”. A _Mentés_ 1,5 másodpercig töltés jelzőt mutat. A _Letiltva_ nem reagál.
7. **Beviteli mező:** koppints bele: a keret akcentus színű lesz. Írj be 1–2 karaktert: piros keret és hibaüzenet jelenik meg.
8. **(Ajánlott) Nagy betűméret:** a telefon beállításaiban állítsd a betűméretet a legnagyobbra. A szövegek nőnek, de a felület nem esik szét.
9. **(Ajánlott) Mozgás csökkentése:** Androidon _Beállítások → Kisegítő lehetőségek → Animációk eltávolítása_. Ezután az animációk azonnal, mozgás nélkül váltanak.

Állítsd le az appot (**Ctrl + C**), majd:

```powershell
npm run typecheck
npm test
```

> ❓ **Miért kellett előbb az `expo start`?** A projektben be van kapcsolva a **typed routes** (`app.json` → `"typedRoutes": true`): a TypeScript ellenőrzi, hogy a `router.push('/design-system')` létező útvonalra mutat-e. Az útvonalak listáját az `expo start` generálja a `.expo/types/router.d.ts`-be. Ha új útvonal után előbb futtatod a `typecheck`-et, ezt a hibát kapod: _„Argument of type '"/design-system"' is not assignable to parameter of type ...”_. Megoldás: egyszer indítsd el az `npx expo start`-ot.

```powershell
git add src
git commit -m "feat: themed home screen and design system showcase"
```

### 7. lépés – Védőkorlát a beégetett színek ellen (ESLint)

Cseréld le az `eslint.config.js` tartalmát ([5. fejezet](#eslintconfigjs)). Az új szabály hibát jelez, ha a `src/` alatt bárhol színkód (`'#FFF'`, `'rgba(...)'`) áll, kivéve a `palette.ts`-t és a teszteket.

**Próbáld ki, hogy működik:** hozz létre egy ideiglenes fájlt `src/shared/proba.ts` néven ezzel a tartalommal:

```ts
export const proba = '#FF0000';
```

```powershell
npm run lint
```

Elvárt eredmény: `error  Ne égess be színt! Használd a téma színeit (theme.colors.*) ...`. 🎉

**Töröld a `src/shared/proba.ts` fájlt**, majd futtasd újra az `npm run lint`-et. Most nem szabad hibát kiírnia.

```powershell
git add eslint.config.js
git commit -m "chore: forbid hardcoded colors outside the palette"
```

### 8. lépés – A `shared` mappa leírása

Cseréld le a `src/shared/README.md` tartalmát ([5. fejezet](#srcsharedreadmemd)).

```powershell
git add src/shared/README.md
git commit -m "docs: describe shared theme and ui folders"
```

### 9. lépés – Végső ellenőrzés és beolvasztás

```powershell
npm run validate
```

**Mindennek zöldnek kell lennie** (`Tests: 48 passed`). Utána nézd végig a [Definition of Done](#6-ellenőrzés--definition-of-done) listát.

Feltöltés és Pull Request:

```powershell
git push -u origin feature/design-system
```

> A `pre-push` hook feltöltés előtt lefuttatja a típusellenőrzést és a teszteket. Ha valamelyik elbukik, a feltöltés nem történik meg.

1. A GitHubon nyiss egy **Pull Requestet** (`feature/design-system` → `main`). A GitHub a push után fel is ajánlja egy sárga sávban (_Compare & pull request_).
2. Várd meg, amíg a **CI zöld** lesz.
3. Kattints a _Merge pull request_ gombra.

Utána helyben:

```powershell
git switch main
git pull
git branch -d feature/design-system
```

> 💡 A Pull Request beolvasztása után helyben **csak `git pull`** kell, külön `git merge` nem. (Az 1. feladatnál a PR mellett egy helyi merge is készült, ezért van a történetben két merge commit. Nem baj, de innentől elég a PR.)

---

## 5. Fájlok részletezése

### A projekt szerkezete a feladat végén

Csak az új (🆕) és a módosított (✏️) fájlok:

```text
Aura/
├── docs/
│   ├── ARCHITECTURE.md                         ✏️ (új döntések)
│   └── tasks/02-design-system.md               🆕 (ez a fájl)
├── src/
│   ├── __tests__/HomeScreen.test.tsx           ✏️
│   ├── app/
│   │   ├── _layout.tsx                         ✏️
│   │   ├── design-system.tsx                   🆕
│   │   └── index.tsx                           ✏️
│   ├── features/
│   │   └── design-showcase/ui/
│   │       └── DesignShowcaseScreen.tsx        🆕
│   ├── shared/
│   │   ├── README.md                           ✏️
│   │   ├── theme/
│   │   │   ├── colors.ts                       🆕
│   │   │   ├── contrast.test.ts                🆕
│   │   │   ├── contrast.ts                     🆕
│   │   │   ├── index.ts                        🆕
│   │   │   ├── palette.ts                      🆕
│   │   │   ├── theme.test.ts                   🆕
│   │   │   ├── theme.ts                        🆕
│   │   │   ├── ThemeProvider.test.tsx          🆕
│   │   │   ├── ThemeProvider.tsx               🆕
│   │   │   ├── themeStore.ts                   🆕
│   │   │   ├── tokens.ts                       🆕
│   │   │   └── useTheme.ts                     🆕
│   │   └── ui/
│   │       ├── AccentPicker.tsx                🆕
│   │       ├── AppText.tsx                     🆕
│   │       ├── Avatar.tsx                      🆕
│   │       ├── avatarUtils.test.ts             🆕
│   │       ├── avatarUtils.ts                  🆕
│   │       ├── Button.test.tsx                 🆕
│   │       ├── Button.tsx                      🆕
│   │       ├── Card.tsx                        🆕
│   │       ├── index.ts                        🆕
│   │       ├── Screen.tsx                      🆕
│   │       ├── SegmentedControl.tsx            🆕
│   │       └── TextField.tsx                   🆕
│   └── test-utils/
│       └── renderWithTheme.tsx                 🆕
├── eslint.config.js                            ✏️
├── package.json                                ✏️ (zustand + jest resolver)
└── package-lock.json                           ✏️
```

**Import konvenció:**

- Más mappából a „kirakaton” keresztül: `import { Button } from '@/shared/ui'`, `import { useTheme } from '@/shared/theme'`.
- Ugyanabból a mappából relatívan: `import { AppText } from './AppText'`.
- A `shared/theme` mappán belül **soha** ne importálj a saját `index.ts`-éből (`@/shared/theme`), mert az körkörös importot okozhat. Ott mindig relatívan.

---

### `src/shared/theme/palette.ts`

**Cél:** a nyers színskálák, 50-es (legvilágosabb) és 950-es (legsötétebb) árnyalat között. Ez az egyetlen fájl, ahol színkód állhat.

```ts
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
```

---

### `src/shared/theme/tokens.ts`

**Cél:** a témától független tokenek. A számok a 4-es rácsra épülnek (4, 8, 12, 16 …), mert így a térközök arányosak és következetesek.

```ts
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
```

---

### `src/shared/theme/colors.ts`

**Cél:** a szemantikus színek. Világos témában az akcentus sötétebb árnyalat fehér szöveggel. Sötét témában világosabb árnyalat sötét szöveggel. Így mindkét témában jó a kontraszt, és a sötét téma nem „vakít”.

```ts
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
```

---

### `src/shared/theme/contrast.ts`

**Cél:** a WCAG kontrasztarány kiszámítása. Tiszta függvény: csak a bemenetétől függ, ezért könnyű tesztelni.

```ts
/**
 * WCAG kontrasztarány két szín között (1 = nincs kontraszt, 21 = fekete a fehéren).
 *
 * Elvárások (WCAG 2.2 AA):
 * - normál szöveg: legalább 4.5
 * - nagy szöveg, ikonok, beviteli mezők kerete: legalább 3
 *
 * Csak `#RRGGBB` formátumot fogad el.
 * Forrás: https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio
 */
export function contrastRatio(colorA: string, colorB: string): number {
  const lumA = relativeLuminance(colorA);
  const lumB = relativeLuminance(colorB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

function relativeLuminance(hex: string): number {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) {
    throw new Error(`contrastRatio: csak #RRGGBB formátum támogatott, kapott: ${hex}`);
  }
  const value = Number.parseInt(hex.slice(1), 16);
  const channels = [(value >> 16) & 255, (value >> 8) & 255, value & 255].map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const [r = 0, g = 0, b = 0] = channels;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
```

---

### `src/shared/theme/theme.ts`

**Cél:** minden token egy `Theme` objektumban, és a két döntés: _melyik séma_ (`resolveColorScheme`) és _melyik téma_ (`getTheme`).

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

/** A felhasználó választása: a rendszert követi, vagy fixen világos/sötét. */
export type ThemeMode = 'system' | ColorScheme;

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

---

### `src/shared/theme/contrast.test.ts`

**Cél:** a „biztonsági háló” a színekhez. Ha valaki később olyan színt állít be, ami valamelyik témában olvashatatlan, ez a teszt azonnal jelez.

```ts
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
```

> A `describe.each` ugyanazt a tesztcsoportot lefuttatja minden kombinációra (2 séma × 5 akcentus = 10 csoport, csoportonként 2 teszt).

---

### `src/shared/theme/theme.test.ts`

```ts
import { getTheme, resolveColorScheme } from './theme';

describe('resolveColorScheme', () => {
  it('„system” módban a telefon beállítását követi', () => {
    expect(resolveColorScheme('system', 'dark')).toBe('dark');
    expect(resolveColorScheme('system', 'light')).toBe('light');
  });

  it('ismeretlen rendszerbeállításnál világos témát ad', () => {
    expect(resolveColorScheme('system', null)).toBe('light');
    expect(resolveColorScheme('system', undefined)).toBe('light');
    expect(resolveColorScheme('system', 'unspecified')).toBe('light');
  });

  it('a felhasználó választása felülírja a rendszert', () => {
    expect(resolveColorScheme('light', 'dark')).toBe('light');
    expect(resolveColorScheme('dark', 'light')).toBe('dark');
  });
});

describe('getTheme', () => {
  it('ugyanarra a kérésre ugyanazt az objektumot adja (stabil referencia)', () => {
    expect(getTheme('dark', 'teal')).toBe(getTheme('dark', 'teal'));
  });

  it('a séma és az akcentus is megjelenik a témában', () => {
    const theme = getTheme('dark', 'rose');

    expect(theme.scheme).toBe('dark');
    expect(theme.accent).toBe('rose');
    expect(theme.colors.background).not.toBe(getTheme('light', 'rose').colors.background);
    expect(theme.colors.accent).not.toBe(getTheme('dark', 'blue').colors.accent);
  });
});
```

---

### `src/shared/theme/themeStore.ts`

**Cél:** a felhasználó témaválasztása. A Zustand `create` függvénye egy hookot ad (`useThemeStore`), amivel bármelyik komponens olvashatja és módosíthatja az értéket.

```ts
import { create } from 'zustand';

import type { AccentName } from './colors';
import { DEFAULT_ACCENT, DEFAULT_THEME_MODE, type ThemeMode } from './theme';

type ThemeState = {
  mode: ThemeMode;
  accent: AccentName;
  setMode: (mode: ThemeMode) => void;
  setAccent: (accent: AccentName) => void;
};

/**
 * A felhasználó témaválasztása (helyi állapot, Zustand).
 * TODO(4. feladat): mentés a készülékre (`persist`), hogy újraindítás után is megmaradjon.
 */
export const useThemeStore = create<ThemeState>()((set) => ({
  mode: DEFAULT_THEME_MODE,
  accent: DEFAULT_ACCENT,
  setMode: (mode) => set({ mode }),
  setAccent: (accent) => set({ accent }),
}));
```

> **Olvasás szelektorral:** `useThemeStore((state) => state.mode)`. Így a komponens csak akkor renderelődik újra, ha a `mode` változik, az `accent` változása nem érinti.

---

### `src/shared/theme/useTheme.ts`

**Cél:** a téma elérése komponensből.

```ts
import { createContext, useContext, useMemo } from 'react';

import type { Theme } from './theme';

/** A ThemeProvider ezen keresztül adja tovább az aktuális témát. */
export const ThemeContext = createContext<Theme | null>(null);

/** Az aktuális téma (színek, térközök, betűk …). */
export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) {
    throw new Error(
      'useTheme(): hiányzik a ThemeProvider. Tedd a komponenst a <ThemeProvider> alá ' +
        '(az appban a src/app/_layout.tsx, tesztben a renderWithTheme gondoskodik róla).',
    );
  }
  return theme;
}

/**
 * Témafüggő stílusok. A `factory` a témából StyleSheet-et készít; csak akkor fut
 * újra, ha a téma megváltozik.
 *
 * ⚠️ A `factory`-t a komponensen KÍVÜL definiáld (fájlszinten), különben minden
 * rendereléskor új függvény jön létre, és a gyorsítótár hatástalan.
 *
 * @example
 * const createStyles = (theme: Theme) => StyleSheet.create({ box: { padding: theme.spacing.lg } });
 * function MyComponent() { const styles = useThemedStyles(createStyles); … }
 */
export function useThemedStyles<T>(factory: (theme: Theme) => T): T {
  const theme = useTheme();
  return useMemo(() => factory(theme), [factory, theme]);
}
```

---

### `src/shared/theme/ThemeProvider.tsx`

**Cél:** a téma kiszámítása és szétosztása, az állapotsor és a natív háttérszín beállítása.

```tsx
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { type ReactNode, useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { createLogger } from '@/core/logger/logger';

import { getTheme, resolveColorScheme } from './theme';
import { useThemeStore } from './themeStore';
import { ThemeContext } from './useTheme';

const logger = createLogger('ThemeProvider');

/**
 * Kiszámolja az aktuális témát (a felhasználó választása + a telefon beállítása),
 * és az egész alkalmazás számára elérhetővé teszi (`useTheme()`).
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const mode = useThemeStore((state) => state.mode);
  const accent = useThemeStore((state) => state.accent);

  const theme = getTheme(resolveColorScheme(mode, systemScheme), accent);
  const backgroundColor = theme.colors.background;

  useEffect(() => {
    // A natív gyökérnézet háttere: így képernyőváltáskor nem villan fehéren a sötét téma.
    SystemUI.setBackgroundColorAsync(backgroundColor).catch((error: unknown) => {
      logger.warn('A rendszer háttérszíne nem állítható be', { error });
    });
  }, [backgroundColor]);

  return (
    <ThemeContext value={theme}>
      {/* Sötét témán világos, világos témán sötét állapotsor-ikonok */}
      <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
      {children}
    </ThemeContext>
  );
}
```

> **React 19 újdonság:** a Context közvetlenül providerként használható (`<ThemeContext value={...}>`), a régi `<ThemeContext.Provider>` már nem kell.

---

### `src/shared/theme/index.ts`

**Cél:** a téma nyilvános felülete. Ami nincs itt felsorolva (pl. a `palette.ts`), az a téma belügye.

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
  type ThemeMode,
} from './theme';
export { ThemeProvider } from './ThemeProvider';
export { useThemeStore } from './themeStore';
export type { TypographyVariant } from './tokens';
export { useTheme, useThemedStyles } from './useTheme';
```

---

### `src/test-utils/renderWithTheme.tsx`

**Cél:** a tesztekben a komponenseket ugyanazokba a providerekbe csomagolja, mint az appban.

```tsx
import { render, type RenderOptions } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ThemeProvider } from '@/shared/theme';

/** Tesztben nincs valódi kijelző, ezért megadjuk a „képernyő” méretét és a széleket. */
const TEST_SAFE_AREA = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function TestProviders({ children }: { children: ReactNode }) {
  return (
    <SafeAreaProvider initialMetrics={TEST_SAFE_AREA}>
      <ThemeProvider>{children}</ThemeProvider>
    </SafeAreaProvider>
  );
}

/**
 * Ugyanaz, mint az RNTL `render`, csak a komponenst a providerekbe csomagolja.
 * Minden teszt, ami `useTheme()`-ot használó komponenst renderel, ezt hívja.
 */
export function renderWithTheme(ui: ReactElement, options?: Omit<RenderOptions, 'wrapper'>) {
  return render(ui, { wrapper: TestProviders, ...options });
}
```

---

### `src/shared/theme/ThemeProvider.test.tsx`

```tsx
import { act, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { renderWithTheme } from '@/test-utils/renderWithTheme';

import { DEFAULT_ACCENT, DEFAULT_THEME_MODE } from './theme';
import { useThemeStore } from './themeStore';
import { useTheme } from './useTheme';

/** Kiírja az aktuális téma sémáját és akcentusát, hogy a teszt ellenőrizhesse. */
function ThemeProbe() {
  const theme = useTheme();
  return <Text>{`${theme.scheme}:${theme.accent}`}</Text>;
}

describe('ThemeProvider', () => {
  beforeEach(() => {
    useThemeStore.setState({ mode: DEFAULT_THEME_MODE, accent: DEFAULT_ACCENT });
  });

  it('a választott témát és akcentust adja tovább', async () => {
    useThemeStore.setState({ mode: 'dark', accent: 'teal' });

    await renderWithTheme(<ThemeProbe />);

    expect(screen.getByText('dark:teal')).toBeTruthy();
  });

  it('váltáskor azonnal frissül', async () => {
    useThemeStore.setState({ mode: 'light' });
    await renderWithTheme(<ThemeProbe />);
    expect(screen.getByText('light:violet')).toBeTruthy();

    await act(() => {
      useThemeStore.getState().setMode('dark');
      useThemeStore.getState().setAccent('amber');
    });

    expect(screen.getByText('dark:amber')).toBeTruthy();
  });

  it('Provider nélkül érthető hibát dob', async () => {
    // A React a hibát a konzolra is kiírja – ezt a teszt idejére elnémítjuk
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});

    await expect(render(<ThemeProbe />)).rejects.toThrow(/ThemeProvider/);

    spy.mockRestore();
  });
});
```

> Az `act(...)` jelzi a Reactnak, hogy a benne lévő kód állapotot módosít. Így a teszt megvárja az újrarenderelést, mielőtt ellenőriz.

---

### `package.json` módosítás

**Cél:** a Jest a Reanimated saját feloldóját (resolver) használja. Csak a `"resolver"` sort add hozzá a meglévő `"jest"` részhez:

```json
{
  "jest": {
    "preset": "jest-expo",
    "resolver": "react-native-reanimated/jest/resolver",
    "moduleNameMapper": {
      "^@/(.*)$": "<rootDir>/src/$1"
    }
  }
}
```

A `"zustand"` sort a `dependencies`-be az `npx expo install` már beírta (2. lépés).

---

### `src/shared/ui/AppText.tsx`

**Cél:** egységes szöveg. A címsor-változatokat (`display`, `title`, `heading`) a képernyőolvasó címsorként jelzi, így a vak felhasználók címsorról címsorra ugorhatnak.

```tsx
import { Text, type TextProps, type TextStyle } from 'react-native';

import { type ColorTokens, type TypographyVariant, useTheme } from '@/shared/theme';

/** Csak azok a színek, amelyek szövegszínként értelmesek. */
export type TextColor = keyof Pick<
  ColorTokens,
  | 'text'
  | 'textSecondary'
  | 'textMuted'
  | 'accent'
  | 'onAccent'
  | 'onAccentSoft'
  | 'danger'
  | 'success'
  | 'warning'
>;

export type AppTextProps = TextProps & {
  /** Betűstílus (méret, vastagság, sormagasság) */
  variant?: TypographyVariant;
  /** Szemantikus szövegszín */
  color?: TextColor;
  align?: TextStyle['textAlign'];
};

const HEADING_VARIANTS: readonly TypographyVariant[] = ['display', 'title', 'heading'];

/**
 * Az app egyetlen szövegkomponense. A React Native `Text` helyett ezt használd:
 * így minden szöveg a téma betűit és színeit kapja.
 */
export function AppText({ variant = 'body', color = 'text', align, style, ...rest }: AppTextProps) {
  const theme = useTheme();

  return (
    <Text
      // A címsorokat a képernyőolvasó (TalkBack/VoiceOver) címsorként jelzi
      accessibilityRole={HEADING_VARIANTS.includes(variant) ? 'header' : undefined}
      maxFontSizeMultiplier={theme.maxFontSizeMultiplier}
      {...rest}
      style={[theme.typography[variant], { color: theme.colors[color], textAlign: align }, style]}
    />
  );
}
```

---

### `src/shared/ui/Screen.tsx`

**Cél:** a képernyők közös kerete. A `SafeAreaView` gondoskodik róla, hogy a tartalom ne csússzon a notch vagy a navigációs sáv alá. (Az Expo SDK 58-ban az Android app a teljes képernyőt használja, széltől szélig.)

```tsx
import type { ReactNode } from 'react';
import { ScrollView, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { type Edge, SafeAreaView } from 'react-native-safe-area-context';

import { type Theme, useThemedStyles } from '@/shared/theme';

export type ScreenProps = {
  children: ReactNode;
  /** Görgethető legyen-e a tartalom (hosszú képernyőknél) */
  scroll?: boolean;
  /** Legyen-e belső margó (padding) */
  padded?: boolean;
  /** Mely széleken hagyjon helyet a notch, az állapotsor és a navigációs sáv miatt */
  edges?: readonly Edge[];
  /** A tartalom stílusa */
  style?: StyleProp<ViewStyle>;
};

/**
 * Minden képernyő alapja: téma szerinti háttér + biztonságos terület (notch, állapotsor).
 */
export function Screen({
  children,
  scroll = false,
  padded = true,
  edges = ['top', 'bottom', 'left', 'right'],
  style,
}: ScreenProps) {
  const styles = useThemedStyles(createStyles);
  const contentStyle = [styles.content, padded && styles.padded, style];

  return (
    <SafeAreaView style={styles.root} edges={edges}>
      {scroll ? (
        <ScrollView contentContainerStyle={contentStyle} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.fill, contentStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    fill: {
      flex: 1,
    },
    content: {
      gap: theme.spacing.lg,
    },
    padded: {
      padding: theme.spacing.lg,
    },
  });
```

---

### `src/shared/ui/Button.tsx`

**Cél:** a gomb. Kívül egy `Pressable` (érintés és akadálymentesség), belül egy `Animated.View` (a látvány és az animáció).

```tsx
import {
  ActivityIndicator,
  Pressable,
  type PressableProps,
  type StyleProp,
  StyleSheet,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { type Theme, useTheme, useThemedStyles } from '@/shared/theme';

import { AppText } from './AppText';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'md' | 'lg';

export type ButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  /** A gomb felirata */
  title: string;
  /** primary = fő művelet, secondary = másodlagos, ghost = szerény, danger = veszélyes */
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Töltés közben pörgő jelzőt mutat, és nem nyomható */
  loading?: boolean;
  /** Kitölti a rendelkezésre álló szélességet */
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
};

/**
 * Gomb finom „lenyomás” animációval: megnyomáskor kicsit összemegy és elhalványul.
 * Ha a telefonon be van kapcsolva a „Mozgás csökkentése”, a Reanimated magától
 * animáció nélkül vált (ReduceMotion.System az alapértelmezés).
 */
export function Button({
  title,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  fullWidth = false,
  onPressIn,
  onPressOut,
  style,
  ...rest
}: ButtonProps) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const isDisabled = Boolean(disabled) || loading;
  const { background, foreground } = getVariantColors(theme, variant);

  // 0 = elengedve, 1 = lenyomva. React Compiler mellett .get()/.set() kell a .value helyett.
  const pressed = useSharedValue(0);
  const pressScale = theme.motion.pressScale;
  const animatedStyle = useAnimatedStyle(() => ({
    opacity: 1 - pressed.get() * 0.15,
    transform: [{ scale: 1 - pressed.get() * (1 - pressScale) }],
  }));

  const animateTo = (value: number) =>
    pressed.set(withTiming(value, { duration: theme.motion.duration.fast }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPressIn={(event) => {
        animateTo(1);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        animateTo(0);
        onPressOut?.(event);
      }}
      style={[fullWidth ? styles.fullWidth : styles.hug, isDisabled && styles.disabled, style]}
      {...rest}
    >
      <Animated.View
        style={[
          styles.base,
          size === 'lg' ? styles.large : styles.medium,
          { backgroundColor: background },
          animatedStyle,
        ]}
      >
        {loading ? (
          <ActivityIndicator color={foreground} />
        ) : (
          <AppText
            variant={size === 'lg' ? 'bodyStrong' : 'label'}
            style={[styles.label, { color: foreground }]}
            numberOfLines={1}
          >
            {title}
          </AppText>
        )}
      </Animated.View>
    </Pressable>
  );
}

function getVariantColors(theme: Theme, variant: ButtonVariant) {
  const { colors } = theme;
  switch (variant) {
    case 'primary':
      return { background: colors.accent, foreground: colors.onAccent };
    case 'secondary':
      return { background: colors.accentSoft, foreground: colors.onAccentSoft };
    case 'ghost':
      return { background: 'transparent', foreground: colors.accent };
    case 'danger':
      return { background: colors.danger, foreground: colors.onDanger };
  }
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    hug: {
      alignSelf: 'flex-start',
    },
    fullWidth: {
      alignSelf: 'stretch',
    },
    base: {
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius.full,
    },
    medium: {
      minHeight: theme.minTouchSize,
      paddingHorizontal: theme.spacing.xl,
    },
    large: {
      minHeight: theme.minTouchSize + theme.spacing.sm,
      paddingHorizontal: theme.spacing.xxl,
    },
    label: {
      fontWeight: '600',
    },
    disabled: {
      opacity: 0.5,
    },
  });
```

> **Hogyan működik az animáció?** A `pressed` shared value 0 és 1 között mozog. A `withTiming` 120 ms alatt animálja. A `useAnimatedStyle` ebből számolja a méretet (1 → 0.97) és az átlátszóságot (1 → 0.85). Mindez a UI szálon fut, ezért nem akad.

---

### `src/shared/ui/Card.tsx`

**Cél:** kiemelt felület. Az árnyék a React Native `boxShadow` stílusával készül (CSS-szel azonos formátum, Androidon és iOS-en is működik).

```tsx
import { StyleSheet, View, type ViewProps } from 'react-native';

import { type Theme, useThemedStyles } from '@/shared/theme';

export type CardProps = ViewProps & {
  /** Legyen-e belső margó (alapból igen) */
  padded?: boolean;
};

/** Kiemelt, enyhén árnyékolt felület összetartozó tartalomnak. */
export function Card({ padded = true, style, ...rest }: CardProps) {
  const styles = useThemedStyles(createStyles);
  return <View style={[styles.card, padded && styles.padded, style]} {...rest} />;
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    card: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radius.lg,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.border,
      boxShadow: theme.elevation.sm,
      gap: theme.spacing.sm,
    },
    padded: {
      padding: theme.spacing.lg,
    },
  });
```

---

### `src/shared/ui/TextField.tsx`

**Cél:** beviteli mező. A fókuszkeret színe az `interpolateColor` segítségével folyamatosan megy át a nyugalmi színből az akcentus színbe.

```tsx
import type { Ref } from 'react';
import {
  type StyleProp,
  StyleSheet,
  TextInput,
  type TextInputInstance,
  type TextInputProps,
  View,
  type ViewStyle,
} from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { type Theme, useTheme, useThemedStyles } from '@/shared/theme';

import { AppText } from './AppText';

export type TextFieldProps = Omit<TextInputProps, 'style'> & {
  /** A mező fölötti címke (a képernyőolvasó is ezt olvassa fel) */
  label: string;
  /** Hibaüzenet – ha meg van adva, a keret piros lesz */
  error?: string;
  /** Segítő szöveg a mező alatt (ha nincs hiba) */
  helperText?: string;
  /** React 19-ben a `ref` sima prop – így a szülő fókuszálhatja a mezőt */
  ref?: Ref<TextInputInstance>;
  containerStyle?: StyleProp<ViewStyle>;
};

/**
 * Beviteli mező címkével, hibaüzenettel és animált fókuszkerettel.
 */
export function TextField({
  label,
  error,
  helperText,
  ref,
  containerStyle,
  onFocus,
  onBlur,
  ...rest
}: TextFieldProps) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const { colors } = theme;

  const restColor = error ? colors.danger : colors.borderStrong;
  const focusColor = error ? colors.danger : colors.accent;

  // 0 = nincs fókuszban, 1 = fókuszban; a keret színe a kettő között animálódik
  const focus = useSharedValue(0);
  const borderStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(focus.get(), [0, 1], [restColor, focusColor]),
  }));

  const animateTo = (value: number) =>
    focus.set(withTiming(value, { duration: theme.motion.duration.normal }));

  const message = error ?? helperText;

  return (
    <View style={[styles.container, containerStyle]}>
      <AppText variant="label" color="textSecondary">
        {label}
      </AppText>
      <Animated.View style={[styles.field, borderStyle]}>
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={message}
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.accent}
          cursorColor={colors.accent}
          keyboardAppearance={theme.scheme}
          maxFontSizeMultiplier={theme.maxFontSizeMultiplier}
          onFocus={(event) => {
            animateTo(1);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            animateTo(0);
            onBlur?.(event);
          }}
          style={styles.input}
          {...rest}
        />
      </Animated.View>
      {message ? (
        <AppText
          variant="caption"
          color={error ? 'danger' : 'textSecondary'}
          // A hibaüzenetet a képernyőolvasó azonnal felolvassa
          accessibilityRole={error ? 'alert' : undefined}
          accessibilityLiveRegion={error ? 'polite' : 'none'}
        >
          {message}
        </AppText>
      ) : null}
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      gap: theme.spacing.xs,
    },
    field: {
      minHeight: theme.minTouchSize,
      justifyContent: 'center',
      borderWidth: 1.5,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.surface,
      paddingHorizontal: theme.spacing.md,
    },
    input: {
      ...theme.typography.body,
      color: theme.colors.text,
      paddingVertical: theme.spacing.sm,
    },
  });
```

---

### `src/shared/ui/avatarUtils.ts`

**Cél:** tiszta függvények a monogramhoz és a színhez. Azért külön fájlban, mert így React nélkül, gyorsan tesztelhetők.

```ts
/**
 * Monogram egy névből: két szónál az első és az utolsó szó kezdőbetűje,
 * egy szónál csak az első betű. Üres névnél kérdőjel.
 *
 * @example getInitials('Csendes Bagoly') // 'CB'
 * @example getInitials('őszi szél') // 'ŐS'
 */
export function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = firstCharacter(words[0]);
  const last = words.length > 1 ? firstCharacter(words[words.length - 1]) : '';
  const initials = (first + last).toUpperCase();
  return initials || '?';
}

/** Az első „látható” karakter. Az Array.from miatt az emoji sem esik szét két fél karakterre. */
function firstCharacter(word: string | undefined): string {
  return word ? (Array.from(word)[0] ?? '') : '';
}

/**
 * Ugyanarra a névre mindig ugyanazt a színindexet adja (0 … count-1).
 * A kis- és nagybetű nem számít, mert a felhasználónevek is kisbetű-függetlenül egyediek.
 */
export function pickAvatarColorIndex(seed: string, count: number): number {
  if (count <= 0) {
    return 0;
  }
  let hash = 0;
  for (const character of seed.trim().toLowerCase()) {
    // Egyszerű, gyors szöveg-hash (a `| 0` 32 bites egész számon tartja)
    hash = (hash * 31 + (character.codePointAt(0) ?? 0)) | 0;
  }
  return Math.abs(hash) % count;
}
```

---

### `src/shared/ui/Avatar.tsx`

**Cél:** kör alakú monogram. Az Aura anonim app, ezért nincs profilkép: a monogram és az állandó szín teszi felismerhetővé a beszélgetőtársat.

```tsx
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/shared/theme';

import { AppText } from './AppText';
import { getInitials, pickAvatarColorIndex } from './avatarUtils';

export type AvatarSize = 'sm' | 'md' | 'lg';

const SIZES: Record<AvatarSize, number> = { sm: 32, md: 44, lg: 64 };

export type AvatarProps = {
  /** A felhasználó (megjelenített) neve – ebből lesz a monogram és a szín */
  name: string;
  size?: AvatarSize;
};

/** Kör alakú monogram. A színe a névből adódik, így mindenkinek állandó „saját” színe van. */
export function Avatar({ name, size = 'md' }: AvatarProps) {
  const theme = useTheme();
  const dimension = SIZES[size];
  const index = pickAvatarColorIndex(name, theme.avatarColors.length);
  const color = theme.avatarColors[index] ?? {
    background: theme.colors.accentSoft,
    foreground: theme.colors.onAccentSoft,
  };

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={name}
      style={[
        styles.circle,
        {
          width: dimension,
          height: dimension,
          borderRadius: dimension / 2,
          backgroundColor: color.background,
        },
      ]}
    >
      <AppText
        // A monogram ne nőjön ki a körből nagy betűméret-beállításnál sem
        maxFontSizeMultiplier={1}
        style={{
          color: color.foreground,
          fontSize: dimension * 0.4,
          lineHeight: dimension * 0.5,
          fontWeight: '600',
        }}
      >
        {getInitials(name)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
```

---

### `src/shared/ui/SegmentedControl.tsx`

**Cél:** választó néhány lehetőség közül. **Generikus komponens:** a `<T extends string>` miatt a TypeScript tudja, hogy pl. csak `'system' | 'light' | 'dark'` érték adható át.

```tsx
import { Pressable, StyleSheet, View } from 'react-native';

import { type Theme, useThemedStyles } from '@/shared/theme';

import { AppText } from './AppText';

export type SegmentedOption<T extends string> = {
  value: T;
  label: string;
};

export type SegmentedControlProps<T extends string> = {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** A csoport neve a képernyőolvasónak (pl. „Téma”) */
  accessibilityLabel: string;
};

/**
 * Néhány, egymást kizáró lehetőség közötti választó (pl. Rendszer / Világos / Sötét).
 * Generikus: a `T` a választható értékek típusa, így a TypeScript ellenőrzi őket.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: SegmentedControlProps<T>) {
  const styles = useThemedStyles(createStyles);

  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} style={styles.row}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(option.value)}
            style={[styles.segment, selected && styles.selected]}
          >
            <AppText variant="label" color={selected ? 'onAccent' : 'text'} numberOfLines={1}>
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      padding: theme.spacing.xs,
      gap: theme.spacing.xs,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.border,
    },
    segment: {
      flex: 1,
      minHeight: theme.minTouchSize - theme.spacing.sm,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius.full,
      paddingHorizontal: theme.spacing.md,
    },
    selected: {
      backgroundColor: theme.colors.accent,
    },
  });
```

---

### `src/shared/ui/AccentPicker.tsx`

**Cél:** az akcentus kiválasztása. Nem a store-ból olvas, hanem `value` és `onChange` propot kap. Így a 4. feladat Beállítások képernyője ugyanígy újra tudja használni.

```tsx
import { Pressable, StyleSheet, View } from 'react-native';

import {
  ACCENTS,
  type AccentName,
  getTheme,
  type Theme,
  useTheme,
  useThemedStyles,
} from '@/shared/theme';

/** TODO(3. feladat): a neveket fordítási kulcsokra cseréljük. */
const ACCENT_LABELS: Record<AccentName, string> = {
  violet: 'Ibolya',
  blue: 'Kék',
  teal: 'Türkiz',
  rose: 'Rózsa',
  amber: 'Borostyán',
};

export type AccentPickerProps = {
  value: AccentName;
  onChange: (accent: AccentName) => void;
};

/** Színminták az akcentus szín kiválasztásához. A kiválasztottat gyűrű jelzi. */
export function AccentPicker({ value, onChange }: AccentPickerProps) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Akcentus szín" style={styles.row}>
      {ACCENTS.map((accent) => {
        const selected = accent === value;
        // A minta az aktuális (világos/sötét) témában mutatja az adott akcentust
        const swatchColor = getTheme(theme.scheme, accent).colors.accent;
        return (
          <Pressable
            key={accent}
            accessibilityRole="radio"
            accessibilityLabel={ACCENT_LABELS[accent]}
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(accent)}
            style={[styles.ring, selected && styles.ringSelected]}
          >
            <View style={[styles.swatch, { backgroundColor: swatchColor }]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const SWATCH_SIZE = 32;

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
    },
    ring: {
      width: theme.minTouchSize,
      height: theme.minTouchSize,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius.full,
      borderWidth: 2,
      borderColor: 'transparent',
    },
    ringSelected: {
      borderColor: theme.colors.text,
    },
    swatch: {
      width: SWATCH_SIZE,
      height: SWATCH_SIZE,
      borderRadius: SWATCH_SIZE / 2,
    },
  });
```

---

### `src/shared/ui/index.ts`

```ts
// Az alap UI komponensek – kívülről mindig innen importálj: import { Button } from '@/shared/ui';
export { AccentPicker, type AccentPickerProps } from './AccentPicker';
export { AppText, type AppTextProps, type TextColor } from './AppText';
export { Avatar, type AvatarProps, type AvatarSize } from './Avatar';
export { Button, type ButtonProps, type ButtonSize, type ButtonVariant } from './Button';
export { Card, type CardProps } from './Card';
export { Screen, type ScreenProps } from './Screen';
export {
  SegmentedControl,
  type SegmentedControlProps,
  type SegmentedOption,
} from './SegmentedControl';
export { TextField, type TextFieldProps } from './TextField';
```

---

### Komponenstesztek

**`src/shared/ui/avatarUtils.test.ts`**

```ts
import { getInitials, pickAvatarColorIndex } from './avatarUtils';

describe('getInitials', () => {
  it('két vagy több szónál az első és az utolsó szó kezdőbetűje', () => {
    expect(getInitials('Csendes Bagoly')).toBe('CB');
    expect(getInitials('csendes kis bagoly')).toBe('CB');
  });

  it('egy szónál egy betű, ékezettel együtt nagybetűsítve', () => {
    expect(getInitials('őszike')).toBe('Ő');
  });

  it('üres névnél kérdőjel, emojinál nem vágja ketté a karaktert', () => {
    expect(getInitials('   ')).toBe('?');
    expect(getInitials('🦉 Bagoly')).toBe('🦉B');
  });
});

describe('pickAvatarColorIndex', () => {
  it('ugyanarra a névre mindig ugyanazt adja, kis- és nagybetűtől függetlenül', () => {
    expect(pickAvatarColorIndex('Csendes Bagoly', 6)).toBe(
      pickAvatarColorIndex('csendes bagoly', 6),
    );
  });

  it('mindig a megengedett tartományban marad', () => {
    for (const name of ['a', 'Aura', 'Mosolygó Napraforgó', '🦉', 'x'.repeat(200)]) {
      const index = pickAvatarColorIndex(name, 6);
      expect(index).toBeGreaterThanOrEqual(0);
      expect(index).toBeLessThan(6);
    }
    expect(pickAvatarColorIndex('Aura', 0)).toBe(0);
  });
});
```

**`src/shared/ui/Button.test.tsx`**: a gombot a **szerepe és a neve** alapján keressük (`getByRole('button', { name: 'Küldés' })`), ahogy egy képernyőolvasó is „látja”. Ha ez a teszt átmegy, a gomb akadálymentes is.

```tsx
import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithTheme } from '@/test-utils/renderWithTheme';

import { Button } from './Button';

describe('Button', () => {
  it('megnyomásra meghívja az onPress-t', async () => {
    const onPress = jest.fn();
    await renderWithTheme(<Button title="Küldés" onPress={onPress} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Küldés' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('letiltva nem nyomható, és a képernyőolvasó is letiltottnak jelzi', async () => {
    const onPress = jest.fn();
    await renderWithTheme(<Button title="Küldés" onPress={onPress} disabled />);

    const button = screen.getByRole('button', { name: 'Küldés' });
    await fireEvent.press(button);

    expect(onPress).not.toHaveBeenCalled();
    expect(button).toBeDisabled();
  });

  it('töltés közben nem nyomható, és „foglalt” állapotú', async () => {
    const onPress = jest.fn();
    await renderWithTheme(<Button title="Küldés" onPress={onPress} loading />);

    const button = screen.getByRole('button');
    await fireEvent.press(button);

    expect(onPress).not.toHaveBeenCalled();
    expect(button).toBeBusy();
    expect(screen.queryByText('Küldés')).toBeNull();
  });
});
```

**`src/shared/ui/TextField.test.tsx`**

```tsx
import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithTheme } from '@/test-utils/renderWithTheme';

import { TextField } from './TextField';

describe('TextField', () => {
  it('a címke alapján megtalálható, és továbbítja a beírt szöveget', async () => {
    const onChangeText = jest.fn();
    await renderWithTheme(<TextField label="Felhasználónév" onChangeText={onChangeText} />);

    await fireEvent.changeText(screen.getByLabelText('Felhasználónév'), 'Bagoly');

    expect(onChangeText).toHaveBeenCalledWith('Bagoly');
  });

  it('hibánál a hibaüzenetet mutatja a segítő szöveg helyett', async () => {
    await renderWithTheme(
      <TextField label="Felhasználónév" helperText="3–24 karakter" error="Túl rövid" />,
    );

    expect(screen.getByText('Túl rövid')).toBeTruthy();
    expect(screen.queryByText('3–24 karakter')).toBeNull();
  });
});
```

> Az RNTL 14-es verziójában a `render` és a `fireEvent` is aszinkron, ezért kell eléjük az `await`.

---

### `src/features/design-showcase/ui/DesignShowcaseScreen.tsx`

**Cél:** fejlesztői kirakat: minden komponens és szín egy helyen. Itt látszik először a **store bekötése**: a választók a Zustand store-ból olvasnak és oda írnak.

```tsx
import { type ReactNode, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import {
  type ColorTokens,
  type Theme,
  type ThemeMode,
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
  Screen,
  SegmentedControl,
  type SegmentedOption,
  TextField,
} from '@/shared/ui';

// TODO(3. feladat): a feliratokat fordítási kulcsokra cseréljük.
const MODE_OPTIONS: readonly SegmentedOption<ThemeMode>[] = [
  { value: 'system', label: 'Rendszer' },
  { value: 'light', label: 'Világos' },
  { value: 'dark', label: 'Sötét' },
];

const TYPOGRAPHY_VARIANTS: readonly TypographyVariant[] = [
  'display',
  'title',
  'heading',
  'body',
  'bodyStrong',
  'label',
  'caption',
];

const SAMPLE_NAMES = [
  'Csendes Bagoly',
  'Mosolygó Napraforgó',
  'Őszi Szél',
  'Aura',
  'Kíváncsi Róka',
];

/**
 * Fejlesztői „kirakat”: minden alap komponens és szín egy helyen,
 * hogy téma- és akcentusváltáskor egyszerre lásd az összeset.
 */
export function DesignShowcaseScreen() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const mode = useThemeStore((state) => state.mode);
  const setMode = useThemeStore((state) => state.setMode);
  const accent = useThemeStore((state) => state.accent);
  const setAccent = useThemeStore((state) => state.setAccent);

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

  const nameError =
    name.length > 0 && name.trim().length < 3 ? 'Legalább 3 karakter legyen.' : undefined;

  return (
    <Screen scroll>
      <AppText variant="display">Design system</AppText>
      <AppText color="textSecondary">
        Fejlesztői nézet: az alap komponensek az aktuális témában.
      </AppText>

      <Section title="Téma" index={0}>
        <SegmentedControl
          accessibilityLabel="Téma"
          options={MODE_OPTIONS}
          value={mode}
          onChange={setMode}
        />
        <AccentPicker value={accent} onChange={setAccent} />
        <AppText variant="caption" color="textSecondary">
          Aktív: {theme.scheme} / {theme.accent}
        </AppText>
      </Section>

      <Section title="Tipográfia" index={1}>
        {TYPOGRAPHY_VARIANTS.map((variant) => (
          <AppText key={variant} variant={variant}>
            {variant} – Árvíztűrő tükörfúrógép
          </AppText>
        ))}
      </Section>

      <Section title="Gombok" index={2}>
        <Button title="Mentés" loading={loading} onPress={() => setLoading(true)} />
        <Button title="Másodlagos" variant="secondary" />
        <Button title="Szerény (ghost)" variant="ghost" />
        <Button title="Törlés" variant="danger" />
        <Button title="Letiltva" disabled />
        <Button title="Teljes szélesség, nagy" size="lg" fullWidth />
      </Section>

      <Section title="Beviteli mező" index={3}>
        <TextField
          label="Felhasználónév"
          placeholder="pl. Csendes Bagoly"
          value={name}
          onChangeText={setName}
          error={nameError}
          helperText="3–24 karakter"
          autoCapitalize="none"
          autoCorrect={false}
        />
      </Section>

      <Section title="Avatarok" index={4}>
        <View style={styles.row}>
          {SAMPLE_NAMES.map((sample, i) => (
            <Avatar key={sample} name={sample} size={i === 0 ? 'lg' : i % 2 ? 'md' : 'sm'} />
          ))}
        </View>
      </Section>

      <Section title="Színek" index={5}>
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

> A `FadeInDown` a Reanimated kész belépő animációja. A `.delay(index * 60)` miatt a kártyák egymás után, lépcsőzetesen úsznak be.

---

### `src/app/design-system.tsx`

**Cél:** vékony útvonal a kirakathoz. A `__DEV__` fejlesztés közben `true`, éles buildben `false`.

```tsx
import { Redirect } from 'expo-router';

import { DesignShowcaseScreen } from '@/features/design-showcase/ui/DesignShowcaseScreen';

/**
 * Fejlesztői útvonal: aura://design-system
 * Éles buildben a kezdőképernyőre irányít, így a felhasználók nem látják.
 */
export default function DesignSystemRoute() {
  if (!__DEV__) {
    return <Redirect href="/" />;
  }
  return <DesignShowcaseScreen />;
}
```

---

### `src/app/_layout.tsx`

**Cél:** a `ThemeProvider` az egész app köré kerül. A `ThemedStack` azért külön komponens, mert a `useTheme()`-ot csak a Provider _alatt_ lehet hívni.

```tsx
import { Stack } from 'expo-router';

import { env } from '@/core/config/env';
import { createLogger } from '@/core/logger/logger';
import { ThemeProvider, useTheme } from '@/shared/theme';

const logger = createLogger('RootLayout');

logger.info('Az alkalmazás elindult', { appEnv: env.EXPO_PUBLIC_APP_ENV });

/**
 * Gyökér elrendezés – minden képernyő ebbe ágyazódik.
 * Itt vannak a globális providerek (most: téma; később: nyelv, adatlekérés, DI).
 */
export default function RootLayout() {
  return (
    <ThemeProvider>
      <ThemedStack />
    </ThemeProvider>
  );
}

/** A navigációs „verem” a téma hátterével (különben képernyőváltáskor fehér villanás látszana). */
function ThemedStack() {
  const theme = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.colors.background },
      }}
    />
  );
}
```

---

### `src/app/index.tsx`

**Cél:** a kezdőképernyő, már beégetett színek nélkül.

```tsx
import { router } from 'expo-router';
import { StyleSheet } from 'react-native';

import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Button, Screen } from '@/shared/ui';

/**
 * Ideiglenes kezdőképernyő.
 * TODO(3. feladat): a szövegeket fordítási kulcsokra cseréljük.
 */
export default function HomeScreen() {
  const styles = useThemedStyles(createStyles);

  return (
    <Screen style={styles.container}>
      <AppText variant="display" color="accent">
        Aura
      </AppText>
      <AppText color="textSecondary">Itt mindig meghallgatnak.</AppText>

      {/* Csak fejlesztés közben látszik */}
      {__DEV__ ? (
        <Button
          title="Design system"
          variant="secondary"
          onPress={() => router.push('/design-system')}
          style={styles.devButton}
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
    devButton: {
      alignSelf: 'center',
      marginTop: theme.spacing.xl,
    },
  });
```

---

### `src/__tests__/HomeScreen.test.tsx`

```tsx
import { screen } from '@testing-library/react-native';

import HomeScreen from '@/app/index';
import { renderWithTheme } from '@/test-utils/renderWithTheme';

describe('HomeScreen', () => {
  it('megjeleníti az alkalmazás nevét és szlogenjét', async () => {
    await renderWithTheme(<HomeScreen />);

    expect(screen.getByText('Aura')).toBeTruthy();
    expect(screen.getByText('Itt mindig meghallgatnak.')).toBeTruthy();
  });
});
```

---

### `eslint.config.js`

**Cél:** az új szabály (`no-restricted-syntax`) a forráskódban minden színkódot hibának jelez, kivéve a palettát és a teszteket. Így a „minden szín a témából jön” szabályt a gép tartatja be, nem az emlékezeted.

```js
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
```

---

### `src/shared/README.md`

```markdown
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
```

---

## 6. Ellenőrzés / Definition of Done

Akkor vagy kész, ha **minden** pont teljesül:

- [ ] `npx expo start -c` → a kezdőképernyőn az **„Aura”** az akcentus színben látszik, és van **„Design system”** gomb.
- [ ] A kirakatban a _Világos_ / _Sötét_ / _Rendszer_ váltás azonnal átszínez mindent, az állapotsort is.
- [ ] _Rendszer_ módban az app követi a telefon sötét mód beállítását.
- [ ] Mind az 5 akcentus kiválasztható, és a gombok, a kijelölés és a fókuszkeret színe követi.
- [ ] A gombok megnyomáskor „besüppednek”, a _Mentés_ töltés jelzőt mutat, a _Letiltva_ nem reagál.
- [ ] A beviteli mező fókuszkerete animál, rövid névnél piros hibaüzenet jelenik meg.
- [ ] Legnagyobb rendszer-betűméretnél sem esik szét a kirakat.
- [ ] A kontrasztteszt elbukik, ha rontasz egy színen (kipróbáltad, majd visszaállítottad).
- [ ] Egy ideiglenes `'#FF0000'` színkódra az `npm run lint` hibát jelez (kipróbáltad, majd törölted a fájlt).
- [ ] A `src/` alatt a `palette.ts`-en és a teszteken kívül **nincs** színkód.
- [ ] `npm run validate`: végig zöld, `Tests: 48 passed, 48 total` (9 tesztfájl).
- [ ] A CI zöld a Pull Requesten.
- [ ] Az ág be van olvasztva a `main`-be, és helyben törölve van.

---

## 7. Commit üzenetek összefoglalója

```text
docs: add task 02 design system and record styling decisions
chore: add zustand for local ui state
feat: add design tokens and color themes
feat: add theme provider with light, dark and system modes
feat: add base ui components
feat: themed home screen and design system showcase
chore: forbid hardcoded colors outside the palette
docs: describe shared theme and ui folders
Merge pull request #2 from .../feature/design-system     ← a GitHub készíti
```

---

## 8. Gyakori hibák és megoldásuk

| Tünet                                                                           | Ok                                                                     | Megoldás                                                                                                                               |
| ------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Jest: _„Cannot read properties of undefined (reading 'loadUnpackersWithCode')”_ | Hiányzik a Reanimated Jest feloldója                                   | A `package.json` `"jest"` részébe: `"resolver": "react-native-reanimated/jest/resolver"` ([5/a lépés](#5-lépés--alap-ui-komponensek))  |
| `typecheck`: _„Argument of type '"/design-system"' is not assignable …”_        | Az útvonalak típusai még nem frissültek (typed routes)                 | Egyszer futtasd: `npx expo start`, majd újra a `typecheck`-et                                                                          |
| _„useTheme(): hiányzik a ThemeProvider”_                                        | A komponens a `ThemeProvider`-en kívül renderelődik                    | Az appban a `_layout.tsx` csomagolja be. Tesztben `render` helyett `renderWithTheme`                                                   |
| Lint: _„Ne égess be színt! …”_                                                  | Színkód a palettán kívül                                               | Használd a `theme.colors.*`-t. Ha tényleg új szín kell, vedd fel a `palette.ts`-be, és adj neki szemantikus szerepet a `colors.ts`-ben |
| _„Text strings must be rendered within a &lt;Text&gt; component”_               | Szöveg közvetlenül egy `View`-ban                                      | Tedd `<AppText>`-be                                                                                                                    |
| Az app nem követi a telefon sötét módját                                        | A kirakatban _Világos_ vagy _Sötét_ van kiválasztva                    | Válaszd a _Rendszer_ módot. Az `app.config.ts`-ben a `userInterfaceStyle` legyen `'automatic'`                                         |
| Újraindítás után visszaáll a téma                                               | Szándékos: még nincs mentés                                            | A 4. feladat hozza                                                                                                                     |
| Nincsenek animációk                                                             | Be van kapcsolva az _Animációk eltávolítása_ / _Mozgás csökkentése_    | Szándékos (akadálymentesség). Kapcsold ki, ha látni szeretnéd                                                                          |
| Konzol: _„Reading from `value` during component render”_                        | Shared value `.value`-val olvasva                                      | Használd a `.get()` / `.set()` metódust                                                                                                |
| Sötét témában alig látszik a kártyák árnyéka                                    | Szándékos: sötét háttéren az árnyék gyengén látszik                    | A kártyát ott a világosabb felület és a keret emeli ki                                                                                 |
| `npm warn install-scripts ... @parcel/watcher`                                  | Egy fejlesztői segédcsomag opcionális telepítő szkriptje le van tiltva | Nem kell vele foglalkozni, a telepítés sikeres                                                                                         |
| A kirakat gombja nem látszik                                                    | Nem fejlesztői módban fut az app (`__DEV__` hamis)                     | `npx expo start`-tal indítsd (Expo Go-ban mindig fejlesztői mód van)                                                                   |

---

## 9. Mit tanultál?

- Mi a **design token**, és miért választjuk szét a **primitív** és a **szemantikus** színeket.
- Hogyan működik egy **téma rendszer** React Contexttel, és hogyan követi a telefon beállítását.
- Hogyan tárolj helyi állapotot **Zustanddal**, szelektorokkal.
- Hogyan írj **akadálymentes** komponenseket (szerep, címke, állapot, kontraszt, nagy betű, mozgás csökkentése).
- Hogyan készül egy **Reanimated** animáció shared value-val, és miért `.get()` / `.set()` a React Compiler mellett.
- Hogyan **tartatja be a gép** a szabályokat: kontrasztteszt a színekre, ESLint-szabály a beégetett színekre.
- A **tiszta függvény + vékony komponens** mintát (`resolveColorScheme`, `getInitials`): a logika React nélkül tesztelhető.

---

## ➡️ Következő feladat előnézete: 3. `feature/i18n`

Az Aura megtanul **magyarul, angolul és németül**:

- **i18next** + **react-i18next** + **expo-localization**;
- a felület nyelve alapból a **telefon nyelvét** követi;
- **típusbiztos fordítási kulcsok**: elgépelt kulcsnál a TypeScript szól;
- a mostani `TODO(3. feladat)` szövegek (kezdőképernyő, kirakat, akcentusnevek) fordítási kulcsokra cserélődnek.

> Szólj, ha végeztél (vagy elakadtál), és jöhet a 3. feladat!
