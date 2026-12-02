# 1. feladat – Projekt alapok (`chore/project-setup`)

|                       |                            |
| --------------------- | -------------------------- |
| **Git ág**            | `chore/project-setup`      |
| **Előző feladat**     | – (ez az első)             |
| **Következő feladat** | 2. `feature/design-system` |
| **Becsült idő**       | 3–5 óra (első alkalommal)  |
| **Nehézség**          | ⭐☆☆☆☆                     |

---

## 1. Cél és miért

Létrehozunk egy **működő, tiszta és szigorúan ellenőrzött Expo projektet**, amire a következő 30 feladat épül.

A feladat végére:

- ✅ fut az app Android emulátoron vagy telefonon (Expo Go), és az „Aura” kezdőképernyőt mutatja;
- ✅ a TypeScript **szigorú módban** fut (sok hibát már gépelés közben elkap);
- ✅ az **ESLint** a kódhibákat, a **Prettier** a formázást kezeli automatikusan;
- ✅ a környezeti beállításokat (`.env`) induláskor **ellenőrizzük**: hibás érték esetén az app azonnal, érthető üzenettel leáll;
- ✅ van egységes **hibatípus** (`AppError`) és **naplózó** (`logger`);
- ✅ működnek az **automatikus tesztek** (Jest);
- ✅ a **git hookok** commit előtt formáznak és ellenőriznek, és csak szabályos commit üzenetet engednek át;
- ✅ (opcionális) a GitHub minden push után lefuttatja az ellenőrzéseket (CI).

**Miért ilyen sok beállítás a legelején?** Mert most a legolcsóbb. Ha a minőségi „biztonsági háló” az első naptól megvan, a későbbi 30 feladatban a gép kapja el a hibák nagy részét, nem a felhasználó.

---

## 2. Előfeltételek

Telepítsd és állítsd be az alábbiakat (egyszer kell):

| Eszköz                  | Mire kell?                           | Hogyan?                                                                                                                                             |
| ----------------------- | ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Node.js 24 LTS**      | A JavaScript futtatókörnyezet        | [nodejs.org](https://nodejs.org) → LTS. Ellenőrzés: `node -v` → `v24.x` (a 22-es LTS is megfelel)                                                   |
| **Git for Windows**     | Verziókezelés                        | [git-scm.com](https://git-scm.com). Ellenőrzés: `git --version`                                                                                     |
| **VS Code**             | Kódszerkesztő                        | [code.visualstudio.com](https://code.visualstudio.com)                                                                                              |
| VS Code bővítmények     | Hibajelzés, formázás, Expo támogatás | **ESLint** (Microsoft), **Prettier – Code formatter**, **Expo Tools**                                                                               |
| **Android Studio**      | Android emulátor                     | [developer.android.com/studio](https://developer.android.com/studio) → _Device Manager_ → hozz létre egy Pixel eszközt a legújabb Android verzióval |
| **Expo Go** (telefonon) | Az app kipróbálása saját telefonon   | Google Play / App Store. Az áruházas Expo Go **SDK 58-at** támogat, ez pont megfelel nekünk                                                         |
| **Expo fiók**           | Később (17. feladat) a buildekhez    | [expo.dev](https://expo.dev) → Sign up (most még opcionális)                                                                                        |

### Egyszeri Git beállítás

Nyiss egy **PowerShell** ablakot, és futtasd (a saját adataiddal):

```powershell
git config --global user.name "A Neved"
git config --global user.email "te@example.com"
git config --global init.defaultBranch main
git config --global core.editor "code --wait"
```

> **Mit csinálnak?** Az első kettő a commitok szerzőjét állítja be. A harmadik miatt az új repók főága `main` lesz. A negyedik miatt ha a git szöveget kér tőled, a VS Code nyílik meg, nem a nehezen kezelhető Vim.

### PowerShell szkriptek engedélyezése

Ha az `npx` parancs később azt írja, hogy _„running scripts is disabled on this system”_, futtasd egyszer:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

---

## 3. Háttértudás (röviden)

| Fogalom                                 | Magyarázat                                                                                                                                                                                      |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Expo**                                | React Native keretrendszer, ami elrejti a natív Android/iOS beállítások nagy részét. Az **SDK 58** a verziószáma                                                                                |
| **Expo Router**                         | Fájlalapú navigáció: a `src/app/` mappában **minden fájl egy képernyő** (útvonal). Az `index.tsx` a kezdőképernyő, a `_layout.tsx` a közös keret                                                |
| **TypeScript strict mód**               | A TypeScript a lehető legtöbb hibát már gépelés közben jelzi (pl. „ez az érték lehet `undefined`”)                                                                                              |
| **ESLint vs. Prettier**                 | Az **ESLint** a _logikai_ hibákat és rossz gyakorlatokat keresi. A **Prettier** csak a _kinézetet_ formázza (szóközök, idézőjelek, sortörések). Együtt használjuk őket, de nem fedik át egymást |
| **Környezeti változók (`.env`)**        | Gépenként vagy környezetenként eltérő beállítások. Az Expo az `EXPO_PUBLIC_` kezdetűeket beépíti az appba                                                                                       |
| **Fail fast**                           | Ha valami rosszul van beállítva, az app **azonnal** álljon le érthető hibával, ne később, rejtélyes módon                                                                                       |
| **Jest + React Native Testing Library** | Automatikus tesztek. A Jest futtatja őket, az RNTL komponenseket „renderel” a tesztben                                                                                                          |
| **Git hook**                            | Szkript, amit a git automatikusan futtat (pl. commit előtt). A **Husky** kezeli                                                                                                                 |
| **Conventional Commits**                | Szabványos commit üzenet: `típus: leírás`, pl. `feat: hostlista képernyő`                                                                                                                       |

> ⚠️ **Biztonsági alapszabály:** ami `EXPO_PUBLIC_`-kal kezdődik, az **bekerül az appba**, és bárki kiolvashatja. **Titkos kulcsot soha ne tegyél bele!** (A titkos kulcsok később csak a szerveren, Edge Function secretként lesznek.)

---

## 4. Lépésről lépésre

> 💡 Minden parancsot a **VS Code beépített termináljában** (Ctrl + ö, vagy _View → Terminal_) futtass, az `Aura` mappában, hacsak nincs másképp írva.

### 1. lépés – Projekt létrehozása (Expo SDK 58)

Az `Aura` mappában már van egy `docs` mappa (ez a dokumentáció). A projektgenerátor üres mappát vár, ezért a `docs`-ot **ideiglenesen áthelyezzük**, majd visszatesszük.

```powershell
cd $HOME\Documents\Aura
Move-Item .\docs ..\aura-docs-temp
npx create-expo-app@latest . --template default@sdk-58
Move-Item ..\aura-docs-temp .\docs
```

**Mit csinál?**

- `Move-Item`: áthelyezi a `docs` mappát a szülőmappába, majd vissza.
- `npx create-expo-app@latest .`: a legfrissebb projektgenerátorral **ebbe a mappába** (`.`) hoz létre projektet.
- `--template default@sdk-58`: **kifejezetten SDK 58-at** kérünk. E nélkül a generátor jelenleg még SDK 57-et hozna létre.

Ha kérdez valamit (pl. `Ok to proceed? (y)`), nyomj `y`-t és Entert.

**Próbáld ki azonnal:**

```powershell
npx expo start
```

- **Emulátoron:** indítsd el az emulátort az Android Studio _Device Manager_-ében, majd a terminálban nyomd meg az `a` billentyűt.
- **Telefonon:** nyisd meg az Expo Go-t, és olvasd be a terminálban megjelenő QR-kódot. A telefon és a gép **ugyanazon a Wi-Fi-n** legyen.

Ha megjelenik a sablon kezdőképernyője, minden rendben. Állítsd le: **Ctrl + C**.

### 2. lépés – Git tároló és az első commit

Először egy `.gitattributes` fájlt hozunk létre. Ez Windowson **kötelező jó gyakorlat**: egységes sorvégeket (LF) biztosít, különben a Prettier minden fájlt hibásnak jelezne.

Hozd létre a VS Code-ban: **`.gitattributes`** (a projekt gyökerében). A tartalmát lásd az [5. fejezetben](#gitattributes).

Ezután:

```powershell
git init
git add --renormalize .
git add .
git commit -m "chore: initial commit from create-expo-app (sdk 58)"
git branch -M main
git switch -c chore/project-setup
```

**Mit csinál?**

- `git init`: létrehozza a git tárolót.
  > A `create-expo-app` általában már maga is létrehoz egy tárolót egy „Initial commit”-tal (a `docs` nélkül, hiszen az akkor nem volt a mappában). Ez nem baj. A `git init` ilyenkor csak annyit ír ki, hogy _„Reinitialized existing Git repository”_, a te commitod pedig hozzáadja a `docs` mappát és a `.gitattributes`-t.
- `git add --renormalize .`: a `.gitattributes` szabályai szerint egységesíti a sorvégeket.
- `git add .` + `git commit`: elmenti a kiinduló állapotot. Ez a „tiszta lap”, ehhez bármikor visszatérhetsz.
- `git branch -M main`: biztosítja, hogy a főág neve `main` legyen.
- `git switch -c chore/project-setup`: létrehozza és kiválasztja a feladat saját ágát. **Innentől minden ezen az ágon történik.**

> 💡 A `.env` fájl még nem létezik, ezért most nem kerülhet véletlenül a gitbe. A 8. lépésben gondoskodunk róla, hogy később se.

### 3. lépés – A példakód eltávolítása

```powershell
npm run reset-project
```

- Ha rákérdez, hogy áthelyezze-e a példakódot, válaszolj **`n`**-nel (nincs rá szükségünk).
- Ha mégis létrejött egy `example` vagy `app-example` mappa, **töröld**.

Ezután ellenőrizd és takaríts:

1. A `src/` mappában maradjon **csak az `app/` mappa** (benne `_layout.tsx` és `index.tsx`). Ha maradt más (pl. `src/components`, `src/hooks`, `src/constants`), töröld.
2. Az `assets/` mappát **hagyd meg**: az ikonok és a splash kép kellenek.
3. A `scripts/reset-project.js` egyszer használatos, **töröld**. Ha a `scripts/` mappa üres lett, azt is.
4. A `package.json` `"scripts"` részéből töröld a `"reset-project": ...` sort.

```powershell
git add -A
git commit -m "chore: remove starter example code"
```

> `git add -A` a törléseket is felveszi a commitba.

### 4. lépés – Alkalmazás konfiguráció (`app.config.ts`)

A sablon az `app.json`-ban tárolja a beállításokat. Mellé létrehozunk egy **`app.config.ts`**-t, ami a TypeScriptnek köszönhetően ellenőrzött. Később környezettől függő értékeket is tud kezelni (pl. külön név fejlesztői és éles buildnek).

**Hogyan működik együtt a kettő?** Az Expo először beolvassa az `app.json`-t, és átadja az `app.config.ts`-nek (`config` paraméter). Mi csak a saját értékeinket írjuk felül. A sablon beállításai (ikonok, splash, pluginek) az `app.json`-ban maradnak.

Hozd létre: **`app.config.ts`** (tartalma az [5. fejezetben](#appconfigts)).

> ⚠️ **Bundle ID kiválasztása:** a `BUNDLE_ID` az app egyedi azonosítója az áruházakban, fordított domain formában: `com.valami.aura`.
>
> - Csak kisbetű, szám és pont legyen benne, kötőjel ne.
> - **Az áruházi megjelenés után már nem változtatható**, ezért válassz olyat, ami a tiéd (pl. ha van domained: `hu.adomained.aura`).

Ellenőrzés:

```powershell
npx expo config --type public
```

A kiírt konfigurációban látnod kell: `name: 'Aura'`, `scheme: 'aura'`, `userInterfaceStyle: 'automatic'`.

```powershell
git add -A
git commit -m "chore: add typed dynamic app config"
```

### 5. lépés – TypeScript szigorítása

1. Nyisd meg a **`tsconfig.json`**-t, és cseréld le a tartalmát az [5. fejezetben](#tsconfigjson) lévőre. Ha a sablonban más `include` bejegyzések is vannak, azokat tartsd meg.
2. Hozd létre: **`src/types/expo.d.ts`** ([5. fejezet](#srctypesexpodts)).

**Mit kapcsolunk be?**

| Beállítás                    | Jelentés                                                                                |
| ---------------------------- | --------------------------------------------------------------------------------------- |
| `strict`                     | Az összes szigorú ellenőrzés                                                            |
| `noUncheckedIndexedAccess`   | Tömb- vagy objektumelem lekérésekor számol azzal, hogy az elem hiányozhat (`undefined`) |
| `noImplicitOverride`         | Ősosztály metódusának felülírásakor kötelező az `override` kulcsszó                     |
| `noFallthroughCasesInSwitch` | `switch`-ben elfelejtett `break` esetén hibát jelez                                     |
| `paths: "@/*"`               | `import ... from '@/core/...'` a hosszú `../../../` helyett                             |

Ellenőrzés (nem szabad hibát kiírnia):

```powershell
npx tsc --noEmit
```

```powershell
git add -A
git commit -m "chore: enable strict typescript settings"
```

### 6. lépés – Mappaszerkezet

Létrehozzuk a rétegeket (magyarázat: [ARCHITECTURE.md, 5. fejezet](../ARCHITECTURE.md#5-rétegek-és-mappaszerkezet)). A git üres mappát nem tárol, ezért mindegyikbe egy rövid `README.md` kerül. Ez egyben dokumentáció is.

Hozd létre (tartalmuk az [5. fejezetben](#mappa-readme-k)):

- `src/core/README.md`
- `src/infrastructure/README.md`
- `src/features/README.md`
- `src/shared/README.md`

```powershell
git add -A
git commit -m "docs: describe source folder layers"
```

### 7. lépés – ESLint + Prettier + VS Code beállítások

**7/a. ESLint:**

```powershell
npx expo lint
```

Ha azt kérdezi, telepítse-e az ESLintet, nyomj `y`-t. Ez telepíti az `eslint` és `eslint-config-expo` csomagokat, és létrehozza az `eslint.config.js`-t (ha még nem volt).

**7/b. Prettier:**

```powershell
npm install --save-dev prettier eslint-config-prettier
```

- `prettier`: maga a formázó.
- `eslint-config-prettier`: kikapcsolja azokat az ESLint szabályokat, amelyek ütköznének a Prettierrel.

**7/c. Fájlok létrehozása vagy cseréje** (tartalmuk az [5. fejezetben](#eslintconfigjs)):

- `eslint.config.js` (cseréld le)
- `.prettierrc.json`
- `.prettierignore`
- `.vscode/settings.json` (ha létezik, cseréld le)
- `.vscode/extensions.json` (ha létezik, cseréld le)

**7/d. npm scriptek:** a `package.json` `"scripts"` részét egészítsd ki ([5. fejezet](#packagejson-módosítások)). A meglévő `start`, `android`, `ios`, `web` sorokat tartsd meg.

**7/e. Formázás és ellenőrzés:**

```powershell
npm run format
npm run lint
```

Az első mindent egységesre formáz (a `docs`-ot is). A második ne írjon ki hibát.

> Figyelmeztetés (`warning`) elfogadható. Ha a lint hibát (`error`) jelez, olvasd el: általában pontosan megmondja a fájlt és a sort.

Két külön commit, hogy a beállítás és a tömeges formázás elkülönüljön:

```powershell
git add eslint.config.js .prettierrc.json .prettierignore .vscode package.json package-lock.json
git commit -m "chore: configure eslint, prettier and vscode settings"
git add -A
git commit -m "style: format codebase with prettier"
```

### 8. lépés – Környezeti beállítások, hibatípus, naplózó

**8/a. A `zod` validációs könyvtár telepítése:**

```powershell
npm install zod
```

**8/b. `.env` fájlok** ([5. fejezet](#env-és-envexample)):

- `.env.example`: **bekerül a gitbe**, mintaként mutatja, milyen változók kellenek.
- `.env`: **nem kerül a gitbe**, ez a te gépi beállításod. Hozd létre a `.env.example` másolataként:

```powershell
Copy-Item .env.example .env
```

**8/c. `.gitignore` kiegészítése:** nyisd meg a `.gitignore`-t, és a végére írd:

```gitignore
# saját környezeti beállítások (a .env.example viszont bekerül a gitbe)
.env

# teszt lefedettségi riport
coverage/
```

**8/d. Kódfájlok** (tartalmuk az [5. fejezetben](#srccoreerrorsapperrorts)):

- `src/core/errors/AppError.ts`: egységes hibatípus.
- `src/core/config/envSchema.ts`: a változók sémája és ellenőrzése (_tiszta függvény_, könnyen tesztelhető).
- `src/core/config/env.ts`: a ténylegesen beolvasott, ellenőrzött beállítások.
- `src/core/logger/logger.ts`: naplózó.

**Miért két fájl a konfiguráció?** Az `envSchema.ts` csak egy függvény, ami bemenetet kap és kimenetet ad: ez tesztelhető. Az `env.ts` olvassa a valódi `process.env`-et. Így a teszt nem függ a gép beállításaitól. (Ez a **Single Responsibility** elv a gyakorlatban.)

Ellenőrzés:

```powershell
npm run typecheck
npm run lint
```

```powershell
git add -A
git commit -m "feat: add env validation, AppError and logger"
```

> 🔍 Mielőtt commitolsz, nézd meg a `git status` kimenetét: a `.env` **nem** szerepelhet benne, a `.env.example` igen.

### 9. lépés – Kezdőképernyő

Cseréld le a tartalmukat ([5. fejezet](#srcapp_layouttsx)):

- `src/app/_layout.tsx`: a közös keret. Induláskor ellenőrzi a beállításokat és naplóz.
- `src/app/index.tsx`: ideiglenes „Aura” kezdőképernyő.

Indítsd el **gyorsítótár-ürítéssel** (a `.env` változásai csak így lépnek életbe):

```powershell
npx expo start -c
```

Elvárt eredmény:

- a képernyőn: **„Aura”** és alatta **„Itt mindig meghallgatnak.”**;
- a terminálban: `[INFO] [RootLayout] Az alkalmazás elindult { appEnv: 'development' }`.

**Próbáld ki a „fail fast”-et:** írd át a `.env`-ben az értéket `EXPO_PUBLIC_APP_ENV=staging`-re, és indítsd újra (`npx expo start -c`). Az appnak piros hibaképernyővel kell leállnia: _„Hibás környezeti beállítás (.env): EXPO_PUBLIC_APP_ENV: …”_. **Utána állítsd vissza `development`-re!**

```powershell
git add -A
git commit -m "feat: add placeholder home screen"
```

### 10. lépés – Automatikus tesztek (Jest)

**10/a. Telepítés.** Az `npx expo install` az SDK 58-hoz illő verziókat választja:

```powershell
npx expo install jest-expo jest @types/jest @testing-library/react-native -- --save-dev
```

**10/b. Beállítás:** a `package.json`-hoz add hozzá a `"jest"` részt ([5. fejezet](#packagejson-módosítások)).

**10/c. Tesztfájlok** ([5. fejezet](#tesztek)):

- `src/core/errors/AppError.test.ts`
- `src/core/config/envSchema.test.ts`
- `src/__tests__/HomeScreen.test.tsx`

> ⚠️ **Soha ne tegyél tesztfájlt a `src/app/` mappába!** Az Expo Router onnan minden fájlt képernyőnek (útvonalnak) tekint. Ezért van a képernyőteszt a `src/__tests__/` mappában.

Futtatás:

```powershell
npm test
```

Elvárt eredmény: `Tests: 8 passed, 8 total` (3 tesztfájl).

```powershell
git add -A
git commit -m "test: set up jest with first unit and component tests"
```

### 11. lépés – Git hookok (Husky + lint-staged + commitlint)

**11/a. Telepítés:**

```powershell
npm install --save-dev husky lint-staged @commitlint/cli @commitlint/config-conventional
npx husky init
```

| Csomag        | Szerepe                                                                                                                                                                                                             |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `husky`       | Kezeli a git hookokat. Az `npx husky init` létrehozza a `.husky/` mappát, és a `package.json`-ba felveszi a `"prepare": "husky"` scriptet. Így bárki, aki `npm install`-t futtat, automatikusan megkapja a hookokat |
| `lint-staged` | Csak a **commitolásra kijelölt** fájlokon futtatja az ESLintet és a Prettiert (gyors)                                                                                                                               |
| `commitlint`  | Ellenőrzi a commit üzenet formátumát                                                                                                                                                                                |

**11/b. Fájlok** ([5. fejezet](#git-hookok)). A VS Code-ban hozd létre vagy írd felül őket. A jobb alsó sarokban **LF** sorvég legyen, ne CRLF.

- `.husky/pre-commit`: commit előtt lint-staged.
- `.husky/commit-msg`: commit üzenet ellenőrzése.
- `.husky/pre-push`: push előtt típusellenőrzés + tesztek.
- `commitlint.config.js`
- `package.json`: `"lint-staged"` rész ([5. fejezet](#packagejson-módosítások)).

**11/c. Próbáld ki, hogy a hook véd** (ennek **hibával kell leállnia**):

```powershell
git commit --allow-empty -m "valami rossz uzenet"
```

Elvárt eredmény: `✖ subject may not be empty`, `✖ type may not be empty`, és **nem** jön létre commit. 🎉

Most a valódi commit (ennek át kell mennie, és látni fogod a lint-staged futását):

```powershell
git add -A
git commit -m "chore: add git hooks for lint-staged and commitlint"
```

### 12. lépés – (Opcionális) GitHub + CI

Ha szeretnéd, hogy a kód felhőben is meglegyen, és minden változtatásnál automatikusan lefussanak az ellenőrzések:

1. A GitHubon hozz létre egy **privát** repót `aura` néven, README nélkül. A projekt érzékeny jellegű, maradjon privát.
2. Hozd létre: `.github/workflows/ci.yml` ([5. fejezet](#githubworkflowsciyml)).
3. Commit, majd feltöltés:

```powershell
git add -A
git commit -m "ci: add github actions validation workflow"
git remote add origin https://github.com/<felhasznalonev>/aura.git
git push -u origin chore/project-setup
```

A GitHubon az _Actions_ fülön látod a futást. A zöld pipa azt jelenti, hogy minden ellenőrzés sikeres.

### 13. lépés – Végső ellenőrzés és beolvasztás a `main`-be

```powershell
npm run validate
```

Ez egymás után lefuttatja a típusellenőrzést, a lintet, a formázás-ellenőrzést és a teszteket. **Mindennek zöldnek kell lennie.** Utána nézd végig a [Definition of Done](#6-ellenőrzés--definition-of-done) listát.

**A) Ha nincs GitHub (csak helyben):**

```powershell
git switch main
git merge --no-ff chore/project-setup -m "chore: merge chore/project-setup"
git branch -d chore/project-setup
```

**B) Ha van GitHub:** a GitHubon nyiss egy _Pull Requestet_ (`chore/project-setup` → `main`). Várd meg a zöld CI-t, majd _Merge_. Utána helyben:

```powershell
git switch main
git pull
git branch -d chore/project-setup
```

> A `--no-ff` miatt a történetben látszik, hogy ezek a commitok egy feladathoz tartoztak. A `-m` miatt nem nyílik szerkesztő.

---

## 5. Fájlok részletezése

### A projekt szerkezete a feladat végén

```text
Aura/
├── .github/workflows/ci.yml        (opcionális, 12. lépés)
├── .husky/
│   ├── commit-msg
│   ├── pre-commit
│   └── pre-push
├── .vscode/
│   ├── extensions.json
│   └── settings.json
├── assets/                         (a sablonból, változatlan)
├── docs/
│   ├── ARCHITECTURE.md
│   └── tasks/01-project-setup.md
├── src/
│   ├── __tests__/HomeScreen.test.tsx
│   ├── app/
│   │   ├── _layout.tsx
│   │   └── index.tsx
│   ├── core/
│   │   ├── config/
│   │   │   ├── env.ts
│   │   │   ├── envSchema.test.ts
│   │   │   └── envSchema.ts
│   │   ├── errors/
│   │   │   ├── AppError.test.ts
│   │   │   └── AppError.ts
│   │   ├── logger/logger.ts
│   │   └── README.md
│   ├── features/README.md
│   ├── infrastructure/README.md
│   ├── shared/README.md
│   └── types/expo.d.ts
├── .env                            (NINCS a gitben)
├── .env.example
├── .gitattributes
├── .gitignore
├── .prettierignore
├── .prettierrc.json
├── app.config.ts
├── app.json                        (a sablonból)
├── commitlint.config.js
├── eslint.config.js
├── package.json
├── package-lock.json
└── tsconfig.json
```

**Import konvenció:** más mappából mindig az `@/` aliasszal importálunk (`@/core/errors/AppError`). Ugyanabból a mappából relatívan (`./envSchema`).

---

### `.gitattributes`

**Cél:** minden szövegfájl LF sorvéggel kerüljön a gitbe, Windowson is. A bináris fájlokhoz (képek, betűtípusok) a git ne nyúljon.

```gitattributes
# Minden szövegfájl LF sorvéggel kerüljön a tárolóba (Windowson is)
* text=auto eol=lf

# Bináris fájlok – ezekhez a git ne nyúljon
*.png binary
*.jpg binary
*.jpeg binary
*.gif binary
*.webp binary
*.ico binary
*.ttf binary
*.otf binary
*.mp4 binary
```

---

### `app.config.ts`

**Cél:** típusellenőrzött, bővíthető alkalmazás-konfiguráció. Csak a projekt-specifikus értékeket írja felül, a többi az `app.json`-ból jön.

```ts
import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Az Aura dinamikus Expo konfigurációja.
 *
 * Az Expo először beolvassa az app.json-t, és a `config` paraméterben átadja ide.
 * Itt csak a projekt-specifikus értékeket írjuk felül; a sablon beállításai
 * (ikonok, splash, pluginek) az app.json-ban maradnak.
 */

const APP_NAME = 'Aura';
const APP_SLUG = 'aura';
/** Deep linkekhez: aura://... */
const URL_SCHEME = 'aura';
/**
 * Egyedi alkalmazás-azonosító az áruházakban (fordított domain).
 * ⚠️ CSERÉLD LE a sajátodra! Az áruházi megjelenés után már nem módosítható.
 */
const BUNDLE_ID = 'com.sajatnev.aura';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: APP_NAME,
  slug: APP_SLUG,
  scheme: URL_SCHEME,
  // A világos/sötét téma követése (a 2. feladatban építünk rá)
  userInterfaceStyle: 'automatic',
  ios: {
    ...config.ios,
    bundleIdentifier: BUNDLE_ID,
  },
  android: {
    ...config.android,
    package: BUNDLE_ID,
  },
});
```

---

### `tsconfig.json`

**Cél:** szigorú TypeScript és az `@/` alias.

```json
{
  "extends": "expo/tsconfig.base",
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "noFallthroughCasesInSwitch": true,
    "forceConsistentCasingInFileNames": true,
    "paths": {
      "@/*": ["./src/*"]
    }
  },
  "include": ["**/*.ts", "**/*.tsx", ".expo/types/**/*.ts", "expo-env.d.ts"]
}
```

---

### `src/types/expo.d.ts`

**Cél:** az Expo típusai (pl. `process.env`) mindig elérhetők legyenek. Az Expo ugyanezt az `expo-env.d.ts`-be generálja, de az a `.gitignore`-ban van, így egy friss klónozásnál (pl. a CI-ban) hiányozna.

```ts
// Az Expo globális típusai (pl. process.env.EXPO_PUBLIC_*, kép- és betűtípus-importok).
// Az `expo start` ugyanezt az expo-env.d.ts fájlba generálja, de az nincs a gitben,
// ezért egy friss klónozásnál (pl. CI) a `npm run typecheck` nélküle hibát adna.
/// <reference types="expo/types" />
```

---

### Mappa README-k

**`src/core/README.md`**

```markdown
# core

Az egész alkalmazásban használt, **feature-független** alapok:

- `config/` – környezeti beállítások betöltése és ellenőrzése
- `errors/` – egységes hibatípus (`AppError`)
- `logger/` – naplózás

**Szabály:** a `core` nem importálhat semmit a `features/` mappából.
```

**`src/infrastructure/README.md`**

```markdown
# infrastructure

Külső rendszerek **technikai** beállítása és illesztése (Adapter minta):
Supabase kliens (5. feladat), tárhely, ML Kit, LiveKit, push értesítések.

**Szabály:** képernyők és komponensek nem importálnak innen közvetlenül –
csak a feature-ök `data/` rétege és a kompozíciós gyökér (DI).
```

**`src/features/README.md`**

```markdown
# features

Minden funkció (pl. `chat`, `groups`, `donations`) egy külön mappa, azonos belső szerkezettel:

| Mappa          | Tartalom                                                           |
| -------------- | ------------------------------------------------------------------ |
| `domain/`      | Üzleti fogalmak és interfészek – nem függ Reacttól és Supabase-től |
| `data/`        | A domain interfészek megvalósítása (pl. Supabase repository)       |
| `application/` | Use case-ek és React hookok                                        |
| `ui/`          | A funkció komponensei                                              |

**Függőségi szabály:** `ui → application → domain ← data`.
A domain semmitől nem függ. Részletek: `docs/ARCHITECTURE.md`, 5. fejezet.
```

**`src/shared/README.md`**

```markdown
# shared

Több feature által használt, **üzleti logikától mentes** építőelemek:

- `ui/` – általános komponensek (gomb, kártya, avatar …) – 2. feladat
- `theme/` – színek, betűk, térközök, világos/sötét téma – 2. feladat
- `i18n/` – fordítások, nyelvváltás – 3. feladat
- `lib/` – apró segédfüggvények

**Szabály:** a `shared` nem importálhat a `features/` mappából.
```

---

### `eslint.config.js`

**Cél:** az Expo ajánlott szabályai, a Prettierrel ütköző szabályok kikapcsolása, és a `console` helyett a saját naplózónk használata.

```js
// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier');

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
]);
```

---

### `.prettierrc.json`

**Cél:** egységes kódformázás.

```json
{
  "singleQuote": true,
  "trailingComma": "all",
  "printWidth": 100,
  "semi": true,
  "endOfLine": "lf"
}
```

### `.prettierignore`

**Cél:** generált vagy külső fájlok kihagyása a formázásból.

```gitignore
node_modules
.expo
dist
coverage
android
ios
package-lock.json
```

---

### `.vscode/settings.json`

**Cél:** mentéskor automatikus formázás és ESLint-javítás, LF sorvégek.

```json
{
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": "explicit"
  },
  "files.eol": "\n",
  "typescript.tsdk": "node_modules/typescript/lib"
}
```

### `.vscode/extensions.json`

**Cél:** a VS Code felajánlja a szükséges bővítmények telepítését.

```json
{
  "recommendations": ["dbaeumer.vscode-eslint", "esbenp.prettier-vscode", "expo.vscode-expo-tools"]
}
```

---

### `package.json` módosítások

**Cél:** egységes parancsok, a Jest és a lint-staged beállítása. **Ne írd felül az egész fájlt!** Csak az alábbi részeket add hozzá vagy egészítsd ki. A `dependencies` és `devDependencies` részt az `npm install` parancsok már kitöltötték.

```jsonc
{
  "scripts": {
    // ... a meglévő "start", "android", "ios", "web" sorok maradnak ...
    "lint": "expo lint",
    "format": "prettier --write .",
    "format:check": "prettier --check .",
    "typecheck": "tsc --noEmit",
    "test": "jest",
    "test:watch": "jest --watch",
    "validate": "npm run typecheck && npm run lint && npm run format:check && npm test",
    "prepare": "husky",
  },
  "jest": {
    "preset": "jest-expo",
    "moduleNameMapper": {
      "^@/(.*)$": "<rootDir>/src/$1",
    },
  },
  "lint-staged": {
    "*.{ts,tsx,js,jsx}": ["eslint --fix", "prettier --write"],
    "*.{json,md,yml,yaml}": ["prettier --write"],
  },
}
```

> A fenti blokk `jsonc` (kommentes JSON) csak a magyarázat miatt. A valódi `package.json`-ba **ne írj kommentet**, mert az érvénytelen JSON.
>
> A `"prepare": "husky"` sort az `npx husky init` magától hozzáadja (11. lépés). A `"jest"` részt a 10. lépésben, a `"lint-staged"` részt a 11. lépésben vedd fel.
>
> A `moduleNameMapper` azért kell, mert a Jest magától nem ismeri a `tsconfig.json` `@/` aliasát.

---

### `.env` és `.env.example`

**Cél:** környezetfüggő beállítások. A `.env.example` a gitbe kerül (minta), a `.env` nem.

```dotenv
# Az alkalmazás környezete: development | preview | production
EXPO_PUBLIC_APP_ENV=development

# ⚠️ Minden EXPO_PUBLIC_ kezdetű érték bekerül az appba – titkot SOHA ne írj ide!
```

> A Supabase kapcsolódási adatai az 5. feladatban kerülnek ide.

---

### `src/core/errors/AppError.ts`

**Cél:** egységes hibatípus. A felület a `code` alapján dönt, mit mutasson a felhasználónak. A technikai részletek az `originalError`-ban maradnak a naplózáshoz.

```ts
/**
 * Az alkalmazásban előforduló hibák kategóriái.
 * Új kategóriát csak akkor vegyél fel, ha a felületnek másképp kell reagálnia rá.
 */
export type AppErrorCode =
  'UNKNOWN' | 'CONFIG' | 'NETWORK' | 'UNAUTHORIZED' | 'FORBIDDEN' | 'NOT_FOUND' | 'VALIDATION';

/**
 * Egységes hibatípus az egész alkalmazásban.
 *
 * - `code`: a felület ez alapján dönt (pl. NETWORK → „Nincs internetkapcsolat”)
 * - `message`: fejlesztőknek szóló leírás (nem feltétlenül a felhasználónak)
 * - `originalError`: az eredeti, elkapott hiba – naplózáshoz
 */
export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly originalError?: unknown;

  constructor(code: AppErrorCode, message: string, originalError?: unknown) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.originalError = originalError;
    // Biztosítja, hogy az `instanceof AppError` lefordított (transpiled) kódban is működjön
    Object.setPrototypeOf(this, new.target.prototype);
  }

  /** Bármilyen elkapott értéket (`catch (error)`) AppError-rá alakít. */
  static from(error: unknown): AppError {
    if (error instanceof AppError) {
      return error;
    }
    if (error instanceof Error) {
      return new AppError('UNKNOWN', error.message, error);
    }
    return new AppError('UNKNOWN', 'Ismeretlen hiba történt.', error);
  }
}
```

---

### `src/core/config/envSchema.ts`

**Cél:** a környezeti változók sémája és ellenőrzése. Tiszta függvény: csak a bemenetétől függ, ezért könnyű tesztelni.

```ts
import { z } from 'zod';

import { AppError } from '@/core/errors/AppError';

/**
 * A környezeti változók sémája – itt sorolunk fel minden változót, amit az app használ.
 *
 * ⚠️ Minden EXPO_PUBLIC_ kezdetű változó bekerül az alkalmazás kódjába,
 * így bárki kiolvashatja. Titkos kulcsot SOHA ne tegyél ide!
 */
export const envSchema = z.object({
  EXPO_PUBLIC_APP_ENV: z.enum(['development', 'preview', 'production']),
});

/** A validált beállítások típusa – a sémából automatikusan származtatva. */
export type Env = z.infer<typeof envSchema>;

/**
 * Ellenőrzi és típusossá alakítja a nyers környezeti változókat.
 * Hibás vagy hiányzó értéknél azonnal, érthető üzenettel hibát dob ("fail fast").
 */
export function parseEnv(rawEnv: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(rawEnv);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.map(String).join('.')}: ${issue.message}`)
      .join('; ');

    throw new AppError('CONFIG', `Hibás környezeti beállítás (.env): ${details}`);
  }

  return result.data;
}
```

---

### `src/core/config/env.ts`

**Cél:** az app egyetlen belépési pontja a beállításokhoz. Máshol **soha** ne olvasd közvetlenül a `process.env`-et, mindig ezt importáld.

```ts
import { parseEnv } from './envSchema';

/**
 * Az alkalmazás validált környezeti beállításai.
 *
 * Az Expo build közben a `process.env.EXPO_PUBLIC_...` kifejezéseket a tényleges
 * értékre cseréli. Ez CSAK akkor működik, ha minden változót így, teljes névvel
 * írunk ki – ezért nem adjuk át egyben a teljes `process.env` objektumot.
 */
export const env = parseEnv({
  EXPO_PUBLIC_APP_ENV: process.env.EXPO_PUBLIC_APP_ENV,
});
```

---

### `src/core/logger/logger.ts`

**Cél:** naplózás egy interfész mögött. A kód a `Logger` interfésztől függ, nem a `console`-tól. Így a 31. feladatban egy hibafigyelő (Sentry) beköthető mögé anélkül, hogy a hívó kódot módosítani kellene (_Dependency Inversion_).

```ts
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export type LogContext = Record<string, unknown>;

/**
 * Naplózó interfész – a kód ettől függ, nem közvetlenül a console-tól.
 *
 * 🔒 ADATVÉDELEM: soha ne naplózz üzenettartalmat, felhasználónevet,
 * e-mail címet, tokent vagy bármilyen személyes adatot!
 */
export interface Logger {
  debug(message: string, context?: LogContext): void;
  info(message: string, context?: LogContext): void;
  warn(message: string, context?: LogContext): void;
  error(message: string, context?: LogContext): void;
}

const LEVEL_PRIORITY: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

/** Fejlesztés közben mindent látunk, éles buildben csak a figyelmeztetéseket és hibákat. */
const MIN_LEVEL: LogLevel = __DEV__ ? 'debug' : 'warn';

const WRITERS: Record<LogLevel, (...args: unknown[]) => void> = {
  debug: (...args) => console.debug(...args),
  info: (...args) => console.info(...args),
  warn: (...args) => console.warn(...args),
  error: (...args) => console.error(...args),
};

function write(level: LogLevel, scope: string, message: string, context?: LogContext): void {
  if (LEVEL_PRIORITY[level] < LEVEL_PRIORITY[MIN_LEVEL]) {
    return;
  }

  const line = `[${level.toUpperCase()}] [${scope}] ${message}`;
  const args: unknown[] = context ? [line, context] : [line];
  WRITERS[level](...args);
}

/**
 * Létrehoz egy naplózót a megadott hatókörrel.
 * @example const logger = createLogger('ChatService');
 */
export function createLogger(scope: string): Logger {
  return {
    debug: (message, context) => write('debug', scope, message, context),
    info: (message, context) => write('info', scope, message, context),
    warn: (message, context) => write('warn', scope, message, context),
    error: (message, context) => write('error', scope, message, context),
  };
}
```

---

### `src/app/_layout.tsx`

**Cél:** a gyökér elrendezés, minden képernyő ebbe ágyazódik. Az `env` importja miatt az app **induláskor** ellenőrzi a beállításokat.

```tsx
import { Stack } from 'expo-router';

import { env } from '@/core/config/env';
import { createLogger } from '@/core/logger/logger';

const logger = createLogger('RootLayout');

logger.info('Az alkalmazás elindult', { appEnv: env.EXPO_PUBLIC_APP_ENV });

/**
 * Gyökér elrendezés – minden képernyő ebbe ágyazódik.
 * Később ide kerülnek a globális providerek (téma, nyelv, adatlekérés, DI).
 */
export default function RootLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
```

---

### `src/app/index.tsx`

**Cél:** ideiglenes kezdőképernyő, amivel ellenőrizzük, hogy minden fut. A színeket a 2. feladatban design tokenekre, a szöveget a 3. feladatban fordítási kulcsra cseréljük.

```tsx
import { StyleSheet, Text, View } from 'react-native';

/**
 * Ideiglenes kezdőképernyő.
 * TODO(2. feladat): a színeket design tokenekre cseréljük.
 * TODO(3. feladat): a szövegeket fordítási kulcsokra cseréljük.
 */
export default function HomeScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Aura</Text>
      <Text style={styles.subtitle}>Itt mindig meghallgatnak.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#F5F3FF',
  },
  title: {
    fontSize: 40,
    fontWeight: '700',
    color: '#4C1D95',
  },
  subtitle: {
    fontSize: 16,
    color: '#6D28D9',
  },
});
```

---

### Tesztek

**`src/core/errors/AppError.test.ts`**: a hibatípus viselkedése.

```ts
import { AppError } from './AppError';

describe('AppError', () => {
  it('megőrzi a hibakódot és az üzenetet', () => {
    const error = new AppError('NETWORK', 'Nincs internet');

    expect(error).toBeInstanceOf(AppError);
    expect(error).toBeInstanceOf(Error);
    expect(error.code).toBe('NETWORK');
    expect(error.message).toBe('Nincs internet');
  });

  it('from(): a meglévő AppError-t változatlanul adja vissza', () => {
    const original = new AppError('FORBIDDEN', 'Tiltott művelet');

    expect(AppError.from(original)).toBe(original);
  });

  it('from(): sima Error-ból UNKNOWN kódú AppError-t készít, és megőrzi az eredetit', () => {
    const cause = new Error('Valami elromlott');
    const error = AppError.from(cause);

    expect(error.code).toBe('UNKNOWN');
    expect(error.message).toBe('Valami elromlott');
    expect(error.originalError).toBe(cause);
  });

  it('from(): nem Error típusú értékből is AppError-t készít', () => {
    const error = AppError.from('szöveges hiba');

    expect(error.code).toBe('UNKNOWN');
    expect(error.originalError).toBe('szöveges hiba');
  });
});
```

**`src/core/config/envSchema.test.ts`**: a beállítás-ellenőrzés.

```ts
import { AppError } from '@/core/errors/AppError';

import { parseEnv } from './envSchema';

describe('parseEnv', () => {
  it('érvényes beállítást elfogad', () => {
    expect(parseEnv({ EXPO_PUBLIC_APP_ENV: 'development' })).toEqual({
      EXPO_PUBLIC_APP_ENV: 'development',
    });
  });

  it('hiányzó változónál AppError-t dob', () => {
    expect(() => parseEnv({})).toThrow(AppError);
  });

  it('ismeretlen környezetnévnél hibát dob, és megnevezi a hibás változót', () => {
    expect(() => parseEnv({ EXPO_PUBLIC_APP_ENV: 'staging' })).toThrow(/EXPO_PUBLIC_APP_ENV/);
  });
});
```

**`src/__tests__/HomeScreen.test.tsx`**: a kezdőképernyő megjelenik.

```tsx
import { render, screen } from '@testing-library/react-native';

import HomeScreen from '@/app/index';

describe('HomeScreen', () => {
  it('megjeleníti az alkalmazás nevét és szlogenjét', async () => {
    // Az `await` biztonságos: az RNTL újabb verzióiban a render aszinkron is lehet
    await render(<HomeScreen />);

    expect(screen.getByText('Aura')).toBeTruthy();
    expect(screen.getByText('Itt mindig meghallgatnak.')).toBeTruthy();
  });
});
```

---

### Git hookok

**`.husky/pre-commit`**: commit előtt formázza és lintolja a kijelölt fájlokat.

```sh
npx lint-staged
```

**`.husky/commit-msg`**: ellenőrzi a commit üzenet formátumát.

```sh
npx --no -- commitlint --edit "$1"
```

**`.husky/pre-push`**: feltöltés előtt típusellenőrzés és tesztek, így hibás kód nem kerül fel.

```sh
npm run typecheck && npm test
```

**`commitlint.config.js`**: a Conventional Commits szabálykészlet.

```js
/** @type {import('@commitlint/types').UserConfig} */
module.exports = {
  extends: ['@commitlint/config-conventional'],
};
```

**Engedélyezett commit típusok:**

| Típus      | Mikor?                                 |
| ---------- | -------------------------------------- |
| `feat`     | Új funkció                             |
| `fix`      | Hibajavítás                            |
| `chore`    | Karbantartás, beállítás, függőség      |
| `docs`     | Dokumentáció                           |
| `style`    | Csak formázás (nincs logikai változás) |
| `refactor` | Átszervezés viselkedésváltozás nélkül  |
| `test`     | Tesztek                                |
| `perf`     | Teljesítményjavítás                    |
| `ci`       | CI beállítás                           |
| `build`    | Build rendszer                         |
| `revert`   | Visszavonás                            |

---

### `.github/workflows/ci.yml`

**Cél (opcionális):** a GitHub minden pushnál és pull requestnél lefuttatja az ellenőrzéseket.

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:

jobs:
  validate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5

      - uses: actions/setup-node@v5
        with:
          node-version: 24
          cache: npm

      - name: Függőségek telepítése
        run: npm ci

      - name: Típusellenőrzés
        run: npm run typecheck

      - name: Lint
        run: npm run lint

      - name: Formázás ellenőrzése
        run: npm run format:check

      - name: Tesztek
        run: npm test -- --ci
```

---

## 6. Ellenőrzés / Definition of Done

Akkor vagy kész, ha **minden** pont teljesül:

- [x] `npx expo start -c` → az app fut emulátoron vagy Expo Go-ban, és az **„Aura”** kezdőképernyő látszik.
- [x] A terminálban megjelenik: `[INFO] [RootLayout] Az alkalmazás elindult`.
- [x] Hibás `.env` értéknél az app érthető hibaüzenettel leáll (kipróbáltad, majd visszaállítottad).
- [x] `npm run typecheck`: nincs hiba.
- [x] `npm run lint`: nincs hiba.
- [x] `npm run format:check`: minden fájl formázott.
- [x] `npm test`: 8 teszt, mind sikeres.
- [x] `npm run validate`: végig zöld.
- [x] Egy szabálytalan commit üzenetet a hook **elutasít**.
- [x] A `.env` **nincs** a gitben (`git ls-files .env` üres kimenetet ad), a `.env.example` benne van.
- [x] A `src/` mappában a `core`, `features`, `infrastructure`, `shared` és `types` mappák és a README-k megvannak.
- [x] A `src/app/` mappában **csak** útvonal-fájlok vannak (`_layout.tsx`, `index.tsx`).
- [ ] Az ág be van olvasztva a `main`-be, és törölve van.

---

## 7. Commit üzenetek összefoglalója

A feladat során ezek a commitok készülnek, sorrendben:

```text
chore: initial commit from create-expo-app (sdk 58)     ← main ágon
chore: remove starter example code
chore: add typed dynamic app config
chore: enable strict typescript settings
docs: describe source folder layers
chore: configure eslint, prettier and vscode settings
style: format codebase with prettier
feat: add env validation, AppError and logger
feat: add placeholder home screen
test: set up jest with first unit and component tests
chore: add git hooks for lint-staged and commitlint
ci: add github actions validation workflow               ← opcionális
chore: merge chore/project-setup                        ← beolvasztás
```

---

## 8. Gyakori hibák és megoldásuk

| Tünet                                                                 | Ok                                             | Megoldás                                                                                               |
| --------------------------------------------------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `npx : ... running scripts is disabled on this system`                | A PowerShell tiltja a szkripteket              | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`                                                  |
| A `create-expo-app` szerint a mappa nem üres                          | Maradt benne fájl (pl. a `docs`)               | Ellenőrizd rejtett fájlokkal együtt: `Get-ChildItem -Force`. Helyezd át, ami benne van                 |
| Az új projekt SDK 57-es lett                                          | Lemaradt a `--template default@sdk-58`         | Töröld a generált fájlokat, és futtasd újra a teljes parancsot                                         |
| Expo Go: _„Project is incompatible with this version of Expo Go”_     | Régi Expo Go vagy nem SDK 58-as projekt        | Frissítsd az Expo Go-t. Ellenőrizd a `package.json`-ban az `expo` verzióját (`~58.x`)                  |
| A telefon nem talál rá a fejlesztői szerverre                         | Más Wi-Fi vagy a tűzfal blokkol                | Azonos Wi-Fi; engedélyezd a Node.js-t a Windows tűzfalban; vagy `npx expo start --tunnel`              |
| Lassú telepítés, zárolt fájlok                                        | A `Documents` mappát a OneDrive szinkronizálja | Szüneteltesd a OneDrive-ot, vagy tedd a projektet pl. a `C:\dev\Aura` mappába                          |
| `Cannot find module '@/...'` a Jestben                                | Hiányzik a `moduleNameMapper`                  | Ellenőrizd a `package.json` `"jest"` részét                                                            |
| `Cannot find module '@/...'` az appban                                | Régi gyorsítótár                               | `npx expo start -c`                                                                                    |
| A `.env` módosítása nem látszik                                       | A Metro gyorsítótáraz                          | `npx expo start -c`                                                                                    |
| `Hibás környezeti beállítás (.env)` induláskor                        | Hiányzik a `.env`, vagy rossz az érték         | `Copy-Item .env.example .env`, majd `npx expo start -c`                                                |
| A `format:check` sok fájlt hibásnak jelez (CRLF)                      | Windowsos sorvégek                             | Legyen meg a `.gitattributes`, majd `git add --renormalize .` és `npm run format`                      |
| A tesztnél: `Cannot find module 'react-test-renderer'`                | Az RNTL verziója igényli                       | `npx expo install react-test-renderer -- --save-dev`                                                   |
| A hookok nem futnak le                                                | A Husky nincs aktiválva                        | `npm run prepare`. Ellenőrizd, hogy van-e `.husky/` mappa                                              |
| `commitlint.config.js`: _„require is not defined in ES module scope”_ | A `package.json`-ban `"type": "module"` van    | Nevezd át a fájlt `commitlint.config.cjs`-re                                                           |
| A commit után a git egy szerkesztőt nyit                              | Kimaradt a `-m`                                | Mindig `git commit -m "..."`. Ha mégis megnyílt: írd be az üzenetet, ments, és zárd be a VS Code fület |

---

## 9. Mit tanultál?

- Hogyan épül fel egy modern Expo projekt, és miért `src/app/`-ban vannak a képernyők.
- Miért éri meg az első naptól **szigorú típusokat, lintet, formázót, teszteket és git hookokat** használni.
- A **fail fast** elvet: a hibás beállítás azonnal kiderüljön.
- A **Dependency Inversion** elvet: a kód interfésztől függ (`Logger`), nem konkrét megvalósítástól (`console`).
- A **Single Responsibility** elvet: az `envSchema.ts` ellenőriz, az `env.ts` olvas.
- A **GitHub Flow**-t és a **Conventional Commits**-ot.

---

## ➡️ Következő feladat előnézete: 2. `feature/design-system`

Felépítjük az Aura vizuális alapjait:

- **design tokenek** (színek, betűméretek, térközök, lekerekítések, árnyékok);
- **világos, sötét és rendszer** téma, választható **akcentus színekkel**;
- **alap UI komponensek** (szöveg, gomb, kártya, beviteli mező, avatar);
- finom **animációk**.

Ekkor tűnnek el az `index.tsx` beégetett színei is.

> Szólj, ha végeztél (vagy elakadtál), és jöhet a 2. feladat!
