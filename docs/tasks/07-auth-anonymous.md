# 7. feladat – Anonim belépés és onboarding (`feature/auth-anonymous`)

|                       |                                 |
| --------------------- | ------------------------------- |
| **Git ág**            | `feature/auth-anonymous`        |
| **Előző feladat**     | 6. `feature/database-schema` ✅ |
| **Következő feladat** | 8. `feature/auth-staff`         |
| **Becsült idő**       | 7–9 óra (két részletben is jó)  |
| **Nehézség**          | ⭐⭐⭐⭐☆                       |

> 📌 **Javítás (2026. december 5.).** Az első változatban egy elakadó hálózati kérés (amikor a szerver nem válaszol, csak hallgat) percekig a splash-en tarthatta az appot, és újrapróbáláskor egy pillanatra az onboarding villanhatott fel. A leírás már a javított kódot tartalmazza (3., 6. és 8. lépés). **Ha a 8. lépésig már eljutottál**, cseréld le ezt a hat fájlt az [5. fejezet](#5-fájlok-részletezése) szerint:
>
> - `src/infrastructure/supabase/fetchWithTimeout.ts` (új) és `fetchWithTimeout.test.ts` (új)
> - `src/infrastructure/supabase/client.ts`
> - `src/features/profile/application/profileQueries.ts`
> - `src/features/onboarding/application/useAppGate.ts` és `useAppGate.test.tsx`
>
> Utána `npm test` (elvárt: **`Test Suites: 30 passed`**, **`Tests: 181 passed`**), majd:
>
> ```powershell
> git add src docs
> git commit -m "fix: time out stalled requests and keep the error screen while retrying"
> ```
>
> és folytasd a 9. lépés f) pontjával.

---

## 1. Cél és miért

Az app először beszélget a szerverrel **a felhasználó nevében**. Az első indításkor egy üdvözlő képernyő (onboarding) fogad, ahol a felhasználó nevet választ, és ezzel létrejön az **anonim fiókja**.

A feladat végére:

- ✅ az első indításkor az **onboarding** jelenik meg: rövid bemutatkozás és egy **véletlen álnév** a felület nyelvén (pl. „Csendes Bagoly”), amit a 🎲 gombbal újra lehet dobni, vagy át lehet írni **saját névre**;
- ✅ a **„Kezdjük”** gomb létrehozza az anonim fiókot, és elmenti a nevet. A hibás vagy foglalt névről **érthető üzenet** jön (magyarul, angolul, németül);
- ✅ ha a felajánlott álnév már foglalt, az app **magától ad egy újat**;
- ✅ a kezdőképernyő **a nevén köszönti** a felhasználót, és az app újraindítás után is **bejelentkezve marad**;
- ✅ a Beállításokban megjelenik a **Profil** csoport, ahol a név **bármikor megváltoztatható**;
- ✅ ha nincs internet (vagy nem fut a helyi Supabase), legfeljebb kb. 10 másodperc múlva **hibaképernyő** jön újrapróbálással, és a meglévő fiók **soha nem vész el**;
- ✅ a szerveradatokat a **TanStack Query** kezeli (az első valódi lekérdezés: a saját profil), a szolgáltatásokat pedig egy **ServiceProvider** köti össze. Így minden képernyő **valódi szerver nélkül is tesztelhető**;
- ✅ **75 új automatikus teszt** (összesen 181).

**Miért most?** A 6. feladat elkészítette az adatbázist és a jogosultságokat. Most kapcsoljuk össze az appal: ettől kezdve minden funkció (hostlista, chat, csoportok) egy bejelentkezett felhasználó nevében dolgozik. Az itt lerakott minta (interfész → Supabase megvalósítás → hook → képernyő, és mellette az „ál” változat a tesztekhez) minden későbbi feature-ben ugyanígy ismétlődik.

> 💬 **A meghozott döntések** (az [ARCHITECTURE.md](../ARCHITECTURE.md)-be is bekerültek):
>
> - **A fiók csak a „Kezdjük” gombra jön létre**, nem már az első indításkor. Az összevetés a [3. fejezetben](#mikor-jöjjön-létre-a-fiók) van.
> - **Visszaélés ellen most az IP-címenkénti korlát véd** (óránként 30 új fiók egy címről). A láthatatlan CAPTCHA a nyilvános indulás előtt jön (29. feladat), az elhagyott fiókok törlése a 24. feladatban. Az összevetés a [3. fejezetben](#visszaélés-elleni-védelem-a-három-lehetőség) van.
> - **Hálózati hibánál soha nem nyitunk új fiókot.** Az anonim felhasználónak nincs jelszava: egy tévedésből nyitott új fiókkal minden beszélgetése elveszne.
> - **A képernyőket az Expo Router `Stack.Protected` védi**: név nélkül csak az onboarding és a Beállítások érhető el.
> - **A nevekben csak latin betű lehet** (ékezetekkel együtt). Az adatbázis a 16. feladatban szigorodik ugyanerre.

---

## 2. Előfeltételek

- A **6. feladat kész**, be van olvasztva a `main`-be, és a felhős `aura-dev` projektbe is feltöltötted (az `npx supabase migration list --remote` mindhárom migrációt mutatja).
- `npm run validate` a `main` ágon zöld: **`Tests: 106 passed`** (19 tesztfájl).
- A **Docker Desktop** fut, és a helyi Supabase elindul: `npm run supabase:start`.
- A telefonodon ott az **Expo Go**, és ugyanazon a Wi-Fi-n van, mint a géped (mint az 5. feladatban).

Új npm csomag: **`@tanstack/react-query`** (a 3. lépésben telepíted).

> 💡 **Két részletben is megcsinálhatod.** Az 1–6. lépés az „alap”: szolgáltatások, munkamenet, profil, csupa teszttel ellenőrizve. A 7–12. lépés a képernyő, a kipróbálás a telefonon és a beolvasztás. A 6. lépés végén (commit után) nyugodtan abbahagyhatod.

---

## 3. Háttértudás (röviden)

| Fogalom                           | Magyarázat                                                                                                                                                                                                 |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Anonim belépés**                | A Supabase e-mail és jelszó nélkül hoz létre egy valódi felhasználót (`auth.users`, `is_anonymous = true`). A telefon egy munkamenetet kap, és az adatbázis szemében `authenticated` szerepkörrel dolgozik |
| **Munkamenet visszaállítása**     | Induláskor a Supabase kliens betölti a telefonra mentett (titkosított) munkamenetet. Ha a belépőjegy (1 óráig érvényes) lejárt, a szervertől újat kér                                                      |
| **`onAuthStateChange`**           | A Supabase kliens szól, ha valaki be- vagy kilépett, vagy megújult a belépőjegye. Erre iratkozik fel a `SessionProvider`                                                                                   |
| **TanStack Query**                | Könyvtár a szerverről jövő adatokhoz. A `useQuery` lekér (és gyorsítótárba tesz), a `useMutation` módosít. Jelzi a töltést és a hibát, és hálózati hibánál újrapróbálja                                    |
| **Lekérdezés kulcsa (query key)** | Az adat „neve” a gyorsítótárban, pl. `['profile', '<felhasználó azonosító>']`. Ugyanazzal a kulccsal két képernyő is ugyanazt az adatot kapja, de csak egyszer kérjük le                                   |
| **Érvénytelenítés (invalidate)**  | „Ez az adat már elavult, kérd le újra.” Névváltoztatás után így frissül mindenhol a név                                                                                                                    |
| **Dependency Injection (DI)**     | A hookok nem maguk hozzák létre a Supabase-t használó objektumokat, hanem **kívülről kapják** (`useServices()`). Az app a valódit adja, a teszt egy memóriában működő „ál” változatot                      |
| **Interfész (domain)**            | A „szerződés”: milyen műveletek vannak (pl. `signInAnonymously()`), de nem mondja meg, hogyan. Ettől függ az app, nem a Supabase-től                                                                       |
| **Kapuőr (`useAppGate`)**         | Egyetlen hook, ami a munkamenet és a profil alapján eldönti, mit mutasson az app: splash, hibaképernyő, onboarding vagy maga az app                                                                        |
| **`Stack.Protected`**             | Expo Router elem: a benne lévő képernyők csak akkor érhetők el, ha a `guard` igaz. Ha hamissá válik, az Expo Router magától továbblép                                                                      |
| **Splash (indítóképernyő)**       | Az ikon a háttérrel, amíg az app betölt. Most addig marad, amíg ki nem derül, mit kell mutatni (így nem villan fel az onboarding annak, aki már be van jelentkezve)                                        |
| **Rate limit**                    | Korlát: egy IP-címről óránként legfeljebb 30 anonim fiók hozható létre. Túllépéskor a szerver 429-es hibát ad                                                                                              |
| **NFC normalizálás**              | Az „ő” betű kétféleképpen is tárolható (egy jelként, vagy „o” + ékezet). Az NFC mindig az egyjeles alakot adja, így két ránézésre azonos név tényleg azonos                                                |

### Hogyan áll össze?

**Az app indulása.** A kapuőr (`useAppGate`) ezt a döntési fát járja be. Amíg „töltődik”, a splash látszik:

```mermaid
flowchart TD
  S["Az app indul<br/>(splash látszik)"] --> R{"Van mentett<br/>munkamenet?"}
  R -- nincs --> O["Onboarding"]
  R -- "van, de nem érjük el a szervert<br/>(legfeljebb 5 mp-et várunk)" --> E["Hibaképernyő<br/>„Újrapróbálás”"]
  R -- van --> P{"A profil<br/>a szerverről"}
  P -- "nincs ilyen profil<br/>(pl. db reset után)" --> X["Kijelentkezés"] --> O
  P -- "nem tölthető be" --> E
  P -- "még nincs neve" --> O
  P -- "van neve" --> H["Kezdőképernyő"]
  E -- "Újrapróbálás" --> R
```

**A „Kezdjük” gomb.** Ekkor jön létre a fiók, és a 6. feladat triggere azonnal elkészíti a profilt:

```mermaid
sequenceDiagram
  autonumber
  actor U as Felhasználó
  participant A as App
  participant AU as Supabase Auth
  participant DB as Postgres
  U->>A: „Kezdjük” (név: Csendes Bagoly)
  A->>A: a név ellenőrzése (3–24 karakter, betűk)
  A->>AU: signInAnonymously()
  AU->>DB: új sor az auth.users táblában
  DB->>DB: trigger: profil (role = anonymous)
  AU-->>A: munkamenet (titkosítva a telefonra)
  A->>DB: rpc update_display_name
  DB-->>A: „Csendes Bagoly” (vagy: display_name_taken)
  A->>DB: a profil újra lekérése
  A->>A: kapuőr: ready → az Expo Router a kezdőképernyőre lép
```

**Ki kitől függ?** A képernyők és a hookok csak az **interfészeket** ismerik. Hogy mögöttük a Supabase vagy egy tesztbeli „ál” változat dolgozik, azt egyetlen helyen döntjük el:

```mermaid
flowchart LR
  UI["Képernyők<br/>OnboardingScreen, SettingsScreen …"] --> HK["Hookok<br/>useSession, useMyProfile,<br/>useCompleteOnboarding"]
  HK -->|"useServices()"| IF["Interfészek (domain)<br/>AuthService, ProfileRepository"]
  SB["Supabase megvalósítás (data)<br/>createSupabaseAuthService …"] -. megvalósítja .-> IF
  FK["Ál változat (tesztek)<br/>createFakeServices"] -. megvalósítja .-> IF
  ROOT["src/app/_layout.tsx"] -->|"a Supabase-t adja"| HK
  TST["renderWithProviders"] -->|"az ál változatot adja"| HK
```

### Mikor jöjjön létre a fiók?

| Lehetőség                   | Előny                                                                                                                                | Hátrány                                                                                                              |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| Az első indításkor, azonnal | Egyszerűbb: mindig van munkamenet                                                                                                    | Aki csak belenéz és törli az appot, annak üres fiókja marad a szerveren. A staff belépés is fölösleges fiókot hagyna |
| **A „Kezdjük” gombra ✅**   | Csak az kap fiókot, aki tényleg használni akarja. A Beállítások (és a 8. feladatban a rejtett staff belépés) fiók nélkül is elérhető | Két lépés (fiók, majd név), és kezelni kell, ha a második nem sikerül. Ezt a kapuőr megoldja                         |

### Visszaélés elleni védelem: a három lehetőség

Az anonim belépéshez nem kell semmi, ezért egy rosszindulatú program percenként ezer fiókot is nyithatna, és teleírhatná az adatbázist. A Supabase ezért azt ajánlja, hogy legyen korlát, és legyen CAPTCHA.

| Lehetőség                                                                         | Előny                                                              | Hátrány                                                                                                                                                     |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A) IP-korlát most, CAPTCHA a nyilvános indulás előtt ✅**                       | Nulla munka (a Supabase alapból tudja), nem lassítja a fejlesztést | Egy elszánt támadót nem állít meg teljesen. Mobilhálózaton sokan osztoznak egy IP-címen, ezért nagy forgalomnál a korlát valódi felhasználókat is megfoghat |
| B) Láthatatlan CAPTCHA (Cloudflare Turnstile) már most                            | Erős védelem a botok ellen                                         | +3–4 óra (WebView, Cloudflare fiók, titkos kulcs a Supabase-ben), és amíg az app nem nyilvános, nincs mit védeni                                            |
| C) Eszköz-hitelesítés (Play Integrity / App Attest) egy Edge Functionön keresztül | A legerősebb: csak a valódi, módosítatlan app nyithat fiókot       | Sok munka, dev build kell hozzá (17. feladat), és platformonként másképp működik                                                                            |

**Döntés: A.** A CAPTCHA a 29. feladatba (biztonság, moderáció) került, az elhagyott, név nélküli fiókok automatikus törlése a 24. feladatba (ott jön az időzített takarítás). Ha valamelyik már most kellene, szólj.

### Nyolc tudnivaló, ami nem magától értetődő

1. **Offline a Supabase „nincs munkamenet”-et mond, pedig van.** Ha a belépőjegy lejárt (az utolsó használat óta több mint egy óra telt el), és nincs internet, a `getSession()` `null`-t ad, de a munkamenetet megtartja a telefonon. Ha erre új fiókot nyitnánk, a régi (és vele minden beszélgetés) elveszne. Ezért van egy negyedik állapot: **`unreachable`** (nem elérhető), és ilyenkor hibaképernyő jön, nem onboarding.
2. **Offline a Supabase kb. 25 másodpercig próbálkozik.** Ennyi ideig látszana a splash. Ezért legfeljebb **5 másodpercet** várunk, utána jön a hibaképernyő. A Supabase közben a háttérben tovább próbálkozik, és amint visszajön a kapcsolat, az app **magától továbblép**.
3. **Az „Újrapróbálás” egy percig hatástalannak tűnhet.** Egy sikertelen megújítás után a Supabase kliens egy percig nem próbálja újra (hogy ne terhelje a szervert). Utána az újrapróbálás működik, vagy az app magától továbblép.
4. **A helyi Supabase nem korlátozza az anonim belépést.** A beállításban ott a 30, de a helyi szerver nem érvényesíti (a felhőben igen). Ne próbáld kiváltani: a 429-es hiba kezelését unit teszt ellenőrzi.
5. **A `db reset` után a telefonon „árva” munkamenet marad.** A szerver már nem ismeri a fiókot. A kapuőr ezt felismeri (a profil nem létezik), kijelentkezik, és az onboarding jön. Fejlesztés közben ez gyakran előfordul, és így rendben van.
6. **Az adatbázis ma még elfogad cirill betűt is.** A „Аura” (cirill „А”-val) ránézésre „Aura”. Az app ezért csak latin betűs nevet enged; az adatbázis a 16. feladatban szigorodik, mielőtt az anonim felhasználók egymás nevét is látnák.
7. **A `Stack.Protected` csak a felületet rendezi.** Aki módosított appal próbálkozik, az adatbázisnál akad el (RLS, 6. feladat). A navigáció védelme kényelmi funkció, nem biztonsági.
8. **Egy kérés percekig is „lóghat”.** A React Native `fetch`-ének nincs időkorlátja. Ha a szerver nem válaszol, hanem csak hallgat, a telefon percekig vár. Ez fejlesztés közben könnyen előfordul: ha a géped Wi-Fi-je „nyilvános” hálózat, és leállítod a helyi Supabase-t, a Windows tűzfal szó nélkül eldobja a telefon kéréseit. Ezért minden Supabase-kérés legfeljebb **10 másodpercig** várhat (`fetchWithTimeout.ts`), utána hálózati hibának számít, és jön a hibaképernyő.

---

## 4. Lépésről lépésre

> 💡 Minden parancsot a **VS Code termináljában** futtass, az `Aura` mappában. A fájlok teljes tartalma az [5. fejezetben](#5-fájlok-részletezése) van. Mindig **másold be az egészet**, ne gépeld újra. A módosított fájloknál is a teljes új tartalmat másold be (az egész régit cseréld le).

### 1. lépés – Új ág és a feladatleírás

```powershell
git switch main
git pull
git switch -c feature/auth-anonymous
git add docs
git commit -m "docs: add task 07 anonymous auth and record auth decisions"
```

Az első commit ezt a feladatleírást és az `ARCHITECTURE.md` változásait menti: három új döntés (a fiók létrehozása, a visszaélés elleni védelem, a navigáció védelme), a felhasználónév szabálya az adatmodellben, egy új pont a biztonsági fejezetben, az ütemterv kiegészítése (7., 8., 16., 24. és 29. feladat), négy új kockázat és hét új szó a szójegyzékben.

### 2. lépés – Az anonim belépés bekapcsolása helyben

1. Nyisd meg a `supabase/config.jsonc`-t, és keresd meg (Ctrl+F) az `enable_anonymous_sign_ins` sort. Írd át a [módosítás](#supabaseconfigjsonc-módosítás) szerint: `false` helyett `true`, fölé a két megjegyzéssorral. Az `anonymous_users` sornál nem kell semmit változtatni, csak nézd meg: ott a `30`.
2. A Supabase a beállításokat csak induláskor olvassa be, ezért indítsd újra:

   ```powershell
   npm run supabase:stop
   npm run supabase:start
   ```

   Az adatok megmaradnak (a `stop` nem törli őket).

```powershell
git add supabase/config.jsonc
git commit -m "chore: enable anonymous sign-ins in local supabase"
```

**Egy kis rendrakás.** A 6. feladatban véletlenül bekerült a gitbe egy üres Studio-jegyzet (`supabase/snippets/Untitled query 181.sql`): a Studio SQL Editora ide menti a lekérdezéseket. Ezek személyes jegyzetek, nem a projekt részei. Töröld a gitből, és vedd fel a mappát a [`supabase/.gitignore`](#supabasegitignore)-ba (a fájl végére három sor):

```powershell
git rm "supabase/snippets/Untitled query 181.sql"
git add supabase/.gitignore
git commit -m "chore: stop tracking supabase studio snippets"
```

### 3. lépés – TanStack Query, szolgáltatások és hibafordítás

1. Telepítsd a TanStack Queryt:

   ```powershell
   npx expo install @tanstack/react-query
   ```

   A `package.json`-ban megjelenik: `"@tanstack/react-query": "^5.108.4"` (vagy egy újabb 5.x).

2. Hozd létre, illetve cseréld le ezeket a fájlokat ([5. fejezet](#5-fájlok-részletezése)):
   - `src/core/errors/AppError.ts` (módosítás: új hibakód, `RATE_LIMITED`)
   - `src/core/di/ServiceProvider.tsx`
   - `src/core/query/queryClient.ts`
   - `src/core/query/queryClient.test.ts`
   - `src/core/query/QueryProvider.tsx`
   - `src/infrastructure/supabase/errors.ts`
   - `src/infrastructure/supabase/errors.test.ts`
   - `src/infrastructure/supabase/fetchWithTimeout.ts`
   - `src/infrastructure/supabase/fetchWithTimeout.test.ts`
   - `src/infrastructure/supabase/client.ts` (módosítás: időkorlát minden kérésre)

3. Futtasd a teszteket:

   ```powershell
   npm test
   ```

   Elvárt: **`Test Suites: 22 passed`**, **`Tests: 118 passed`**.

```powershell
git add package.json package-lock.json src/core
git commit -m "chore: add tanstack query and dependency injection"
git add src/infrastructure
git commit -m "feat: translate supabase errors and time out stalled requests"
```

> **Mi történt?** A `ServiceProvider` lesz az a „konnektor”, amin keresztül a hookok a szolgáltatásokat kapják. Most még üres: a következő lépésekben a feature-ök maguk veszik fel bele a sajátjukat. A `QueryProvider` a TanStack Queryt kapcsolja be. Az `errors.ts` pedig a Supabase sokféle hibáját az app egyetlen hibatípusára (`AppError`) fordítja, így a felületnek csak néhány esetet kell ismernie: nincs internet, túl sok próbálkozás, egyéb. A `fetchWithTimeout.ts` gondoskodik róla, hogy egy nem válaszoló szerver se tartsa percekig várakozásban az appot.

### 4. lépés – A név szabályai és a véletlen álnév

Hozd létre a `src/features/profile/domain/` mappában:

- `Profile.ts`
- `displayName.ts` és `displayName.test.ts`
- `aliasWords.ts`
- `alias.ts` és `alias.test.ts`

```powershell
npm test
```

Elvárt: **`Test Suites: 24 passed`**, **`Tests: 146 passed`**.

Az `alias.test.ts` egyik tesztje **mind a 2700 álnevet** (3 nyelv × 900 párosítás), számmal és szám nélkül is, átengedi a név szabályain. Így az onboarding soha nem ajánlhat fel olyan nevet, amit a szerver elutasítana.

```powershell
git add src/features/profile
git commit -m "feat: add display name rules and random aliases"
```

### 5. lépés – A munkamenet

Hozd létre, illetve cseréld le:

- `src/features/auth/domain/AuthService.ts`
- `src/features/auth/data/supabaseAuthService.ts` és `supabaseAuthService.test.ts`
- `src/features/auth/application/SessionProvider.tsx` és `SessionProvider.test.tsx`
- `src/test-utils/fakeServices.ts`
- `src/test-utils/renderWithProviders.tsx` (módosítás)

```powershell
npm test
```

Elvárt: **`Test Suites: 26 passed`**, **`Tests: 155 passed`**. A régi tesztek (pl. a Beállítások) is zöldek maradnak: a `renderWithProviders` mostantól az új providereket is beköti, egy üres „ál” szerverrel.

A `supabaseAuthService.test.ts` a feladat legfontosabb tesztje: azt ellenőrzi, hogy hálózati hibánál (és ha 5 másodperc alatt nincs válasz) az eredmény **`unreachable`**, és nem `signedOut`. Ezen múlik, hogy egy offline indítás ne nyisson új fiókot.

```powershell
git add src/features/auth src/test-utils
git commit -m "feat: restore and track the auth session"
```

### 6. lépés – A profil lekérése és a névváltoztatás

Hozd létre:

- `src/features/profile/data/supabaseProfileRepository.ts` és `supabaseProfileRepository.test.ts`
- `src/features/profile/application/profileQueries.ts`

```powershell
npm test
```

Elvárt: **`Test Suites: 27 passed`**, **`Tests: 162 passed`**.

```powershell
git add src/features/profile
git commit -m "feat: load and update the profile"
```

> ☕ **Jó megállóhely.** Az „alap” kész és tesztelt. Innen a képernyők jönnek.

### 7. lépés – Névválasztó és névváltoztatás a Beállításokban

1. Cseréld le a három fordítási fájlt (az összes új szöveg most kerül be, az onboardingé is):
   - `src/shared/i18n/locales/hu.ts`
   - `src/shared/i18n/locales/en.ts`
   - `src/shared/i18n/locales/de.ts`
2. Hozd létre, illetve cseréld le:
   - `src/features/profile/ui/DisplayNameForm.tsx`
   - `src/features/profile/ui/ChangeDisplayNameScreen.tsx` és `ChangeDisplayNameScreen.test.tsx`
   - `src/features/settings/ui/SettingsScreen.tsx` és `SettingsScreen.test.tsx` (módosítás)
   - `src/app/settings/index.tsx` (módosítás)
   - `src/app/settings/display-name.tsx` (új útvonal)
3. Új útvonal van (`/settings/display-name`), ezért frissítsd a típusos útvonalakat: indítsd el az `npx expo start`-ot, várd meg a QR-kódot, majd állítsd le (**Ctrl+C**). Utána:

   ```powershell
   npm run typecheck
   npm test
   ```

   A `typecheck` hiba nélkül fut le. Teszt: **`Test Suites: 28 passed`**, **`Tests: 166 passed`**.

```powershell
git add src
git commit -m "feat: change display name from settings"
```

> A telefonon ebből még semmi nem látszik: a Profil csoport csak bejelentkezve jelenik meg, a belépés pedig a következő lépésben jön.

### 8. lépés – Onboarding és a kapuőr

Hozd létre, illetve cseréld le:

- `src/features/onboarding/application/useCompleteOnboarding.ts`
- `src/features/onboarding/application/useAppGate.ts` és `useAppGate.test.tsx`
- `src/features/onboarding/ui/OnboardingScreen.tsx` és `OnboardingScreen.test.tsx`
- `src/features/onboarding/ui/StartupErrorScreen.tsx`
- `src/app/_layout.tsx` (módosítás)
- `src/app/onboarding.tsx` (új útvonal)
- `src/app/index.tsx` (módosítás)
- `src/__tests__/HomeScreen.test.tsx` (módosítás)

```powershell
npm run typecheck
npm test
```

Elvárt: **`Test Suites: 30 passed`**, **`Tests: 181 passed`**.

```powershell
git add src
git commit -m "feat: add onboarding with anonymous sign-in"
```

### 9. lépés – Kipróbálás a telefonon

A helyi Supabase fusson (`npm run supabase:status`). Indítsd el az appot, és nyisd meg az Expo Góban:

```powershell
npx expo start
```

**a) Az első indítás.** Az onboarding jelenik meg: „Aura”, a bemutatkozás, és a mezőben egy véletlen álnév. Nyomd meg néhányszor a **🎲 Másik név** gombot. Nyisd meg a **Beállításokat** (alul): a nyelv és a téma már most állítható, a Profil csoport viszont még nem látszik. Ha angolra váltasz, és visszalépsz, a 🎲 már angol neveket ad.

**b) A „Kezdjük”.** Nyomd meg. Egy pillanatig pörög a gomb, majd a kezdőképernyő köszönt: **„Szia, Csendes Bagoly!”** (a te álneveddel).

**Nézd meg a Studióban** (`http://127.0.0.1:54323`), az **SQL Editorban**:

```sql
select u.is_anonymous, p.role, p.display_name, u.created_at
from auth.users u
join public.profiles p on p.id = u.id
order by u.created_at desc;
```

Az első sor a tiéd: `is_anonymous = true`, `role = anonymous`, és a választott név. A profilt a 6. feladat triggere hozta létre, a nevet az `update_display_name` függvény mentette. Ez egyben az [ARCHITECTURE.md kockázatai](../ARCHITECTURE.md#14-kockázatok) közül a „Trigger az `auth.users` táblán” élő próbája.

**c) Újraindítás.** A Metro terminálban nyomd meg az `r`-t (újratöltés). Rövid töltés után **egyből a kezdőképernyő** jön, onboarding nélkül: a munkamenet a telefonon maradt (titkosítva).

**d) Névváltoztatás.** Beállítások → **Profil** → koppints a nevedre → írj be egy újat → **Mentés**. Az app visszalép, és a kezdőképernyő már az új nevet mutatja.

**e) Foglalt név.** Hozz létre a Studióban egy „másik felhasználót” egy foglalt névvel (a két utasítást egyszerre futtathatod):

```sql
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000aa');
update public.profiles set display_name = 'Teszt Róka' where id = '00000000-0000-0000-0000-0000000000aa';
```

Az appban próbáld a nevedet `teszt róka`-ra változtatni (kisbetűvel). Hibaüzenet: _„Ezt a nevet már valaki használja. Próbálj egy másikat.”_ A kis- és nagybetű nem számít, ezt az adatbázis `citext` típusa biztosítja.

**f) Nincs kapcsolat.** Állítsd le a Supabase-t, és töltsd újra az appot (`r`):

```powershell
npm run supabase:stop
```

Legfeljebb kb. 10 másodperc múlva a **„Nincs kapcsolat”** képernyő jön, és **nem** az onboarding: a fiókod megmaradt. (Addig a splash látszik. Ha a gép tűzfala visszautasítja a kérést, gyorsabb; ha csak eldobja, az időkorlát dönt, lásd a [8. tudnivalót](#nyolc-tudnivaló-ami-nem-magától-értetődő).) Indítsd el újra a Supabase-t (`npm run supabase:start`), és nyomd meg az **Újrapróbálás**-t: a kezdőképernyő jön. Az újrapróbálás alatt végig ez a képernyő látszik (a gombon pörög a jelző). (Ha elsőre nem sikerül, várj egy percet, és nyomd meg újra; lásd a [3. tudnivalót](#nyolc-tudnivaló-ami-nem-magától-értetődő).)

> Ilyenkor a Metro terminálban és a telefonon sárga figyelmeztetések jelenhetnek meg (`AuthRetryableFetchError`): ezeket a Supabase kliens írja ki. Fejlesztés közben rendben van, éles appban nem látszanak.

**g) `db reset` után.** A helyi adatbázis újraépítése az összes fiókot törli:

```powershell
npx supabase db reset
```

Várd meg a végét, majd töltsd újra az appot (`r`). Az **onboarding** jön: a kapuőr felismerte, hogy a fiók már nem létezik, és kijelentkezett. (A „Teszt Róka” is eltűnt.)

### 10. lépés – A mappák leírása

Cseréld le:

- `src/core/README.md`
- `src/features/README.md`
- `src/infrastructure/README.md`
- `supabase/README.md`

```powershell
git add src supabase/README.md
git commit -m "docs: describe auth, profile and onboarding features"
```

### 11. lépés – Végső ellenőrzés és beolvasztás

```powershell
npm run validate
```

Elvárt: típusellenőrzés, lint és formázás hiba nélkül, a végén **`Test Suites: 30 passed, 30 total`** és **`Tests: 181 passed, 181 total`**.

```powershell
git push -u origin feature/auth-anonymous
```

A GitHubon nyiss Pull Requestet (**Compare & pull request**), várd meg, hogy **mindkét** ellenőrzés zöld legyen (`validate` és `database`), majd **Merge pull request**. Utána helyben:

```powershell
git switch main
git pull
git branch -d feature/auth-anonymous
```

### 12. lépés – A felhős projekt

Ebben a feladatban **nincs új migráció**, így `db push` sem kell. Egy beállítást viszont a felhőben is át kell állítani, mert a `config.jsonc` csak a helyi Supabase-re hat.

1. Nyisd meg a Supabase Dashboardon az `aura-dev` projektet.
2. **Authentication → Sign In / Providers**. Kapcsold be: **Allow anonymous sign-ins**, majd **Save changes**.
3. **Authentication → Rate Limits**: nézd meg, hogy a névtelen (_anonymous_) belépések korlátja óránként **30**. Ha más, állítsd 30-ra, és mentsd.

> 🧪 **Nem kötelező: próba a felhővel.** A `.env.local`-ban írd át ideiglenesen a két Supabase-értéket a felhős projektére (Dashboard → **Connect**), majd indítsd az appot `npx expo start --clear`-rel. Az onboarding után a Dashboard **Authentication → Users** listájában megjelenik az anonim felhasználó. Utána állítsd vissza a `.env.local`-t a helyi értékekre, és indítsd újra a Metrót `--clear`-rel.

---

## 5. Fájlok részletezése

### A projekt szerkezete a feladat végén

```text
src/
├── app/
│   ├── _layout.tsx                  ← szolgáltatások, kapuőr, védett képernyők (módosult)
│   ├── index.tsx                    ← köszönés a nevén (módosult)
│   ├── onboarding.tsx               ← ÚJ
│   └── settings/
│       ├── index.tsx                ← (módosult)
│       └── display-name.tsx         ← ÚJ: névváltoztatás
├── core/
│   ├── di/ServiceProvider.tsx       ← ÚJ: a szolgáltatások „konnektora”
│   ├── errors/AppError.ts           ← új hibakód: RATE_LIMITED
│   └── query/                       ← ÚJ: TanStack Query
├── features/
│   ├── auth/                        ← ÚJ: munkamenet
│   │   ├── domain/AuthService.ts
│   │   ├── data/supabaseAuthService.ts (+ teszt)
│   │   └── application/SessionProvider.tsx (+ teszt)
│   ├── profile/                     ← ÚJ: profil, név, álnév
│   │   ├── domain/ (Profile, displayName, alias, aliasWords + tesztek)
│   │   ├── data/supabaseProfileRepository.ts (+ teszt)
│   │   ├── application/profileQueries.ts
│   │   └── ui/ (DisplayNameForm, ChangeDisplayNameScreen + teszt)
│   ├── onboarding/                  ← ÚJ: első indítás
│   │   ├── application/ (useAppGate + teszt, useCompleteOnboarding)
│   │   └── ui/ (OnboardingScreen + teszt, StartupErrorScreen)
│   └── settings/ui/SettingsScreen.tsx ← Profil csoport (módosult)
├── infrastructure/supabase/
│   ├── client.ts                    ← időkorlát minden kérésre (módosult)
│   ├── errors.ts                    ← ÚJ: Supabase-hibák → AppError
│   └── fetchWithTimeout.ts          ← ÚJ: legfeljebb 10 mp várakozás
└── test-utils/
    ├── fakeServices.ts              ← ÚJ: „ál” szerver a tesztekhez
    └── renderWithProviders.tsx      ← (módosult)
supabase/
├── config.jsonc                     ← anonim belépés be (módosult)
└── .gitignore                       ← snippets/ (módosult)
```

### `supabase/config.jsonc` módosítás

Csak ez a rész változik (az `auth` blokkban). Az `anonymous_users` (lejjebb, a `rate_limit` blokkban) marad `30`:

```jsonc
    // Allow/disallow anonymous sign-ins to your project.
    // Aura: az app anonim felhasználói így lépnek be (7. feladat). A felhős projektben a
    // Dashboardon kell bekapcsolni: Authentication → Sign In / Providers.
    "enable_anonymous_sign_ins": true,
```

### `supabase/.gitignore`

```gitignore
# Supabase
.branches
.temp

# dotenvx
.env.keys
.env.local
.env.*.local

# A Studio SQL Editorának mentett lekérdezései: személyes jegyzetek, nem a projekt része.
# Az adatbázis szerkezete csak migrációval változik (migrations/).
snippets/
```

### `src/core/errors/AppError.ts`

Egyetlen új hibakód: **`RATE_LIMITED`** (túl sok próbálkozás). A felületnek erre másképp kell reagálnia, mint egy hálózati hibára („várj egy kicsit”), ezért kapott saját kódot.

```ts
/**
 * Az alkalmazásban előforduló hibák kategóriái.
 * Új kategóriát csak akkor vegyél fel, ha a felületnek másképp kell reagálnia rá.
 */
export type AppErrorCode =
  | 'UNKNOWN'
  | 'CONFIG'
  | 'NETWORK'
  | 'RATE_LIMITED'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'VALIDATION';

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

### `src/core/di/ServiceProvider.tsx`

A szolgáltatások „konnektora”. A `Services` itt **üres**, mert a `core` nem ismerheti a feature-öket (lásd `src/core/README.md`). Minden feature a saját interfésze mellett **bővíti** ezt a típust (`declare module …`), ugyanúgy, ahogy a 3. feladatban az `i18next.d.ts` bővítette az i18next típusait. Az eredmény: a `useServices()` a TypeScript számára pontosan tudja, milyen szolgáltatások vannak, a `core` mégsem függ a feature-öktől.

> Az `eslint-disable-next-line` sor kell: az ESLint alapból figyelmeztet az üres interfészre, mert legtöbbször elírás. Itt szándékos.

```tsx
import { createContext, type ReactNode, useContext } from 'react';

/**
 * Az app szolgáltatásai (repository-k, service-ek) egy helyen: Dependency Injection.
 *
 * Itt üres, mert a `core` nem ismerheti a feature-öket. Minden feature a SAJÁT
 * szolgáltatását a domain interfésze mellett veszi fel ide, így:
 *
 * @example
 * declare module '@/core/di/ServiceProvider' {
 *   interface Services {
 *     auth: AuthService;
 *   }
 * }
 *
 * (Ugyanez a „típusbővítés” van az i18next.d.ts-ben is.) Hogy egy interfész mögött a
 * Supabase vagy egy tesztbeli „ál” változat dolgozik, azt a kompozíciós gyökér
 * (src/app/_layout.tsx), illetve a tesztekben a renderWithProviders dönti el.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- a feature-ök bővítik
export interface Services {}

const ServicesContext = createContext<Services | null>(null);

type ServiceProviderProps = {
  services: Services;
  children: ReactNode;
};

/** Az app gyökerébe kerül: innen éri el minden hook a szolgáltatásokat. */
export function ServiceProvider({ services, children }: ServiceProviderProps) {
  return <ServicesContext value={services}>{children}</ServicesContext>;
}

/**
 * Az app szolgáltatásai. Csak a feature-ök `application/` rétege használja (a hookokban),
 * a képernyők nem.
 */
export function useServices(): Services {
  const services = useContext(ServicesContext);
  if (!services) {
    throw new Error(
      'useServices(): hiányzik a ServiceProvider. Az appban a src/app/_layout.tsx, ' +
        'tesztben a renderWithProviders gondoskodik róla.',
    );
  }
  return services;
}
```

### `src/core/query/queryClient.ts`

A TanStack Query beállításai. Két fontos döntés:

- **`staleTime: 60_000`**: egy lekért adat egy percig „friss”, addig képernyőváltáskor nem kérjük le újra.
- **Újrapróbálás csak hálózati hibánál.** Alapból a TanStack Query minden hibát háromszor újrapróbálna. De egy „nincs jogod” vagy „nincs ilyen” hiba újrapróbálva is ugyanaz, és csak késlelteti a hibaüzenetet.

```ts
import { QueryClient } from '@tanstack/react-query';

import { AppError } from '@/core/errors/AppError';

/** Hálózati hiba után legfeljebb ennyiszer próbálunk újra egy lekérdezést. */
const MAX_RETRIES = 2;

/** Ennyi ideig (ms) „friss” egy lekért adat: addig nem kérjük le újra. */
const STALE_TIME_MS = 60_000;

/**
 * Érdemes-e újrapróbálni egy sikertelen lekérdezést? Csak hálózati hibánál: egy
 * jogosultsági vagy „nincs ilyen” hiba újrapróbálva is ugyanaz maradna.
 *
 * @param failureCount Hányszor próbáltuk már újra (az első hibánál 0).
 */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  return failureCount < MAX_RETRIES && error instanceof AppError && error.code === 'NETWORK';
}

/**
 * Az app TanStack Query kliense: a szerverről érkezett adatok gyorsítótára (cache).
 * Egy adatot több képernyő is használhat, mégis csak egyszer kérjük le.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: STALE_TIME_MS,
        retry: shouldRetry,
      },
      mutations: {
        // Egy módosítást (pl. névváltoztatás) soha nem ismétlünk meg magától
        retry: false,
      },
    },
  });
}
```

### `src/core/query/queryClient.test.ts`

```ts
import { AppError } from '@/core/errors/AppError';

import { shouldRetry } from './queryClient';

describe('shouldRetry', () => {
  const networkError = new AppError('NETWORK', 'Nincs internet');

  it('hálózati hibánál kétszer próbálja újra', () => {
    expect(shouldRetry(0, networkError)).toBe(true);
    expect(shouldRetry(1, networkError)).toBe(true);
    expect(shouldRetry(2, networkError)).toBe(false);
  });

  it('más hibánál nem próbálja újra: az újra is ugyanaz lenne', () => {
    expect(shouldRetry(0, new AppError('FORBIDDEN', 'Tiltott'))).toBe(false);
    expect(shouldRetry(0, new Error('Ismeretlen'))).toBe(false);
  });
});
```

### `src/core/query/QueryProvider.tsx`

A webböngészőben a TanStack Query magától frissít, amikor visszatérsz a fülre. Mobilon ezt az **AppState** jelzi (az app előtérbe került). Ez a pár sor köti össze a kettőt.

```tsx
import { focusManager, type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { type ReactNode, useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { createQueryClient } from './queryClient';

type QueryProviderProps = {
  children: ReactNode;
  /** Tesztben saját kliens adható át. Az appban magától jön létre */
  client?: QueryClient;
};

/**
 * A TanStack Query bekapcsolása az app számára (`useQuery`, `useMutation`).
 * Az app gyökerébe kerül (src/app/_layout.tsx).
 */
export function QueryProvider({ children, client }: QueryProviderProps) {
  // A kliens egyszer jön létre, és az újrarajzolások között is megmarad
  const [queryClient] = useState(() => client ?? createQueryClient());

  useEffect(() => {
    // Mobilon nincs „ablakfókusz”: azt, hogy az app előtérbe került, az AppState jelzi.
    // Ilyenkor a TanStack Query magától frissíti az elavult adatokat.
    if (Platform.OS === 'web') {
      return;
    }
    const subscription = AppState.addEventListener('change', (status) => {
      focusManager.setFocused(status === 'active');
    });
    return () => subscription.remove();
  }, []);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
```

### `src/infrastructure/supabase/errors.ts`

A Supabase kétféle hibát ad: az adat-API (táblák, RPC) az állapotkóddal (`status`) jelzi a bajt, a bejelentkezés (Auth) saját hibaosztályokkal. Ez a fájl mindkettőt **`AppError`**-rá alakítja, így a feature-öknek nem kell ismerniük a Supabase hibáit. A **0-s állapotkód** azt jelenti, hogy a kérés el sem jutott a szerverig (ezt a 6. feladat szerverén ki is próbáltuk).

```ts
import { isAuthApiError, isAuthRetryableFetchError } from '@supabase/supabase-js';

import { AppError } from '@/core/errors/AppError';

/** A Supabase adat-API (PostgREST) hibájának számunkra fontos része. */
export type PostgrestErrorLike = {
  message: string;
  code: string;
};

/**
 * A Supabase adat-API hibáját (`from(...)`, `rpc(...)`) AppError-rá alakítja a válasz
 * állapotkódja (HTTP status) alapján. A 0 azt jelenti: a kérés el sem jutott a szerverig
 * (nincs internet, vagy nem fut a szerver).
 */
export function fromPostgrestError(error: PostgrestErrorLike, status: number): AppError {
  switch (status) {
    case 0:
      return new AppError('NETWORK', error.message, error);
    case 401:
      return new AppError('UNAUTHORIZED', error.message, error);
    case 403:
      return new AppError('FORBIDDEN', error.message, error);
    case 404:
      return new AppError('NOT_FOUND', error.message, error);
    case 429:
      return new AppError('RATE_LIMITED', error.message, error);
    default:
      return new AppError('UNKNOWN', error.message, error);
  }
}

/** A Supabase Auth (bejelentkezés) hibáját AppError-rá alakítja. */
export function fromAuthError(error: unknown): AppError {
  // A kérés el sem jutott a szerverig
  if (isAuthRetryableFetchError(error)) {
    return new AppError('NETWORK', error.message, error);
  }
  if (isAuthApiError(error)) {
    // Túl sok kérés ugyanarról az IP-címről (pl. anonim belépésből óránként 30)
    if (error.status === 429) {
      return new AppError('RATE_LIMITED', error.message, error);
    }
    // Fejlesztői hiba: a Supabase-ben nincs bekapcsolva az anonim belépés
    if (error.code === 'anonymous_provider_disabled') {
      return new AppError(
        'CONFIG',
        'Az anonim belépés ki van kapcsolva. Helyben: supabase/config.jsonc → ' +
          'enable_anonymous_sign_ins, a felhőben: Dashboard → Authentication → Sign In / Providers.',
        error,
      );
    }
  }
  return AppError.from(error);
}
```

### `src/infrastructure/supabase/errors.test.ts`

```ts
import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js';

import { fromAuthError, fromPostgrestError } from './errors';

describe('fromPostgrestError', () => {
  const error = { message: 'valami', code: '' };

  it('0-s állapotkód: a kérés nem jutott el a szerverig', () => {
    expect(fromPostgrestError(error, 0).code).toBe('NETWORK');
  });

  it('az ismert állapotkódokat a megfelelő kategóriára fordítja', () => {
    expect(fromPostgrestError(error, 401).code).toBe('UNAUTHORIZED');
    expect(fromPostgrestError(error, 403).code).toBe('FORBIDDEN');
    expect(fromPostgrestError(error, 429).code).toBe('RATE_LIMITED');
    expect(fromPostgrestError(error, 500).code).toBe('UNKNOWN');
  });

  it('megőrzi az eredeti hibát a naplózáshoz', () => {
    expect(fromPostgrestError(error, 500).originalError).toBe(error);
  });
});

describe('fromAuthError', () => {
  it('hálózati hiba → NETWORK', () => {
    expect(fromAuthError(new AuthRetryableFetchError('fetch failed', 0)).code).toBe('NETWORK');
  });

  it('túl sok próbálkozás (429) → RATE_LIMITED', () => {
    const error = new AuthApiError('Request rate limit reached', 429, 'over_request_rate_limit');
    expect(fromAuthError(error).code).toBe('RATE_LIMITED');
  });

  it('kikapcsolt anonim belépés → CONFIG, a megoldás leírásával', () => {
    const error = new AuthApiError(
      'Anonymous sign-ins are disabled',
      422,
      'anonymous_provider_disabled',
    );
    const appError = fromAuthError(error);

    expect(appError.code).toBe('CONFIG');
    expect(appError.message).toContain('enable_anonymous_sign_ins');
  });

  it('minden más hiba → UNKNOWN', () => {
    expect(fromAuthError(new Error('???')).code).toBe('UNKNOWN');
  });
});
```

### `src/infrastructure/supabase/fetchWithTimeout.ts`

Egy „csomagolás” a `fetch` köré: ha `timeoutMs` alatt nem jön válasz, megszakítja a kérést (`AbortController`, mint az 5. feladat `healthCheck.ts`-ében). A megszakított kérést a Supabase ugyanúgy jelzi, mint bármelyik hálózati hibát (0-s állapotkód, illetve `AuthRetryableFetchError`), így a hibakezelésen nem kell változtatni. A [8. tudnivaló](#nyolc-tudnivaló-ami-nem-magától-értetődő) írja le, miért kell.

```ts
/**
 * Egy `fetch`, ami legfeljebb `timeoutMs` ezredmásodpercig vár a szerver válaszára,
 * utána megszakítja a kérést (ilyenkor hibát dob, mint bármelyik hálózati hibánál).
 *
 * Miért kell? A React Native `fetch`-ének nincs időkorlátja. Ha a szerver nem válaszol
 * (pl. a Windows tűzfal eldobja a kérést, vagy egy nyilvános Wi-Fi bejelentkezésre vár),
 * egy kérés percekig is lóghat. A Supabase ilyenkor 0-s állapotkódot (hálózati hiba) ad,
 * amit az app már kezel.
 *
 * ⚠️ Az időzítő a válasz fejlécéig számol. Nagy fájlok feltöltésénél (13. feladat) ez kevés
 * lehet: azokat majd külön, hosszabb időkorláttal küldjük.
 *
 * @param baseFetch Alapból a rendszer `fetch`-e; a teszt egy „ál” változatot ad át.
 */
export function createFetchWithTimeout(
  timeoutMs: number,
  baseFetch: typeof fetch = fetch,
): typeof fetch {
  return async (input, init) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    // Ha a hívó maga is megszakítaná a kérést (pl. a Supabase), azt is továbbadjuk
    const callerSignal = init?.signal;
    const abortFromCaller = () => controller.abort();
    if (callerSignal?.aborted) {
      controller.abort();
    }
    callerSignal?.addEventListener('abort', abortFromCaller);

    try {
      return await baseFetch(input, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
      callerSignal?.removeEventListener('abort', abortFromCaller);
    }
  };
}
```

### `src/infrastructure/supabase/fetchWithTimeout.test.ts`

```ts
import { createFetchWithTimeout } from './fetchWithTimeout';

/** Egy „ál” fetch, ami addig vár, amíg meg nem szakítják (mint egy nem válaszoló szerver). */
function hangingFetch() {
  return jest.fn(
    (_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new Error('Aborted')));
      }),
  );
}

describe('createFetchWithTimeout', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('időben érkező válasznál a választ adja vissza', async () => {
    const response = new Response('ok');
    const fetchWithTimeout = createFetchWithTimeout(
      10_000,
      jest.fn(async () => response),
    );

    await expect(fetchWithTimeout('http://example.test')).resolves.toBe(response);
  });

  it('ha a szerver nem válaszol, az időkorlát után megszakítja a kérést', async () => {
    const fetchWithTimeout = createFetchWithTimeout(10_000, hangingFetch());

    const result = fetchWithTimeout('http://example.test');
    const assertion = expect(result).rejects.toThrow('Aborted');
    await jest.advanceTimersByTimeAsync(10_000);

    await assertion;
  });

  it('a hívó saját megszakítását is továbbadja', async () => {
    const fetchWithTimeout = createFetchWithTimeout(10_000, hangingFetch());
    const caller = new AbortController();

    const result = fetchWithTimeout('http://example.test', { signal: caller.signal });
    caller.abort();

    await expect(result).rejects.toThrow('Aborted');
  });
});
```

### `src/infrastructure/supabase/client.ts`

Egyetlen új rész: a `global.fetch`. A Supabase kliens minden kérése (táblák, RPC, bejelentkezés) ezen megy át, így elég egy helyen beállítani az időkorlátot.

```ts
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import { secureSessionStorage } from '@/infrastructure/storage/secureSessionStorage';

import { supabaseConfig } from './config';
import type { Database } from './database.types';
import { createFetchWithTimeout } from './fetchWithTimeout';

/**
 * Legfeljebb ennyit (ms) várunk egy kérés válaszára. Utána hálózati hibának számít,
 * és az app hibaüzenetet mutat, ahelyett hogy percekig várna.
 */
const REQUEST_TIMEOUT_MS = 10_000;

/**
 * Az app egyetlen Supabase kliense.
 *
 * A `<Database>` a generált adatbázis-típusokat kapcsolja be: így a TypeScript ismeri a
 * táblákat és oszlopokat (`npm run db:types` frissíti őket).
 *
 * ⚠️ Képernyők és komponensek NE importálják közvetlenül – csak a feature-ök data rétege.
 */
export const supabase = createClient<Database>(supabaseConfig.url, supabaseConfig.publishableKey, {
  global: {
    // Minden kérés (adat, RPC, bejelentkezés) időkorláttal megy (lásd fetchWithTimeout.ts)
    fetch: createFetchWithTimeout(REQUEST_TIMEOUT_MS),
  },
  auth: {
    // A munkamenet titkosítva kerül a telefonra (lásd secureSessionStorage.ts)
    storage: secureSessionStorage,
    // A lejáró belépőjegyet (access token) magától megújítja
    autoRefreshToken: true,
    // Az app újraindítása után is bejelentkezve marad
    persistSession: true,
    // Mobilon nincs böngészősáv, amiből a munkamenetet ki kellene olvasni
    detectSessionInUrl: false,
  },
});

/**
 * A belépőjegy automatikus megújítása csak akkor fut, amikor az app előtérben van.
 * Háttérben fölösleges, és a telefon úgyis felfüggeszti az időzítőket.
 */
AppState.addEventListener('change', (state) => {
  if (state === 'active') {
    supabase.auth.startAutoRefresh();
  } else {
    supabase.auth.stopAutoRefresh();
  }
});
```

### `src/features/profile/domain/Profile.ts`

A profil az app nyelvén (`displayName`, nem `display_name`), és a `ProfileRepository` interfész. A fájl végén a feature felveszi a `ProfileRepository`-t a szolgáltatások közé.

```ts
/** Az app szerepkörei (az adatbázisban: `profiles.role`). */
export type UserRole = 'anonymous' | 'host' | 'admin';

/** Egy felhasználó profilja. */
export type Profile = {
  id: string;
  role: UserRole;
  /** A megjelenített név. `null`, amíg az onboardingon nem választott nevet. */
  displayName: string | null;
};

/** A profilok elérése. A megvalósítás a data rétegben van (supabaseProfileRepository.ts). */
export interface ProfileRepository {
  /** Egy felhasználó profilja. `null`, ha nincs ilyen (pl. a fiókot törölték). */
  getProfile(userId: string): Promise<Profile | null>;
  /**
   * Beállítja a bejelentkezett felhasználó nevét, és a mentett nevet adja vissza.
   * Elutasított névnél `DisplayNameError`-t, más hibánál `AppError`-t dob.
   */
  updateDisplayName(name: string): Promise<string>;
}

// A ProfileRepository felvétele az app szolgáltatásai közé (lásd core/di/ServiceProvider.tsx)
declare module '@/core/di/ServiceProvider' {
  interface Services {
    profiles: ProfileRepository;
  }
}
```

### `src/features/profile/domain/displayName.ts`

A név szabályai az appban. Ugyanazok, mint az adatbázisban (3–24 karakter, betűvel vagy számmal kezdődik és végződik), két kiegészítéssel:

- **Egységesítés:** a szóközsorozatból egy szóköz lesz, a szélekről eltűnnek, és az ékezetes betűk egyjeles alakot kapnak (NFC). A „␣␣Csendes␣␣␣Bagoly␣” így „Csendes Bagoly” lesz, nem hibaüzenet (az adatbázis a dupla szóközt elutasítaná).
- **Csak latin betű.** Az `À-ÖØ-öø-ÿĀ-ž` tartomány a latin ékezetes betűket fedi le: magyar (ő, ű), német (ä, ö, ü, ß), és a legtöbb európai nyelv. A `×` és a `÷` jel szándékosan maradt ki a tartományból.

A `DisplayNameError` a szerver elutasítását hordozza (`problem`: `invalid`, `reserved` vagy `taken`), így a felület tudja, melyik üzenetet mutassa.

```ts
import { AppError } from '@/core/errors/AppError';

/** A név hossza (karakterben). Ugyanez a szabály az adatbázisban is (6. feladat). */
export const DISPLAY_NAME_MIN_LENGTH = 3;
export const DISPLAY_NAME_MAX_LENGTH = 24;

/**
 * Betűvel vagy számmal kezdődik és végződik, közte szóköz, pont, kötőjel és aláhúzás is lehet.
 *
 * Betűnek az angol ábécét és a latin ékezetes betűket (á, ő, ű, ä, ß …) fogadjuk el.
 * Más írásrendszert szándékosan nem: a cirill „а” pont úgy néz ki, mint a latin „a”, így
 * valaki hivatalosnak tűnő nevet választhatna (pl. „Аura”). Az adatbázis ennél engedékenyebb,
 * ott a 16. feladatban szigorítunk.
 */
const DISPLAY_NAME_PATTERN =
  /^[A-Za-z0-9À-ÖØ-öø-ÿĀ-ž][A-Za-z0-9À-ÖØ-öø-ÿĀ-ž ._-]*[A-Za-z0-9À-ÖØ-öø-ÿĀ-ž]$/;

/**
 * Miért nem fogadható el egy név? Az első hármat az app ellenőrzi (azonnal, beküldés előtt),
 * a többit a szerver (`update_display_name`).
 */
export type DisplayNameProblem =
  'tooShort' | 'tooLong' | 'invalidCharacters' | 'invalid' | 'reserved' | 'taken';

export type DisplayNameCheck =
  { ok: true; name: string } | { ok: false; problem: DisplayNameProblem };

/**
 * Egységesíti a beírt nevet, mielőtt ellenőrizzük és elküldjük:
 * - NFC: egy ékezetes betű mindig ugyanúgy, egyetlen karakterként legyen tárolva
 *   (különben két, ránézésre azonos név „különbözne”);
 * - a szélein levágja a szóközöket, a belső szóközsorozatokat pedig egyetlen szóközre cseréli.
 */
export function normalizeDisplayName(raw: string): string {
  return raw.normalize('NFC').trim().replace(/\s+/g, ' ');
}

/** Ellenőrzi a nevet. Ha jó, az egységesített (elküldendő) alakját adja vissza. */
export function validateDisplayName(raw: string): DisplayNameCheck {
  const name = normalizeDisplayName(raw);
  // Karaktereket számolunk (a `name.length` bizonyos jeleket kettőnek számolna)
  const length = [...name].length;

  if (length < DISPLAY_NAME_MIN_LENGTH) {
    return { ok: false, problem: 'tooShort' };
  }
  if (length > DISPLAY_NAME_MAX_LENGTH) {
    return { ok: false, problem: 'tooLong' };
  }
  if (!DISPLAY_NAME_PATTERN.test(name)) {
    return { ok: false, problem: 'invalidCharacters' };
  }
  return { ok: true, name };
}

/** A szerver elutasította a nevet (formátum, foglalt név, vagy már valaki használja). */
export class DisplayNameError extends AppError {
  readonly problem: DisplayNameProblem;

  constructor(problem: DisplayNameProblem, originalError?: unknown) {
    super('VALIDATION', `display_name_${problem}`, originalError);
    this.name = 'DisplayNameError';
    this.problem = problem;
  }
}
```

### `src/features/profile/domain/displayName.test.ts`

```ts
import { normalizeDisplayName, validateDisplayName } from './displayName';

describe('normalizeDisplayName', () => {
  it('levágja a széleken lévő szóközöket, és a belső szóközsorozatot egy szóközre cseréli', () => {
    expect(normalizeDisplayName('  Csendes   Bagoly ')).toBe('Csendes Bagoly');
  });

  it('az ékezetes betűt egyetlen karakterré alakítja (NFC)', () => {
    // „O” + „kettős ékezet” jel: két karakter, ránézésre mégis „Ő”
    const decomposed = 'Őz';
    expect(normalizeDisplayName(decomposed)).toBe('Őz');
  });
});

describe('validateDisplayName', () => {
  it.each(['Csendes Bagoly', 'Ünnepi Őz 42', 'Straße', 'anna.kiss_1-2', 'abc', 'x'.repeat(24)])(
    'elfogadja: %s',
    (name) => {
      expect(validateDisplayName(name)).toEqual({ ok: true, name });
    },
  );

  it('az egységesített alakot adja vissza', () => {
    expect(validateDisplayName('  Csendes   Bagoly ')).toEqual({
      ok: true,
      name: 'Csendes Bagoly',
    });
  });

  it('túl rövid: 3 karakternél kevesebb (a szóközök nem számítanak)', () => {
    expect(validateDisplayName('ab')).toEqual({ ok: false, problem: 'tooShort' });
    expect(validateDisplayName('  a  ')).toEqual({ ok: false, problem: 'tooShort' });
  });

  it('túl hosszú: 24 karakternél több', () => {
    expect(validateDisplayName('x'.repeat(25))).toEqual({ ok: false, problem: 'tooLong' });
  });

  it.each([
    ['.anna', 'írásjellel kezdődik'],
    ['anna-', 'írásjellel végződik'],
    ['anna/kiss', 'nem megengedett jel'],
    ['Hi 😀 there', 'emoji'],
    ['Аura', 'cirill „А” betű (úgy néz ki, mint a latin „A”)'],
  ])('elutasítja: %s (%s)', (name) => {
    expect(validateDisplayName(name)).toEqual({ ok: false, problem: 'invalidCharacters' });
  });
});
```

### `src/features/profile/domain/aliasWords.ts`

Az álnevek szavai, nyelvenként 30 melléknév és 30 főnév. Ha szót cserélsz vagy újat veszel fel, az `alias.test.ts` szól, ha valamelyik párosítás nem lenne érvényes név.

```ts
import type { Language } from '@/shared/i18n';

/** Legalább egy elemű szólista (így a TypeScript tudja, hogy az első elem biztosan létezik). */
export type WordList = readonly [string, ...string[]];

export type AliasWords = {
  adjectives: WordList;
  nouns: WordList;
};

/**
 * A véletlen álnevek szavai nyelvenként: melléknév + főnév, pl. „Csendes Bagoly”.
 * Nyelvenként 30 × 30 = 900 párosítás.
 *
 * Szabályok új szó felvételéhez (az alias.test.ts ellenőrzi):
 * - barátságos, semleges szavak (állatok, természet), semmi bántó vagy kétértelmű;
 * - nagybetűvel kezdődik, csak betű (szóköz, szám, írásjel nélkül);
 * - a leghosszabb melléknév + szóköz + leghosszabb főnév legfeljebb 20 karakter,
 *   mert a végére még egy szám is kerülhet („… 42”), és a név legfeljebb 24 karakter.
 *
 * ⚠️ Németül a melléknév végződése a főnév nemétől függ (stiller Fuchs, stille Eule,
 * stilles Reh). Ezért a német lista CSAK nőnemű főneveket tartalmaz, a melléknevek
 * pedig a hozzájuk illő „-e” végű alakban vannak.
 *
 * (A `prettier-ignore` miatt a Prettier itt nem tördeli a szavakat soronként egyre.)
 */
// prettier-ignore
export const ALIAS_WORDS: Record<Language, AliasWords> = {
  hu: {
    adjectives: [
      'Csendes', 'Szelíd', 'Bátor', 'Vidám', 'Bölcs', 'Kedves', 'Nyugodt', 'Derűs', 'Fürge',
      'Hűséges', 'Ragyogó', 'Álmodozó', 'Kíváncsi', 'Türelmes', 'Merész', 'Halk', 'Lágy',
      'Meleg', 'Tiszta', 'Napsugaras', 'Ezüst', 'Arany', 'Csillogó', 'Barátságos', 'Békés',
      'Játékos', 'Figyelmes', 'Gondos', 'Szerény', 'Mosolygós',
    ],
    nouns: [
      'Bagoly', 'Róka', 'Mókus', 'Sün', 'Cinege', 'Rigó', 'Fecske', 'Szarvas', 'Delfin',
      'Vidra', 'Panda', 'Méhecske', 'Pillangó', 'Katica', 'Felhő', 'Hullám', 'Csillag', 'Hold',
      'Szellő', 'Patak', 'Fenyő', 'Tölgy', 'Levendula', 'Gyöngy', 'Toll', 'Sziget', 'Mező',
      'Hajnal', 'Kolibri', 'Bálna',
    ],
  },
  en: {
    adjectives: [
      'Quiet', 'Gentle', 'Brave', 'Cheerful', 'Wise', 'Kind', 'Calm', 'Bright', 'Swift',
      'Loyal', 'Curious', 'Patient', 'Bold', 'Soft', 'Warm', 'Clear', 'Dreamy', 'Sunny',
      'Silver', 'Golden', 'Shiny', 'Peaceful', 'Playful', 'Friendly', 'Mellow', 'Lucky', 'Cozy',
      'Humble', 'Merry', 'Steady',
    ],
    nouns: [
      'Owl', 'Fox', 'Squirrel', 'Hedgehog', 'Robin', 'Swallow', 'Deer', 'Dolphin', 'Otter',
      'Panda', 'Bee', 'Butterfly', 'Ladybug', 'Cloud', 'Wave', 'Star', 'Moon', 'Breeze',
      'Brook', 'Pine', 'Oak', 'Lavender', 'Pearl', 'Feather', 'Island', 'Meadow', 'Dawn',
      'Hummingbird', 'Whale', 'Sparrow',
    ],
  },
  de: {
    adjectives: [
      'Stille', 'Sanfte', 'Mutige', 'Fröhliche', 'Weise', 'Freundliche', 'Ruhige', 'Helle',
      'Flinke', 'Treue', 'Neugierige', 'Geduldige', 'Kühne', 'Leise', 'Warme', 'Klare',
      'Träumende', 'Sonnige', 'Silberne', 'Goldene', 'Glänzende', 'Friedliche', 'Verspielte',
      'Heitere', 'Muntere', 'Gütige', 'Kluge', 'Tapfere', 'Wache', 'Zarte',
    ],
    nouns: [
      'Eule', 'Katze', 'Biene', 'Möwe', 'Taube', 'Lerche', 'Meise', 'Amsel', 'Schwalbe',
      'Libelle', 'Hummel', 'Robbe', 'Gazelle', 'Wolke', 'Welle', 'Blume', 'Rose', 'Tulpe',
      'Linde', 'Birke', 'Eiche', 'Tanne', 'Quelle', 'Brise', 'Perle', 'Feder', 'Muschel',
      'Insel', 'Lilie', 'Sonne',
    ],
  },
};
```

### `src/features/profile/domain/alias.ts`

A `random` paraméter miatt a teszt **kiszámítható** eredményt kap: `() => 0` mindig a lista első szavait adja („Csendes Bagoly”), `() => 0.999` az utolsókat („Mosolygós Bálna”).

```ts
import type { Language } from '@/shared/i18n';

import { ALIAS_WORDS, type WordList } from './aliasWords';

/** Véletlenszám-forrás: 0 és 1 közötti számot ad (a 0-t igen, az 1-et nem). */
export type RandomSource = () => number;

export type AliasOptions = {
  /**
   * Kerüljön-e a végére egy kétjegyű szám („Csendes Bagoly 42”). Ha az álnév már foglalt,
   * így sokkal nagyobb eséllyel kapunk szabadot.
   */
  withNumber?: boolean;
  /** Alapból `Math.random`. A teszt rögzített értékeket ad át, így az eredmény kiszámítható. */
  random?: RandomSource;
};

/** Egy véletlen elem a listából. */
function pick(words: WordList, random: RandomSource): string {
  return words[Math.floor(random() * words.length)] ?? words[0];
}

/**
 * Véletlen álnév a megadott nyelven, pl. „Csendes Bagoly”, „Quiet Owl”, „Stille Eule”.
 * Az eredmény mindig megfelel a név szabályainak (lásd displayName.ts és alias.test.ts).
 */
export function generateAlias(
  language: Language,
  { withNumber = false, random = Math.random }: AliasOptions = {},
): string {
  const { adjectives, nouns } = ALIAS_WORDS[language];
  const alias = `${pick(adjectives, random)} ${pick(nouns, random)}`;
  if (!withNumber) {
    return alias;
  }
  // 10 és 99 között: mindig kétjegyű
  const number = 10 + Math.floor(random() * 90);
  return `${alias} ${number}`;
}
```

### `src/features/profile/domain/alias.test.ts`

```ts
import { SUPPORTED_LANGUAGES } from '@/shared/i18n';

import { generateAlias } from './alias';
import { ALIAS_WORDS } from './aliasWords';
import { validateDisplayName } from './displayName';

describe.each(SUPPORTED_LANGUAGES)('álnév szavak: %s', (language) => {
  const { adjectives, nouns } = ALIAS_WORDS[language];

  it('nincs ismétlődő szó', () => {
    expect(new Set(adjectives).size).toBe(adjectives.length);
    expect(new Set(nouns).size).toBe(nouns.length);
  });

  it('minden szó nagybetűvel kezdődik, és csak betűkből áll', () => {
    for (const word of [...adjectives, ...nouns]) {
      expect({ word, ok: /^\p{Lu}\p{Ll}+$/u.test(word) }).toEqual({ word, ok: true });
    }
  });

  it('MINDEN párosítás érvényes név, számmal a végén is', () => {
    // Így az onboarding soha nem ajánlhat fel olyan nevet, amit a szerver elutasítana
    for (const adjective of adjectives) {
      for (const noun of nouns) {
        for (const name of [`${adjective} ${noun}`, `${adjective} ${noun} 99`]) {
          expect({ name, check: validateDisplayName(name) }).toEqual({
            name,
            check: { ok: true, name },
          });
        }
      }
    }
  });
});

describe('generateAlias', () => {
  it('a véletlenszámok alapján választ szót', () => {
    expect(generateAlias('hu', { random: () => 0 })).toBe('Csendes Bagoly');
    expect(generateAlias('hu', { random: () => 0.999 })).toBe('Mosolygós Bálna');
  });

  it('a felület nyelvén ad nevet', () => {
    expect(generateAlias('en', { random: () => 0 })).toBe('Quiet Owl');
    expect(generateAlias('de', { random: () => 0 })).toBe('Stille Eule');
  });

  it('kérésre kétjegyű számot tesz a végére', () => {
    expect(generateAlias('hu', { withNumber: true, random: () => 0 })).toBe('Csendes Bagoly 10');
    expect(generateAlias('hu', { withNumber: true, random: () => 0.999 })).toBe(
      'Mosolygós Bálna 99',
    );
  });
});
```

### `src/features/auth/domain/AuthService.ts`

A bejelentkezés szerződése és a **négy állapot**. A `loading` csak induláskor van, az `unreachable` a [tudnivalók](#nyolc-tudnivaló-ami-nem-magától-értetődő) 1. pontjában leírt esetre.

```ts
/**
 * A bejelentkezés állapota:
 * - `loading`: induláskor, amíg a mentett munkamenetet betöltjük;
 * - `signedOut`: nincs munkamenet (első indítás, vagy kijelentkezett);
 * - `signedIn`: be van jelentkezve (az anonim felhasználó is!);
 * - `unreachable`: VAN mentett munkamenet, de most nem érjük el a szervert, ezért nem
 *   tudjuk megújítani. Ilyenkor TILOS új fiókot nyitni: a régi (és vele minden beszélgetés)
 *   elveszne. Az app hibaképernyőt mutat, és újrapróbálja.
 */
export type SessionState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'signedIn'; userId: string }
  | { status: 'unreachable' };

/** A betöltés eredménye: bármelyik állapot a `loading`-on kívül. */
export type RestoredSession = Exclude<SessionState, { status: 'loading' }>;

/**
 * A bejelentkezés „szerződése”. A domain nem tudja, hogy mögötte Supabase dolgozik:
 * a megvalósítás a data rétegben van (supabaseAuthService.ts), a tesztekben pedig egy
 * memóriában működő változat (test-utils/fakeServices.ts).
 */
export interface AuthService {
  /** Betölti a telefonra mentett munkamenetet (ha kell, megújítja). Soha nem dob hibát. */
  restoreSession(): Promise<RestoredSession>;
  /**
   * Szól, ha megváltozik a bejelentkezett felhasználó (belépés, kilépés, megújítás).
   * `null`: kijelentkezett. A visszaadott függvénnyel lehet leiratkozni.
   */
  onUserChange(listener: (userId: string | null) => void): () => void;
  /** Új anonim fiókot nyit, és belép vele. Az új felhasználó azonosítóját adja vissza. */
  signInAnonymously(): Promise<string>;
  /** Kijelentkezés ezen a telefonon. */
  signOut(): Promise<void>;
}

// Az AuthService felvétele az app szolgáltatásai közé (lásd core/di/ServiceProvider.tsx)
declare module '@/core/di/ServiceProvider' {
  interface Services {
    auth: AuthService;
  }
}
```

### `src/features/auth/data/supabaseAuthService.ts`

A munkamenet kezelése Supabase-zel. A legkényesebb rész a `loadSession()`:

- **`isAuthRetryableFetchError`**: a Supabase így jelzi, hogy a kérés nem jutott el a szerverig. Ilyenkor `unreachable`, és **nem** `signedOut`.
- **`withTimeout`**: legfeljebb 5 másodperc. A `finally`-ben leállítjuk az időzítőt, hogy ne fusson fölöslegesen. (Ez a `fetchWithTimeout` 10 másodperce mellett is kell: offline a Supabase több kérést is próbál egymás után, és ezek együtt sokkal tovább tartanának.)
- **Az `INITIAL_SESSION` eseményt kihagyjuk**: ez offline `null`-t ad (mintha nem lenne munkamenet), ezért a kezdő állapotot a `restoreSession()` adja.
- **`signOut({ scope: 'local' })`**: csak ezen a telefonon lép ki. Az alapértelmezés (`global`) minden eszközén kiléptetné, és internet nélkül hibát adna.

```ts
import { isAuthRetryableFetchError, type SupabaseClient } from '@supabase/supabase-js';

import { AppError } from '@/core/errors/AppError';
import { createLogger } from '@/core/logger/logger';
import type { Database } from '@/infrastructure/supabase/database.types';
import { fromAuthError } from '@/infrastructure/supabase/errors';

import type { AuthService, RestoredSession } from '../domain/AuthService';

const logger = createLogger('AuthService');

/**
 * Legfeljebb ennyit várunk a mentett munkamenet visszaállítására. Ha a belépőjegy lejárt, és
 * nincs internet, a Supabase kb. 25 másodpercig próbálkozna, és addig a splash látszana.
 */
const RESTORE_TIMEOUT_MS = 5000;

const UNREACHABLE: RestoredSession = { status: 'unreachable' };

/** A `promise` eredménye, vagy ha `ms` ezredmásodpercen belül nem érkezik meg, a `fallback`. */
function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<T>((resolve) => {
    timer = setTimeout(() => resolve(fallback), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * Az AuthService megvalósítása Supabase Authtal. A munkamenetet a Supabase kliens
 * menti a telefonra (titkosítva, lásd secureSessionStorage.ts) és újítja meg.
 */
export function createSupabaseAuthService(supabase: SupabaseClient<Database>): AuthService {
  async function loadSession(): Promise<RestoredSession> {
    try {
      const { data, error } = await supabase.auth.getSession();
      if (data.session) {
        return { status: 'signedIn', userId: data.session.user.id };
      }
      // Van mentett munkamenet, de lejárt, és a megújításhoz nem érjük el a szervert.
      // A Supabase ilyenkor is null-t ad, de a munkamenetet megtartja: NEM jelentkeztetünk ki.
      if (isAuthRetryableFetchError(error)) {
        return UNREACHABLE;
      }
      if (error) {
        // Pl. a szerver már nem ismeri a fiókot: a Supabase törölte a munkamenetet
        logger.warn('A mentett munkamenet nem állítható vissza', { code: error.code });
      }
      return { status: 'signedOut' };
    } catch (error) {
      // Pl. a kulcstár nem érhető el. Biztonságosabb újrapróbálni, mint új fiókot nyitni.
      logger.error('A mentett munkamenet nem tölthető be', { error });
      return UNREACHABLE;
    }
  }

  return {
    restoreSession() {
      // Ha az időkorlát lejár, a Supabase a háttérben tovább próbálkozik. Ha később sikerül,
      // az onUserChange szól, és az app magától továbblép a hibaképernyőről.
      return withTimeout(loadSession(), RESTORE_TIMEOUT_MS, UNREACHABLE);
    },

    onUserChange(listener) {
      const { data } = supabase.auth.onAuthStateChange((event, session) => {
        // A kezdő állapotot a restoreSession() adja, mert csak az jelzi a hálózati hibát
        if (event === 'INITIAL_SESSION') {
          return;
        }
        listener(session?.user.id ?? null);
      });
      return () => data.subscription.unsubscribe();
    },

    async signInAnonymously() {
      const { data, error } = await supabase.auth.signInAnonymously();
      if (error) {
        throw fromAuthError(error);
      }
      if (!data.user) {
        throw new AppError('UNKNOWN', 'Az anonim belépés nem adott vissza felhasználót.');
      }
      return data.user.id;
    },

    async signOut() {
      // 'local': csak ezen a telefonon lép ki (a 'global' minden eszközén kiléptetné)
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) {
        // A telefonról ilyenkor is törlődik a munkamenet, csak a szerver nem tudott róla
        logger.warn('A kijelentkezést a szerver nem igazolta vissza', { code: error.code });
      }
    },
  };
}
```

### `src/features/auth/data/supabaseAuthService.test.ts`

Egy „ál” Supabase klienssel próbálja végig az összes esetet. Az utolsó teszt **hamis időzítőt** használ (`jest.useFakeTimers()`): a tesztnek nem kell valóban 5 másodpercet várnia, az `advanceTimersByTimeAsync(5000)` „előretekeri” az órát.

```ts
import {
  AuthApiError,
  AuthRetryableFetchError,
  type Session,
  type SupabaseClient,
} from '@supabase/supabase-js';

import type { Database } from '@/infrastructure/supabase/database.types';

import { createSupabaseAuthService } from './supabaseAuthService';

/** A `getSession()` válaszának alakja. */
type SessionResponse = { data: { session: Session | null }; error: unknown };

/** Egy „ál” Supabase kliens: a `getSession()` azt adja, amit a teszt kér. */
function serviceWith(getSession: () => Promise<SessionResponse>) {
  const supabase = { auth: { getSession: jest.fn(getSession) } };
  return createSupabaseAuthService(supabase as unknown as SupabaseClient<Database>);
}

const session = { user: { id: 'user-1' } } as Session;

describe('supabaseAuthService.restoreSession', () => {
  it('mentett munkamenettel: bejelentkezve', async () => {
    const auth = serviceWith(async () => ({ data: { session }, error: null }));

    await expect(auth.restoreSession()).resolves.toEqual({ status: 'signedIn', userId: 'user-1' });
  });

  it('munkamenet nélkül: kijelentkezve', async () => {
    const auth = serviceWith(async () => ({ data: { session: null }, error: null }));

    await expect(auth.restoreSession()).resolves.toEqual({ status: 'signedOut' });
  });

  it('a szerver elutasította a megújítást (pl. törölt fiók): kijelentkezve', async () => {
    const error = new AuthApiError('Invalid Refresh Token', 400, 'refresh_token_not_found');
    const auth = serviceWith(async () => ({ data: { session: null }, error }));

    await expect(auth.restoreSession()).resolves.toEqual({ status: 'signedOut' });
  });

  it('hálózati hiba: NEM jelentkeztet ki, hanem „nem elérhető”', async () => {
    const error = new AuthRetryableFetchError('fetch failed', 0);
    const auth = serviceWith(async () => ({ data: { session: null }, error }));

    await expect(auth.restoreSession()).resolves.toEqual({ status: 'unreachable' });
  });

  it('ha 5 másodperc alatt nincs válasz: „nem elérhető” (nem vár tovább)', async () => {
    jest.useFakeTimers();
    try {
      // Egy soha véget nem érő betöltés (offline a Supabase ~25 mp-ig próbálkozna)
      const auth = serviceWith(() => new Promise(() => {}));

      const result = auth.restoreSession();
      await jest.advanceTimersByTimeAsync(5000);

      await expect(result).resolves.toEqual({ status: 'unreachable' });
    } finally {
      jest.useRealTimers();
    }
  });
});
```

### `src/features/auth/application/SessionProvider.tsx`

Nyilvántartja, ki van bejelentkezve. Két apróság:

- **Előbb feliratkozik, aztán tölt be.** Ha a betöltés közben valaki belép, az esemény nem vész el, és a lassabban érkező betöltés nem írja felül (`applyRestored`).
- **Ugyanaz a felhasználó = ugyanaz az objektum.** A belépőjegy óránként megújul; ilyenkor a `nextSessionState` a régi állapotot adja vissza, így az app nem rajzolódik újra fölöslegesen.

```tsx
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';

import { useServices } from '@/core/di/ServiceProvider';

import type { RestoredSession, SessionState } from '../domain/AuthService';

type SessionContextValue = {
  session: SessionState;
  /** Újra megpróbálja betölteni a mentett munkamenetet (az `unreachable` állapotból). */
  retry: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

/**
 * Az új állapot egy felhasználóváltás után. Ha ugyanaz a felhasználó maradt (pl. csak
 * megújult a belépőjegy), a régi objektumot adja vissza, így semmi nem rajzolódik újra.
 */
function nextSessionState(previous: SessionState, userId: string | null): SessionState {
  if (userId === null) {
    return previous.status === 'signedOut' ? previous : { status: 'signedOut' };
  }
  if (previous.status === 'signedIn' && previous.userId === userId) {
    return previous;
  }
  return { status: 'signedIn', userId };
}

/**
 * A betöltés eredménye, hacsak közben egy esemény (pl. belépés) már végleges állapotot
 * (be- vagy kijelentkezett) nem állított be: az az újabb, azt nem írjuk felül.
 */
function applyRestored(restored: RestoredSession) {
  return (previous: SessionState): SessionState =>
    previous.status === 'signedIn' || previous.status === 'signedOut' ? previous : restored;
}

/**
 * Nyilvántartja, ki van bejelentkezve, és az egész app számára elérhetővé teszi
 * (`useSession()`). Induláskor betölti a mentett munkamenetet.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const { auth } = useServices();
  const [session, setSession] = useState<SessionState>({ status: 'loading' });

  useEffect(() => {
    // Előbb feliratkozunk, hogy a betöltés közbeni változás se vesszen el
    const unsubscribe = auth.onUserChange((userId) => {
      setSession((previous) => nextSessionState(previous, userId));
    });
    // A mentett munkamenet betöltése induláskor
    void auth.restoreSession().then((restored) => setSession(applyRestored(restored)));
    return unsubscribe;
  }, [auth]);

  const retry = async () => {
    const restored = await auth.restoreSession();
    setSession(applyRestored(restored));
  };

  return <SessionContext value={{ session, retry }}>{children}</SessionContext>;
}

/** A bejelentkezés állapota és az újrapróbálás. */
export function useSession(): SessionContextValue {
  const value = useContext(SessionContext);
  if (!value) {
    throw new Error('useSession(): hiányzik a SessionProvider (src/app/_layout.tsx).');
  }
  return value;
}
```

### `src/features/auth/application/SessionProvider.test.tsx`

```tsx
import { act, waitFor } from '@testing-library/react-native';

import { createFakeServices, makeProfile } from '@/test-utils/fakeServices';
import { renderHookWithProviders } from '@/test-utils/renderWithProviders';

import { useSession } from './SessionProvider';

describe('SessionProvider', () => {
  it('induláskor betölti a mentett munkamenetet', async () => {
    const services = createFakeServices({ signedInAs: makeProfile({ id: 'user-1' }) });

    const { result } = await renderHookWithProviders(() => useSession(), { services });

    await waitFor(() => {
      expect(result.current.session).toEqual({ status: 'signedIn', userId: 'user-1' });
    });
  });

  it('mentett munkamenet nélkül: kijelentkezett állapot', async () => {
    const { result } = await renderHookWithProviders(() => useSession());

    await waitFor(() => {
      expect(result.current.session).toEqual({ status: 'signedOut' });
    });
  });

  it('elérhetetlen szervernél nem jelentkeztet ki, és újrapróbálható', async () => {
    const services = createFakeServices({ signedInAs: makeProfile({ id: 'user-1' }) });
    services.auth.restoreSession.mockResolvedValueOnce({ status: 'unreachable' });

    const { result } = await renderHookWithProviders(() => useSession(), { services });
    await waitFor(() => {
      expect(result.current.session).toEqual({ status: 'unreachable' });
    });

    await act(() => result.current.retry());

    expect(result.current.session).toEqual({ status: 'signedIn', userId: 'user-1' });
  });

  it('követi a be- és kijelentkezést', async () => {
    const services = createFakeServices();
    const { result } = await renderHookWithProviders(() => useSession(), { services });
    await waitFor(() => {
      expect(result.current.session.status).toBe('signedOut');
    });

    await act(() => services.auth.signInAnonymously());
    expect(result.current.session).toEqual({ status: 'signedIn', userId: 'anon-1' });

    await act(() => services.auth.signOut());
    expect(result.current.session).toEqual({ status: 'signedOut' });
  });
});
```

### `src/test-utils/fakeServices.ts`

Egy apró, memóriában működő **„ál” szerver** a tesztekhez: tud anonim fiókot nyitni (a valódi trigger helyett maga hozza létre a profilt), nevet menteni, és ismeri a foglalt és a már használt neveket. Minden metódusa `jest.fn`, így a teszt meg tudja nézni, mi hívódott meg, és egy-egy hívásra hibát is kérhet (`mockRejectedValueOnce`).

A `satisfies Services` a garancia: ha egy interfész bővül (pl. a 8. feladatban), a TypeScript szól, hogy az ál változatot is bővíteni kell.

```ts
import type { Services } from '@/core/di/ServiceProvider';
import { AppError } from '@/core/errors/AppError';
import type { RestoredSession } from '@/features/auth/domain/AuthService';
import { DisplayNameError } from '@/features/profile/domain/displayName';
import type { Profile } from '@/features/profile/domain/Profile';

/** Egy tesztprofil. Alapból egy anonim felhasználó, akinek már van neve. */
export function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return { id: 'user-1', role: 'anonymous', displayName: 'Csendes Bagoly', ...overrides };
}

export type FakeServicesOptions = {
  /** Ki van bejelentkezve induláskor (alapból senki) */
  signedInAs?: Profile;
  /** További felhasználók a „szerveren” (pl. hogy egy név már foglalt legyen) */
  otherProfiles?: Profile[];
};

/** A „szerveren” foglalt nevek (a valódi lista az adatbázisban van). */
const RESERVED_NAMES = ['admin', 'aura'];

/**
 * Az app szolgáltatásai memóriában működő változatban, tesztekhez: egy apró „szerver”,
 * hálózat és Supabase nélkül. Ugyanazokat az interfészeket valósítja meg, mint a valódi.
 *
 * Minden metódus `jest.fn`, így a teszt ellenőrizheti a hívásokat, és egy-egy hívásra
 * felülírhatja a viselkedést, pl.:
 * `services.profiles.updateDisplayName.mockRejectedValueOnce(new AppError('NETWORK', '…'))`.
 */
export function createFakeServices({ signedInAs, otherProfiles = [] }: FakeServicesOptions = {}) {
  const profiles = new Map<string, Profile>();
  for (const profile of [...otherProfiles, ...(signedInAs ? [signedInAs] : [])]) {
    profiles.set(profile.id, profile);
  }
  let currentUserId = signedInAs?.id ?? null;
  let nextUserNumber = 1;
  const listeners = new Set<(userId: string | null) => void>();

  /** Belépés vagy kilépés: szól a feliratkozóknak (mint a Supabase onAuthStateChange). */
  function setCurrentUser(userId: string | null) {
    currentUserId = userId;
    listeners.forEach((listener) => listener(userId));
  }

  const auth = {
    restoreSession: jest.fn(async (): Promise<RestoredSession> =>
      currentUserId ? { status: 'signedIn', userId: currentUserId } : { status: 'signedOut' },
    ),
    onUserChange: jest.fn((listener: (userId: string | null) => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    }),
    signInAnonymously: jest.fn(async () => {
      const id = `anon-${nextUserNumber++}`;
      // A valódi szerveren ezt a trigger csinálja (6. feladat)
      profiles.set(id, { id, role: 'anonymous', displayName: null });
      setCurrentUser(id);
      return id;
    }),
    signOut: jest.fn(async () => {
      setCurrentUser(null);
    }),
  };

  const profileRepository = {
    getProfile: jest.fn(async (userId: string) => profiles.get(userId) ?? null),
    updateDisplayName: jest.fn(async (name: string) => {
      const me = currentUserId ? profiles.get(currentUserId) : undefined;
      if (!me) {
        throw new AppError('UNAUTHORIZED', 'not_authenticated');
      }
      if (RESERVED_NAMES.includes(name.toLowerCase())) {
        throw new DisplayNameError('reserved');
      }
      const taken = [...profiles.values()].some(
        (other) => other.id !== me.id && other.displayName?.toLowerCase() === name.toLowerCase(),
      );
      if (taken) {
        throw new DisplayNameError('taken');
      }
      profiles.set(me.id, { ...me, displayName: name });
      return name;
    }),
  };

  return { auth, profiles: profileRepository } satisfies Services;
}

export type FakeServices = ReturnType<typeof createFakeServices>;
```

### `src/test-utils/renderWithProviders.tsx`

Mostantól a TanStack Queryt, a szolgáltatásokat és a munkamenetet is beköti. Minden teszt **saját, üres gyorsítótárat** kap, így a tesztek nem zavarják egymást. Új: a `services` opció (alapból egy üres ál szerver) és a `renderHookWithProviders` a hookok teszteléséhez.

```tsx
import { QueryClient } from '@tanstack/react-query';
import { render, renderHook, type RenderOptions } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ServiceProvider, type Services } from '@/core/di/ServiceProvider';
import { QueryProvider } from '@/core/query/QueryProvider';
import { SessionProvider } from '@/features/auth/application/SessionProvider';
import { I18nProvider, type LanguagePreference, useLanguageStore } from '@/shared/i18n';
import { ThemeProvider } from '@/shared/theme';

import { createFakeServices } from './fakeServices';

/** Tesztben nincs valódi kijelző, ezért megadjuk a „képernyő” méretét és a széleket. */
const TEST_SAFE_AREA = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

export type ProvidersOptions = {
  /** A felület nyelve a tesztben. Alapból magyar, hogy a tesztek a magyar szövegeket keressék */
  language?: LanguagePreference;
  /** Az app szolgáltatásai. Alapból egy üres „szerver”, ahol senki nincs bejelentkezve */
  services?: Services;
};

/** Az app providerei a teszt számára: minden teszt saját, üres gyorsítótárat kap. */
function createTestProviders({
  language = 'hu',
  services = createFakeServices(),
}: ProvidersOptions) {
  useLanguageStore.setState({ preference: language });
  const queryClient = new QueryClient({
    // Tesztben nincs újrapróbálás (gyorsabb), és nincs időzített takarítás sem (gcTime),
    // különben a Jest a teszt után is futó időzítőre panaszkodna
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });

  return function TestProviders({ children }: { children: ReactNode }) {
    return (
      <SafeAreaProvider initialMetrics={TEST_SAFE_AREA}>
        <QueryProvider client={queryClient}>
          <ServiceProvider services={services}>
            <SessionProvider>
              <I18nProvider>
                <ThemeProvider>{children}</ThemeProvider>
              </I18nProvider>
            </SessionProvider>
          </ServiceProvider>
        </QueryProvider>
      </SafeAreaProvider>
    );
  };
}

export type RenderWithProvidersOptions = Omit<RenderOptions, 'wrapper'> & ProvidersOptions;

/**
 * Ugyanaz, mint az RNTL `render`, csak a komponenst az app providereibe csomagolja
 * (biztonságos terület, adatlekérés, szolgáltatások, munkamenet, nyelv, téma).
 * Minden komponensteszt ezt hívja.
 */
export function renderWithProviders(
  ui: ReactElement,
  { language, services, ...options }: RenderWithProvidersOptions = {},
) {
  return render(ui, { wrapper: createTestProviders({ language, services }), ...options });
}

/** Ugyanaz hookokhoz: az RNTL `renderHook` az app providereivel. */
export function renderHookWithProviders<Result>(
  hook: () => Result,
  options: ProvidersOptions = {},
) {
  return renderHook(hook, { wrapper: createTestProviders(options) });
}
```

### `src/features/profile/data/supabaseProfileRepository.ts`

- **`.maybeSingle()`**: ha nincs ilyen sor, `null`-t ad. A `.single()` hibát dobna, és nem tudnánk megkülönböztetni a „nincs ilyen profil” esetet a valódi hibától.
- **A szerver hibaüzenete a „kód”.** A 6. feladat függvénye az üzenetben adja vissza a gépi kódot (`display_name_taken`), ezt fordítjuk `DisplayNameError`-ra.

```ts
import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/infrastructure/supabase/database.types';
import { fromPostgrestError } from '@/infrastructure/supabase/errors';

import { DisplayNameError, type DisplayNameProblem } from '../domain/displayName';
import type { ProfileRepository } from '../domain/Profile';

/** A szerver hibaüzenetei (az `update_display_name` függvényből) → a mi problémakódjaink. */
const SERVER_PROBLEMS: Record<string, DisplayNameProblem> = {
  display_name_invalid: 'invalid',
  display_name_reserved: 'reserved',
  display_name_taken: 'taken',
};

/**
 * A ProfileRepository megvalósítása Supabase-zel. Itt (és csak itt) fordítjuk le az
 * adatbázis oszlopneveit (`display_name`) az app fogalmaira (`displayName`).
 */
export function createSupabaseProfileRepository(
  supabase: SupabaseClient<Database>,
): ProfileRepository {
  return {
    async getProfile(userId) {
      const { data, error, status } = await supabase
        .from('profiles')
        .select('id, role, display_name')
        .eq('id', userId)
        // 0 sor esetén null-t ad (a `.single()` hibát dobna)
        .maybeSingle();
      if (error) {
        throw fromPostgrestError(error, status);
      }
      return data ? { id: data.id, role: data.role, displayName: data.display_name } : null;
    },

    async updateDisplayName(name) {
      const { data, error, status } = await supabase.rpc('update_display_name', {
        new_name: name,
      });
      if (error) {
        const problem = SERVER_PROBLEMS[error.message];
        throw problem ? new DisplayNameError(problem, error) : fromPostgrestError(error, status);
      }
      return data;
    },
  };
}
```

### `src/features/profile/data/supabaseProfileRepository.test.ts`

```ts
import type { SupabaseClient } from '@supabase/supabase-js';

import { AppError } from '@/core/errors/AppError';
import type { Database } from '@/infrastructure/supabase/database.types';

import { DisplayNameError } from '../domain/displayName';
import { createSupabaseProfileRepository } from './supabaseProfileRepository';

/** A Supabase válaszának alakja: adat VAGY hiba, és az állapotkód. */
type FakeResponse = {
  data: unknown;
  error: { message: string; code: string } | null;
  status: number;
};

/**
 * Egy „ál” Supabase kliens, ami mindig a megadott választ adja. A valódi szervert nem
 * hívjuk: itt csak azt teszteljük, hogyan alakítja át a repository a válaszokat.
 */
function fakeSupabase(response: FakeResponse) {
  const query = {
    select: () => query,
    eq: () => query,
    maybeSingle: async () => response,
  };
  const client = {
    from: jest.fn(() => query),
    rpc: jest.fn(async () => response),
  };
  return {
    client,
    repository: createSupabaseProfileRepository(client as unknown as SupabaseClient<Database>),
  };
}

describe('supabaseProfileRepository', () => {
  it('getProfile: az adatbázis oszlopait az app fogalmaira fordítja', async () => {
    const { repository } = fakeSupabase({
      data: { id: 'u1', role: 'anonymous', display_name: 'Csendes Bagoly' },
      error: null,
      status: 200,
    });

    await expect(repository.getProfile('u1')).resolves.toEqual({
      id: 'u1',
      role: 'anonymous',
      displayName: 'Csendes Bagoly',
    });
  });

  it('getProfile: ha nincs ilyen profil, null', async () => {
    const { repository } = fakeSupabase({ data: null, error: null, status: 200 });

    await expect(repository.getProfile('u1')).resolves.toBeNull();
  });

  it('updateDisplayName: a mentett nevet adja vissza', async () => {
    const { client, repository } = fakeSupabase({
      data: 'Csendes Bagoly',
      error: null,
      status: 200,
    });

    await expect(repository.updateDisplayName('Csendes Bagoly')).resolves.toBe('Csendes Bagoly');
    expect(client.rpc).toHaveBeenCalledWith('update_display_name', { new_name: 'Csendes Bagoly' });
  });

  it.each([
    ['display_name_taken', '23505', 409, 'taken'],
    ['display_name_reserved', '22023', 400, 'reserved'],
    ['display_name_invalid', '22023', 400, 'invalid'],
  ])(
    'updateDisplayName: a szerver %s hibáját DisplayNameError-rá alakítja',
    async (message, code, status, problem) => {
      const { repository } = fakeSupabase({ data: null, error: { message, code }, status });

      const error = await repository.updateDisplayName('Valaki').catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(DisplayNameError);
      expect(error).toMatchObject({ problem });
    },
  );

  it('updateDisplayName: hálózati hibánál NETWORK kódú AppError', async () => {
    const { repository } = fakeSupabase({
      data: null,
      error: { message: 'TypeError: Network request failed', code: '' },
      status: 0,
    });

    const error = await repository.updateDisplayName('Valaki').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ code: 'NETWORK' });
  });
});
```

### `src/features/profile/application/profileQueries.ts`

- **`skipToken`**: amíg nincs bejelentkezett felhasználó, a lekérdezés „szünetel” (nem fut le).
- **A `data` három értéke:** `undefined` (még nem tudjuk), `null` (nincs ilyen profil), vagy a profil. A kapuőr mindhármat másképp kezeli.
- **`retry: false`**: a profilt hiba után nem próbálja újra magától. Induláskor ettől függ, mit mutat az app; így a hibaképernyő egy sikertelen próbálkozás után megjelenik (és nem három után), az újrapróbálást pedig a felhasználó indítja.
- **`invalidateQueries`** névváltoztatás után: a profil újra lekérődik, és mindenhol az új név látszik. Mivel az `onSuccess` visszaadja a Promise-t, a `mutateAsync` csak akkor tér vissza, amikor az új profil is megjött.

```ts
import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useServices } from '@/core/di/ServiceProvider';
import { useSession } from '@/features/auth/application/SessionProvider';

/**
 * A profil-lekérdezések kulcsai a TanStack Query gyorsítótárában. A kulcs azonosítja az
 * adatot: ugyanazzal a kulccsal két képernyő is ugyanazt a (csak egyszer lekért) adatot kapja.
 */
export const profileKeys = {
  all: ['profile'] as const,
  detail: (userId: string | null) => ['profile', userId] as const,
};

/**
 * A bejelentkezett felhasználó profilja. Amíg nincs bejelentkezve, nem kérdez le semmit.
 *
 * A `data` értéke: `undefined` = még nem tudjuk, `null` = nincs ilyen profil, egyébként a profil.
 *
 * Hiba esetén NEM próbálja újra magától: induláskor ettől függ, mit mutat az app, és a
 * hibaképernyőnek gyorsan meg kell jelennie (az újrapróbálást a felhasználó indítja).
 */
export function useMyProfile() {
  const { profiles } = useServices();
  const { session } = useSession();
  const userId = session.status === 'signedIn' ? session.userId : null;

  return useQuery({
    queryKey: profileKeys.detail(userId),
    // skipToken: amíg nincs felhasználó, a lekérdezés „szünetel”
    queryFn: userId ? () => profiles.getProfile(userId) : skipToken,
    retry: false,
  });
}

/**
 * Névváltoztatás. Siker után újra lekéri a profilt, így mindenhol az új név látszik.
 * A `mutateAsync` csak akkor tér vissza, amikor az új profil is megérkezett.
 */
export function useUpdateDisplayName() {
  const { profiles } = useServices();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (name: string) => profiles.updateDisplayName(name),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: profileKeys.all }),
  });
}
```

### `src/shared/i18n/locales/hu.ts`

Új szövegek: `home.greeting`, `onboarding`, `profile`, `errors`, `startup` és `settings.sections.profile`. Az általános hibaüzenetek (`errors.*`) szándékosan külön csoportban vannak: a későbbi feature-ök is ezeket használják.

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
    greeting: 'Szia, {{name}}!',
    designSystem: 'Design system',
  },
  onboarding: {
    intro:
      'Itt anonim maradsz: nem kérünk e-mail-címet, telefonszámot vagy a valódi nevedet. Válassz egy becenevet, ezen szólítanak majd a hostok.',
    nameLabel: 'Hogyan szólítsunk?',
    start: 'Kezdjük',
  },
  profile: {
    displayName: {
      label: 'Felhasználónév',
      helper: '{{min}}–{{max}} karakter: betű, szám, szóköz, pont, kötőjel vagy aláhúzás.',
      roll: '🎲 Másik név',
      rollLabel: 'Másik véletlen név',
      rerolled: 'Ez a név már foglalt volt, ezért kaptál egy újat.',
      save: 'Mentés',
      changeIntro: 'Ezen a néven látnak a hostok. Bármikor megváltoztathatod.',
      editHint: 'Megnyitja a névváltoztatást',
      errors: {
        tooShort: 'Legalább {{min}} karakter legyen.',
        tooLong: 'Legfeljebb {{max}} karakter lehet.',
        invalidCharacters:
          'Betűvel vagy számmal kezdődjön és végződjön. Közte szóköz, pont, kötőjel és aláhúzás is lehet.',
        invalid: 'Ez a név nem megfelelő. Próbálj egy másikat.',
        reserved: 'Ezt a nevet nem választhatod. Próbálj egy másikat.',
        taken: 'Ezt a nevet már valaki használja. Próbálj egy másikat.',
      },
    },
  },
  errors: {
    network: 'Nem érjük el a szervert. Ellenőrizd az internetkapcsolatot, és próbáld újra.',
    rateLimited: 'Túl sok próbálkozás. Várj egy kicsit, és próbáld újra.',
    unknown: 'Valami hiba történt. Próbáld újra.',
  },
  startup: {
    title: 'Nincs kapcsolat',
    message:
      'Most nem érjük el a szervert. A fiókod biztonságban van, csak a kapcsolat hiányzik. Ellenőrizd az internetet, és próbáld újra.',
    retry: 'Újrapróbálás',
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
      profile: 'Profil',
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
    greeting: 'Hi, {{name}}!',
    designSystem: 'Design system',
  },
  onboarding: {
    intro:
      'You stay anonymous here: we never ask for your email, phone number or real name. Pick a nickname. The hosts will call you by it.',
    nameLabel: 'What should we call you?',
    start: "Let's start",
  },
  profile: {
    displayName: {
      label: 'Username',
      helper: '{{min}}–{{max}} characters: letters, numbers, spaces, dots, hyphens or underscores.',
      roll: '🎲 Another name',
      rollLabel: 'Another random name',
      rerolled: 'That name was already taken, so here is a new one.',
      save: 'Save',
      changeIntro: 'Hosts see you by this name. You can change it any time.',
      editHint: 'Opens the name change',
      errors: {
        tooShort: 'Use at least {{min}} characters.',
        tooLong: 'Use at most {{max}} characters.',
        invalidCharacters:
          'Start and end with a letter or number. Spaces, dots, hyphens and underscores are fine in between.',
        invalid: 'This name is not allowed. Try another one.',
        reserved: "You can't use this name. Try another one.",
        taken: 'Someone is already using this name. Try another one.',
      },
    },
  },
  errors: {
    network: "We can't reach the server. Check your internet connection and try again.",
    rateLimited: 'Too many attempts. Wait a little and try again.',
    unknown: 'Something went wrong. Please try again.',
  },
  startup: {
    title: 'No connection',
    message:
      "We can't reach the server right now. Your account is safe, only the connection is missing. Check your internet and try again.",
    retry: 'Try again',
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
      profile: 'Profile',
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
    greeting: 'Hallo, {{name}}!',
    designSystem: 'Design system',
  },
  onboarding: {
    intro:
      'Hier bleibst du anonym: Wir fragen nie nach deiner E-Mail-Adresse, Telefonnummer oder deinem echten Namen. Wähle einen Spitznamen, mit dem dich die Hosts ansprechen.',
    nameLabel: 'Wie sollen wir dich nennen?',
    start: "Los geht's",
  },
  profile: {
    displayName: {
      label: 'Benutzername',
      helper:
        '{{min}}–{{max}} Zeichen: Buchstaben, Ziffern, Leerzeichen, Punkt, Bindestrich oder Unterstrich.',
      roll: '🎲 Anderer Name',
      rollLabel: 'Anderer zufälliger Name',
      rerolled: 'Dieser Name war schon vergeben, deshalb hast du einen neuen bekommen.',
      save: 'Speichern',
      changeIntro: 'Unter diesem Namen sehen dich die Hosts. Du kannst ihn jederzeit ändern.',
      editHint: 'Öffnet die Namensänderung',
      errors: {
        tooShort: 'Mindestens {{min}} Zeichen.',
        tooLong: 'Höchstens {{max}} Zeichen.',
        invalidCharacters:
          'Beginne und ende mit einem Buchstaben oder einer Ziffer. Dazwischen sind Leerzeichen, Punkt, Bindestrich und Unterstrich erlaubt.',
        invalid: 'Dieser Name ist nicht erlaubt. Versuch einen anderen.',
        reserved: 'Diesen Namen kannst du nicht wählen. Versuch einen anderen.',
        taken: 'Diesen Namen verwendet schon jemand. Versuch einen anderen.',
      },
    },
  },
  errors: {
    network:
      'Wir erreichen den Server nicht. Prüfe deine Internetverbindung und versuch es noch einmal.',
    rateLimited: 'Zu viele Versuche. Warte kurz und versuch es noch einmal.',
    unknown: 'Etwas ist schiefgelaufen. Versuch es noch einmal.',
  },
  startup: {
    title: 'Keine Verbindung',
    message:
      'Wir erreichen den Server gerade nicht. Dein Konto ist sicher, es fehlt nur die Verbindung. Prüfe dein Internet und versuch es noch einmal.',
    retry: 'Erneut versuchen',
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
      profile: 'Profil',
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

### `src/features/profile/ui/DisplayNameForm.tsx`

Az onboarding és a névváltoztatás közös űrlapja. A logika:

1. **Beküldés előtt** az app ellenőrzi a nevet (`validateDisplayName`). Ha rossz, azonnal szól, és a szerverhez el sem megy.
2. **Beküldéskor** a hibát a form kezeli: a `DisplayNameError` a név baját mondja meg, az `AppError` kódja (`NETWORK`, `RATE_LIMITED`) az általános hibát.
3. **Ha a felajánlott álnév foglalt** (és a felhasználó nem írt át semmit), új álnevet kap, számmal a végén (pl. „Csendes Bagoly 42”), és egy rövid üzenetet. Magától nem küldjük be újra: lássa, milyen nevet kap.

A szövegmezőn az **`autoComplete="off"`** és az **`importantForAutofill="no"`** megakadályozza, hogy a telefon a valódi nevet ajánlja fel. Egy anonim appban ez fontos.

```tsx
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppError } from '@/core/errors/AppError';
import { createLogger } from '@/core/logger/logger';
import { useLanguage, useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { Button, TextField } from '@/shared/ui';

import { generateAlias } from '../domain/alias';
import {
  DISPLAY_NAME_MAX_LENGTH,
  DISPLAY_NAME_MIN_LENGTH,
  DisplayNameError,
  type DisplayNameProblem,
  validateDisplayName,
} from '../domain/displayName';

const logger = createLogger('DisplayNameForm');

/** Ami miatt a mentés nem sikerült: a névvel van baj, vagy egy általános hiba történt. */
type FormProblem = DisplayNameProblem | 'network' | 'rateLimited' | 'unknown';

/** A mentéskor kapott hibából a felhasználónak szóló üzenet „kulcsa”. */
function toFormProblem(error: unknown): FormProblem {
  if (error instanceof DisplayNameError) {
    return error.problem;
  }
  if (error instanceof AppError && error.code === 'NETWORK') {
    return 'network';
  }
  if (error instanceof AppError && error.code === 'RATE_LIMITED') {
    return 'rateLimited';
  }
  logger.error('A név mentése nem sikerült', { error });
  return 'unknown';
}

export type DisplayNameFormProps = {
  /** A mező címkéje (a képernyőolvasó is ezt olvassa fel) */
  label: string;
  /** A mező kezdőértéke. Ha nincs megadva, egy véletlen álnévvel indul */
  initialName?: string;
  /** A mentés gomb felirata */
  submitLabel: string;
  /** Elmenti a nevet. Hibánál dob: a hibaüzenetet a form jeleníti meg */
  onSubmit: (name: string) => Promise<unknown>;
};

/**
 * Névválasztó: szövegmező, 🎲 gomb (új véletlen álnév) és mentés.
 * Az onboarding és a névváltoztatás is ezt használja.
 *
 * A nevet beküldés előtt az app is ellenőrzi (azonnali visszajelzés), de a döntő szó a
 * szerveré: a foglalt vagy tiltott nevet csak ő ismeri.
 */
export function DisplayNameForm({
  label,
  initialName,
  submitLabel,
  onSubmit,
}: DisplayNameFormProps) {
  const { t } = useTranslation();
  const language = useLanguage();
  const styles = useThemedStyles(createStyles);

  const [name, setName] = useState(() => initialName ?? generateAlias(language));
  // Az utoljára felajánlott álnév. Ha a mezőben ez áll, a felhasználó nem a saját nevét írta be.
  const [offeredAlias, setOfferedAlias] = useState(initialName === undefined ? name : null);
  const [problem, setProblem] = useState<FormProblem | null>(null);
  // Igaz, ha a felajánlott álnév foglalt volt, és kicseréltük egy újra
  const [replaced, setReplaced] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  /** Új véletlen álnév a mezőbe. */
  const offerNewAlias = (withNumber = false) => {
    const alias = generateAlias(language, { withNumber });
    setName(alias);
    setOfferedAlias(alias);
    setProblem(null);
    setReplaced(false);
  };

  const submit = async () => {
    const check = validateDisplayName(name);
    if (!check.ok) {
      setProblem(check.problem);
      return;
    }
    setProblem(null);
    setReplaced(false);
    setSubmitting(true);
    try {
      await onSubmit(check.name);
    } catch (error) {
      const next = toFormProblem(error);
      if (next === 'taken' && name === offeredAlias) {
        // A felajánlott álnév már foglalt: adunk egy újat (számmal), és szólunk róla.
        // Magától nem küldjük be: a felhasználó lássa, milyen nevet kap.
        offerNewAlias(true);
        setReplaced(true);
      } else {
        setProblem(next);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const limits = { min: DISPLAY_NAME_MIN_LENGTH, max: DISPLAY_NAME_MAX_LENGTH };
  let errorText: string | undefined;
  if (problem === 'network' || problem === 'rateLimited' || problem === 'unknown') {
    errorText = t(`errors.${problem}`);
  } else if (problem !== null) {
    errorText = t(`profile.displayName.errors.${problem}`, limits);
  }
  const helperText = replaced
    ? t('profile.displayName.rerolled')
    : t('profile.displayName.helper', limits);

  return (
    <View style={styles.container}>
      <TextField
        label={label}
        value={name}
        onChangeText={(text) => {
          setName(text);
          setProblem(null);
          setReplaced(false);
        }}
        error={errorText}
        helperText={helperText}
        maxLength={DISPLAY_NAME_MAX_LENGTH}
        autoCapitalize="words"
        autoCorrect={false}
        // Anonim app: a telefon ne ajánlja fel a valódi nevet
        autoComplete="off"
        importantForAutofill="no"
        returnKeyType="done"
        onSubmitEditing={() => void submit()}
        editable={!submitting}
      />
      <Button
        title={t('profile.displayName.roll')}
        accessibilityLabel={t('profile.displayName.rollLabel')}
        variant="secondary"
        disabled={submitting}
        onPress={() => offerNewAlias()}
      />
      <Button
        title={submitLabel}
        size="lg"
        fullWidth
        loading={submitting}
        onPress={() => void submit()}
        style={styles.submit}
      />
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      gap: theme.spacing.md,
    },
    submit: {
      marginTop: theme.spacing.sm,
    },
  });
```

### `src/features/profile/ui/ChangeDisplayNameScreen.tsx`

Nem tud a navigációról: mentés után csak szól (`onDone`), a visszalépést az útvonal intézi. Így a teszthez nem kell az Expo Routert utánozni.

```tsx
import { useTranslation } from '@/shared/i18n';
import { AppText, Screen } from '@/shared/ui';

import { useMyProfile, useUpdateDisplayName } from '../application/profileQueries';
import { DisplayNameForm } from './DisplayNameForm';

export type ChangeDisplayNameScreenProps = {
  /** Sikeres mentés után hívódik (az útvonal ilyenkor visszalép) */
  onDone: () => void;
};

/** Névváltoztatás (Beállítások → Profil → Felhasználónév). */
export function ChangeDisplayNameScreen({ onDone }: ChangeDisplayNameScreenProps) {
  const { t } = useTranslation();
  const { data: profile } = useMyProfile();
  const updateDisplayName = useUpdateDisplayName();

  const currentName = profile?.displayName;
  if (!currentName) {
    // Ide csak névvel rendelkező felhasználó juthat (lásd _layout.tsx), ez csak a betöltés pillanata
    return null;
  }

  return (
    <Screen scroll edges={['bottom', 'left', 'right']}>
      <AppText color="textSecondary">{t('profile.displayName.changeIntro')}</AppText>
      <DisplayNameForm
        label={t('profile.displayName.label')}
        initialName={currentName}
        submitLabel={t('profile.displayName.save')}
        onSubmit={async (name) => {
          await updateDisplayName.mutateAsync(name);
          onDone();
        }}
      />
    </Screen>
  );
}
```

### `src/features/profile/ui/ChangeDisplayNameScreen.test.tsx`

```tsx
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { createFakeServices, makeProfile } from '@/test-utils/fakeServices';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { ChangeDisplayNameScreen } from './ChangeDisplayNameScreen';

describe('ChangeDisplayNameScreen', () => {
  it('a mostani névvel indul; mentés után visszalép', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ displayName: 'Csendes Bagoly' }),
    });
    const onDone = jest.fn();
    await renderWithProviders(<ChangeDisplayNameScreen onDone={onDone} />, { services });

    const field = await screen.findByLabelText('Felhasználónév');
    expect(field).toHaveDisplayValue('Csendes Bagoly');

    await fireEvent.changeText(field, 'Derűs Sün');
    await fireEvent.press(screen.getByRole('button', { name: 'Mentés' }));

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledTimes(1);
    });
    expect(services.profiles.updateDisplayName).toHaveBeenCalledWith('Derűs Sün');
  });

  it('foglalt névnél hibát mutat, és nem lép vissza', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile(),
      otherProfiles: [makeProfile({ id: 'other', displayName: 'Bátor Róka' })],
    });
    const onDone = jest.fn();
    await renderWithProviders(<ChangeDisplayNameScreen onDone={onDone} />, { services });

    await fireEvent.changeText(await screen.findByLabelText('Felhasználónév'), 'Bátor Róka');
    await fireEvent.press(screen.getByRole('button', { name: 'Mentés' }));

    expect(
      await screen.findByText('Ezt a nevet már valaki használja. Próbálj egy másikat.'),
    ).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
  });
});
```

### `src/features/settings/ui/SettingsScreen.tsx`

Új a **Profil** csoport (csak bejelentkezve látszik), és az `onEditDisplayName` paraméter. A többi változatlan.

```tsx
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { getVersionLabel } from '@/core/config/appInfo';
import { useMyProfile } from '@/features/profile/application/profileQueries';
import { useLanguageStore, useTranslation } from '@/shared/i18n';
import { THEME_MODES, type Theme, useThemedStyles, useThemeStore } from '@/shared/theme';
import { AccentPicker, AppText, Card, LanguagePicker, Screen, SegmentedControl } from '@/shared/ui';

export type SettingsScreenProps = {
  /** A névváltoztatás megnyitása (Profil → Felhasználónév) */
  onEditDisplayName: () => void;
};

/**
 * Beállítások: profil, megjelenés (téma, akcentus szín), nyelv és névjegy.
 * A megjelenés és a nyelv azonnal látszik, és a telefonra mentődik (lásd themeStore, languageStore).
 * A Profil csoport csak akkor látszik, ha már van fiók és név (az onboarding előtt nincs).
 */
export function SettingsScreen({ onEditDisplayName }: SettingsScreenProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const { data: profile } = useMyProfile();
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
      {profile?.displayName ? (
        <SettingsSection title={t('settings.sections.profile')}>
          <Pressable
            accessibilityRole="button"
            accessibilityHint={t('profile.displayName.editHint')}
            onPress={onEditDisplayName}
            style={styles.infoRow}
          >
            <AppText>{t('profile.displayName.label')}</AppText>
            <AppText color="accent">{profile.displayName}</AppText>
          </Pressable>
        </SettingsSection>
      ) : null}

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

### `src/features/settings/ui/SettingsScreen.test.tsx`

A régi tesztek az új paramétert kapják (`onEditDisplayName={jest.fn()}`), a végén két új teszt van.

```tsx
import { fireEvent, screen } from '@testing-library/react-native';

import { keyValueStorage } from '@/infrastructure/storage/keyValueStorage';
import { useLanguageStore } from '@/shared/i18n';
import { DEFAULT_ACCENT, DEFAULT_THEME_MODE, useThemeStore } from '@/shared/theme';
import { createFakeServices, makeProfile } from '@/test-utils/fakeServices';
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
    await renderWithProviders(<SettingsScreen onEditDisplayName={jest.fn()} />);

    expect(screen.getByRole('header', { name: 'Megjelenés' })).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Nyelv' })).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Névjegy' })).toBeTruthy();
    // Nem éles környezetben a verzió mellett a környezet neve is látszik
    expect(screen.getByText('1.2.3 · development')).toBeTruthy();
  });

  it('a téma kiválasztása azonnal érvényes, és a telefonra mentődik', async () => {
    await renderWithProviders(<SettingsScreen onEditDisplayName={jest.fn()} />);

    await fireEvent.press(screen.getByRole('radio', { name: 'Sötét' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Türkiz' }));

    expect(useThemeStore.getState()).toMatchObject({ mode: 'dark', accent: 'teal' });
    expect(keyValueStorage.getItem('aura.theme')).toContain('"mode":"dark"');
    expect(screen.getByRole('radio', { name: 'Sötét' })).toBeChecked();
  });

  it('nyelvváltáskor az egész képernyő átvált, és a választás mentődik', async () => {
    await renderWithProviders(<SettingsScreen onEditDisplayName={jest.fn()} />);

    // Magyar felületen a nyelv saját neve alatt a magyar neve is ott van
    await fireEvent.press(screen.getByRole('radio', { name: 'English, Angol' }));

    expect(useLanguageStore.getState().preference).toBe('en');
    expect(screen.getByRole('header', { name: 'Appearance' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'English' })).toBeChecked();
    expect(keyValueStorage.getItem('aura.language')).toContain('"preference":"en"');
  });

  it('a „Rendszer” alatt látszik, milyen nyelvet választ a telefon', async () => {
    await renderWithProviders(<SettingsScreen onEditDisplayName={jest.fn()} />);

    // A jest-expo „telefonja” angol nyelvű
    expect(
      screen.getByRole('radio', { name: 'Rendszer, A telefon nyelvét követi (most: English)' }),
    ).toBeTruthy();
  });

  it('fiók nélkül nincs Profil csoport', async () => {
    await renderWithProviders(<SettingsScreen onEditDisplayName={jest.fn()} />);

    expect(screen.queryByRole('header', { name: 'Profil' })).toBeNull();
  });

  it('bejelentkezve látszik a név, és megnyomva a névváltoztatásra visz', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ displayName: 'Csendes Bagoly' }),
    });
    const onEditDisplayName = jest.fn();
    await renderWithProviders(<SettingsScreen onEditDisplayName={onEditDisplayName} />, {
      services,
    });

    expect(await screen.findByRole('header', { name: 'Profil' })).toBeTruthy();
    await fireEvent.press(screen.getByText('Csendes Bagoly'));

    expect(onEditDisplayName).toHaveBeenCalledTimes(1);
  });
});
```

### `src/app/settings/index.tsx`

```tsx
import { Stack, useRouter } from 'expo-router';

import { SettingsScreen } from '@/features/settings/ui/SettingsScreen';
import { useTranslation } from '@/shared/i18n';

/**
 * Útvonal: aura://settings
 * Vékony képernyő: csak a fejlécet állítja be és a navigációt köti be, a tartalom a settings
 * feature-ben van.
 */
export default function SettingsRoute() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <>
      {/* Itt (és csak itt) látszik a fejléc a címmel és a „vissza” nyíllal */}
      <Stack.Screen options={{ headerShown: true, title: t('settings.title') }} />
      <SettingsScreen onEditDisplayName={() => router.push('/settings/display-name')} />
    </>
  );
}
```

### `src/app/settings/display-name.tsx`

```tsx
import { Stack, useRouter } from 'expo-router';

import { ChangeDisplayNameScreen } from '@/features/profile/ui/ChangeDisplayNameScreen';
import { useTranslation } from '@/shared/i18n';

/**
 * Útvonal: aura://settings/display-name
 * Névváltoztatás. Mentés után visszalép a Beállításokra.
 */
export default function DisplayNameRoute() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: t('profile.displayName.label') }} />
      <ChangeDisplayNameScreen onDone={() => router.back()} />
    </>
  );
}
```

### `src/features/onboarding/application/useCompleteOnboarding.ts`

Az onboarding „use case”-e. A lényeg az első `if`: **új fiók csak `signedOut` állapotban** nyílik. Ha a név legutóbb foglalt volt, a felhasználó már be van jelentkezve, és a második próbálkozás ugyanazt a fiókot használja (ezt az `OnboardingScreen.test.tsx` ellenőrzi).

```ts
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useServices } from '@/core/di/ServiceProvider';
import { AppError } from '@/core/errors/AppError';
import { useSession } from '@/features/auth/application/SessionProvider';
import { profileKeys } from '@/features/profile/application/profileQueries';

/**
 * Az onboarding befejezése: ha még nincs fiók, nyit egy anonimot, majd beállítja a nevet.
 *
 * A fiók csak itt, a „Kezdjük” gombra jön létre, nem már az app első indításakor. Így aki
 * csak belenéz az appba, annak nem marad üres fiókja a szerveren.
 *
 * ⚠️ Új fiókot CSAK kijelentkezett állapotban nyitunk. Ha már van fiók (pl. legutóbb a név
 * foglalt volt), ugyanazt használjuk tovább.
 */
export function useCompleteOnboarding() {
  const { auth, profiles } = useServices();
  const { session } = useSession();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (name: string) => {
      if (session.status === 'signedOut') {
        await auth.signInAnonymously();
      } else if (session.status !== 'signedIn') {
        // Ide elvileg nem juthatunk (az onboarding ilyenkor nem látszik), de ha mégis:
        // inkább hiba, mint egy második fiók
        throw new AppError(
          'NETWORK',
          `Ismeretlen munkamenet (${session.status}), nem nyitunk fiókot.`,
        );
      }
      return profiles.updateDisplayName(name);
    },
    // A frissített profillal az app magától továbblép az onboardingról (lásd useAppGate)
    onSuccess: () => queryClient.invalidateQueries({ queryKey: profileKeys.all }),
  });
}
```

### `src/features/onboarding/application/useAppGate.ts`

A kapuőr: a [döntési fa](#hogyan-áll-össze) kódban. Két apróság:

- A `useEffect` a „fiók már nem létezik” esetben kijelentkezik. Ez mellékhatás (a szerverhez fordul), ezért nem a renderelés közben, hanem effektben fut.
- **A hibát az `errorUpdatedAt` jelzi, nem az `isError`.** Újrapróbáláskor a TanStack Query (amíg még nincs adat) „töltődő” állapotba lép, és az `isError` hamis lesz. Ha erre néznénk, a kapuőr egy pillanatra `loading`-ot mondana, és a navigáció az onboardingot mutatná egy már bejelentkezett felhasználónak. Az `errorUpdatedAt` (az utolsó hiba ideje) viszont megmarad, így újrapróbálás közben végig a hibaképernyő látszik.

```ts
import { useEffect } from 'react';

import { useServices } from '@/core/di/ServiceProvider';
import { useSession } from '@/features/auth/application/SessionProvider';
import { useMyProfile } from '@/features/profile/application/profileQueries';

/**
 * Mit mutasson az app?
 * - `loading`: még nem tudjuk (induláskor ilyenkor a splash látszik);
 * - `error`: nem érjük el a szervert; a `retry` újrapróbálja;
 * - `onboarding`: nincs fiók, vagy még nincs neve;
 * - `ready`: van fiók és név: jöhet maga az app.
 */
export type AppGate =
  | { status: 'loading' }
  | { status: 'error'; retry: () => Promise<unknown> }
  | { status: 'onboarding' }
  | { status: 'ready' };

/**
 * A „kapuőr”: a munkamenet és a profil alapján eldönti, mit mutasson az app.
 * A navigáció (src/app/_layout.tsx) ez alapján engedi vagy tiltja az egyes képernyőket.
 */
export function useAppGate(): AppGate {
  const { auth } = useServices();
  const { session, retry } = useSession();
  const profile = useMyProfile();

  // Be vagyunk jelentkezve, de a szerver szerint nincs ilyen profil: a fiókot törölték
  // (fejlesztés közben pl. egy `db reset` után). Kijelentkezünk, és jön az onboarding.
  const accountMissing = session.status === 'signedIn' && profile.data === null;

  useEffect(() => {
    if (accountMissing) {
      void auth.signOut();
    }
  }, [accountMissing, auth]);

  switch (session.status) {
    case 'loading':
      return { status: 'loading' };
    case 'unreachable':
      return { status: 'error', retry };
    case 'signedOut':
      return { status: 'onboarding' };
    case 'signedIn':
      if (profile.data) {
        return profile.data.displayName ? { status: 'ready' } : { status: 'onboarding' };
      }
      // Még nincs adat, és a lekérdezés már legalább egyszer hibára futott (pl. nincs internet).
      // Az `errorUpdatedAt` újrapróbálás közben is megmarad (az `isError` nem), így addig is a
      // hibaképernyő látszik, és nem villan fel az onboarding egy bejelentkezett felhasználónak.
      if (profile.errorUpdatedAt > 0) {
        return { status: 'error', retry: profile.refetch };
      }
      // Még töltődik, vagy épp kijelentkezünk (accountMissing)
      return { status: 'loading' };
  }
}
```

### `src/features/onboarding/application/useAppGate.test.tsx`

Mind a hat ág a fenti döntési fa szerint, és egy hetedik teszt az újrapróbálás közbeni állapotra. A `retry` segédfüggvény azért kell, mert a `retry` csak `error` állapotban létezik: a TypeScript így tudja, hogy meghívható.

Az újrapróbálásos teszt a lekérést szándékosan „lógva” hagyja (`finishLoading`), és megvárja, hogy a hook tényleg lássa a töltést (`isFetching`). Erre azért van szükség, mert a TanStack Query egy hajszálnyi késéssel (`setTimeout(0)`) szól a Reactnak: ha a teszt azonnal ellenőrizne, még a régi állapotot látná, és a hibát sem venné észre. Ez a teszt a javítás előtti kóddal elbukik (`loading`-ot kap `error` helyett).

```tsx
import { act, waitFor } from '@testing-library/react-native';

import { AppError } from '@/core/errors/AppError';
import { useMyProfile } from '@/features/profile/application/profileQueries';
import type { Profile } from '@/features/profile/domain/Profile';
import { createFakeServices, makeProfile } from '@/test-utils/fakeServices';
import { renderHookWithProviders } from '@/test-utils/renderWithProviders';

import { type AppGate, useAppGate } from './useAppGate';

/** Megnyomja az „Újrapróbálás”-t (csak `error` állapotban van ilyen). */
async function retry(gate: AppGate) {
  if (gate.status !== 'error') {
    throw new Error(`error állapotot vártunk, de ez jött: ${gate.status}`);
  }
  await act(() => gate.retry());
}

describe('useAppGate', () => {
  it('fiók nélkül: onboarding', async () => {
    const { result } = await renderHookWithProviders(() => useAppGate());

    await waitFor(() => {
      expect(result.current.status).toBe('onboarding');
    });
  });

  it('van fiók és név: ready', async () => {
    const services = createFakeServices({ signedInAs: makeProfile() });

    const { result } = await renderHookWithProviders(() => useAppGate(), { services });

    await waitFor(() => {
      expect(result.current.status).toBe('ready');
    });
  });

  it('van fiók, de még nincs neve: onboarding (új fiók nélkül)', async () => {
    const services = createFakeServices({ signedInAs: makeProfile({ displayName: null }) });

    const { result } = await renderHookWithProviders(() => useAppGate(), { services });

    await waitFor(() => {
      expect(result.current.status).toBe('onboarding');
    });
    expect(services.auth.signInAnonymously).not.toHaveBeenCalled();
  });

  it('elérhetetlen szerver mentett fiókkal: hiba, majd újrapróbálás után ready', async () => {
    const services = createFakeServices({ signedInAs: makeProfile() });
    services.auth.restoreSession.mockResolvedValueOnce({ status: 'unreachable' });

    const { result } = await renderHookWithProviders(() => useAppGate(), { services });
    await waitFor(() => {
      expect(result.current.status).toBe('error');
    });

    await retry(result.current);

    await waitFor(() => {
      expect(result.current.status).toBe('ready');
    });
  });

  it('a profil nem tölthető be: hiba, majd újrapróbálás után ready', async () => {
    const services = createFakeServices({ signedInAs: makeProfile() });
    services.profiles.getProfile.mockRejectedValueOnce(new AppError('NETWORK', 'Nincs internet'));

    const { result } = await renderHookWithProviders(() => useAppGate(), { services });
    await waitFor(() => {
      expect(result.current.status).toBe('error');
    });

    await retry(result.current);

    await waitFor(() => {
      expect(result.current.status).toBe('ready');
    });
  });

  it('újrapróbálás közben is a hibaképernyő marad (nem villan fel az onboarding)', async () => {
    const services = createFakeServices({ signedInAs: makeProfile() });
    services.profiles.getProfile.mockRejectedValueOnce(new AppError('NETWORK', 'Nincs internet'));
    // A kapuőr mellett a profil lekérésének állapotát is figyeljük (ugyanazt a lekérdezést látják)
    const { result } = await renderHookWithProviders(
      () => ({ gate: useAppGate(), profile: useMyProfile() }),
      { services },
    );
    await waitFor(() => {
      expect(result.current.gate.status).toBe('error');
    });

    // A második lekérés addig „lóg”, amíg a teszt el nem engedi (mint egy lassú hálózat)
    let finishLoading: (profile: Profile) => void = () => {};
    services.profiles.getProfile.mockImplementationOnce(
      () => new Promise((resolve) => (finishLoading = resolve)),
    );
    const gate = result.current.gate;
    if (gate.status !== 'error') {
      throw new Error('error állapotot vártunk');
    }
    // Elindítjuk az újrapróbálást, de nem várjuk meg (a lekérés most „lóg”)
    let retrying: Promise<unknown> = Promise.resolve();
    await act(async () => {
      retrying = gate.retry();
    });

    // Amíg a lekérés fut, végig a hibaképernyő látszik
    await waitFor(() => {
      expect(result.current.profile.isFetching).toBe(true);
    });
    expect(result.current.gate.status).toBe('error');

    await act(async () => {
      finishLoading(makeProfile());
      await retrying;
    });
    await waitFor(() => {
      expect(result.current.gate.status).toBe('ready');
    });
  });

  it('a szerveren már nincs meg a fiók (pl. db reset után): kijelentkezik, és onboarding jön', async () => {
    const services = createFakeServices({ signedInAs: makeProfile() });
    services.profiles.getProfile.mockResolvedValueOnce(null);

    const { result } = await renderHookWithProviders(() => useAppGate(), { services });

    await waitFor(() => {
      expect(result.current.status).toBe('onboarding');
    });
    expect(services.auth.signOut).toHaveBeenCalledTimes(1);
  });
});
```

### `src/features/onboarding/ui/OnboardingScreen.tsx`

```tsx
import { StyleSheet, View } from 'react-native';

import { DisplayNameForm } from '@/features/profile/ui/DisplayNameForm';
import { useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Button, Screen } from '@/shared/ui';

import { useCompleteOnboarding } from '../application/useCompleteOnboarding';

export type OnboardingScreenProps = {
  /** A Beállítások megnyitása (a nyelv és a téma már a fiók létrehozása előtt állítható) */
  onOpenSettings: () => void;
};

/**
 * Az első képernyő: üdvözlés, és a név kiválasztása (véletlen álnév 🎲 vagy saját név).
 * A „Kezdjük” gomb hozza létre az anonim fiókot, és menti el a nevet.
 */
export function OnboardingScreen({ onOpenSettings }: OnboardingScreenProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const completeOnboarding = useCompleteOnboarding();

  return (
    <Screen scroll>
      <View style={styles.header}>
        <AppText variant="display" color="accent">
          {t('common.appName')}
        </AppText>
        <AppText color="textSecondary">{t('home.tagline')}</AppText>
      </View>

      <AppText>{t('onboarding.intro')}</AppText>

      <DisplayNameForm
        label={t('onboarding.nameLabel')}
        submitLabel={t('onboarding.start')}
        onSubmit={completeOnboarding.mutateAsync}
      />

      <Button
        title={t('settings.title')}
        variant="ghost"
        onPress={onOpenSettings}
        style={styles.settings}
      />
    </Screen>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    header: {
      gap: theme.spacing.xs,
      marginTop: theme.spacing.xl,
    },
    settings: {
      alignSelf: 'center',
    },
  });
```

### `src/features/onboarding/ui/OnboardingScreen.test.tsx`

A `jest.spyOn(Math, 'random').mockReturnValue(0)` miatt a „véletlen” álnév mindig „Csendes Bagoly”, így a teszt kiszámítható. Az `afterEach` visszaállítja az igazi `Math.random`-ot.

```tsx
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { AppError } from '@/core/errors/AppError';
import { createFakeServices, makeProfile } from '@/test-utils/fakeServices';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { OnboardingScreen } from './OnboardingScreen';

/** A névmező (a címkéje alapján). */
const nameField = () => screen.getByLabelText('Hogyan szólítsunk?');
const pressStart = () => fireEvent.press(screen.getByRole('button', { name: 'Kezdjük' }));

describe('OnboardingScreen', () => {
  beforeEach(() => {
    // A „véletlen” álnév így mindig „Csendes Bagoly” (a listák első szavai)
    jest.spyOn(Math, 'random').mockReturnValue(0);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('véletlen álnévvel indul, és a 🎲 gomb újat ad', async () => {
    await renderWithProviders(<OnboardingScreen onOpenSettings={jest.fn()} />);
    expect(nameField()).toHaveDisplayValue('Csendes Bagoly');

    jest.spyOn(Math, 'random').mockReturnValue(0.999);
    await fireEvent.press(screen.getByRole('button', { name: 'Másik véletlen név' }));

    expect(nameField()).toHaveDisplayValue('Mosolygós Bálna');
  });

  it('a „Kezdjük” anonim fiókot nyit, és elmenti a nevet', async () => {
    const services = createFakeServices();
    await renderWithProviders(<OnboardingScreen onOpenSettings={jest.fn()} />, { services });

    await pressStart();

    await waitFor(() => {
      expect(services.profiles.updateDisplayName).toHaveBeenCalledWith('Csendes Bagoly');
    });
    expect(services.auth.signInAnonymously).toHaveBeenCalledTimes(1);
  });

  it('a hibás nevet már beküldés előtt jelzi, és nem nyit fiókot', async () => {
    const services = createFakeServices();
    await renderWithProviders(<OnboardingScreen onOpenSettings={jest.fn()} />, { services });

    await fireEvent.changeText(nameField(), 'ab');
    await pressStart();

    expect(screen.getByText('Legalább 3 karakter legyen.')).toBeTruthy();
    expect(services.auth.signInAnonymously).not.toHaveBeenCalled();
  });

  it('foglalt saját névnél szól, és az új próbálkozáshoz nem nyit második fiókot', async () => {
    const services = createFakeServices({
      otherProfiles: [makeProfile({ id: 'other', displayName: 'Bátor Róka' })],
    });
    await renderWithProviders(<OnboardingScreen onOpenSettings={jest.fn()} />, { services });

    await fireEvent.changeText(nameField(), 'bátor róka');
    await pressStart();
    expect(
      await screen.findByText('Ezt a nevet már valaki használja. Próbálj egy másikat.'),
    ).toBeTruthy();

    await fireEvent.changeText(nameField(), 'Bátor Sün');
    await pressStart();

    await waitFor(() => {
      expect(services.profiles.updateDisplayName).toHaveBeenLastCalledWith('Bátor Sün');
    });
    expect(services.auth.signInAnonymously).toHaveBeenCalledTimes(1);
  });

  it('ha a felajánlott álnév foglalt, kap egy újat (számmal), és szólunk neki', async () => {
    const services = createFakeServices({
      otherProfiles: [makeProfile({ id: 'other', displayName: 'Csendes Bagoly' })],
    });
    await renderWithProviders(<OnboardingScreen onOpenSettings={jest.fn()} />, { services });

    await pressStart();

    expect(
      await screen.findByText('Ez a név már foglalt volt, ezért kaptál egy újat.'),
    ).toBeTruthy();
    expect(nameField()).toHaveDisplayValue('Csendes Bagoly 10');
  });

  it('hálózati hibánál érthető üzenetet mutat', async () => {
    const services = createFakeServices();
    services.auth.signInAnonymously.mockRejectedValueOnce(new AppError('NETWORK', 'fetch failed'));
    await renderWithProviders(<OnboardingScreen onOpenSettings={jest.fn()} />, { services });

    await pressStart();

    expect(
      await screen.findByText(
        'Nem érjük el a szervert. Ellenőrizd az internetkapcsolatot, és próbáld újra.',
      ),
    ).toBeTruthy();
  });

  it('a Beállítások már fiók nélkül is megnyitható', async () => {
    const onOpenSettings = jest.fn();
    await renderWithProviders(<OnboardingScreen onOpenSettings={onOpenSettings} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Beállítások' }));

    expect(onOpenSettings).toHaveBeenCalledTimes(1);
  });
});
```

### `src/features/onboarding/ui/StartupErrorScreen.tsx`

```tsx
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Button, Screen } from '@/shared/ui';

export type StartupErrorScreenProps = {
  /** Újrapróbálás. Amíg fut, a gombon töltésjelző pörög */
  onRetry: () => Promise<unknown>;
};

/**
 * Induláskor látszik, ha van fiók, de nem érjük el a szervert (nincs internet, vagy
 * fejlesztés közben nem fut a helyi Supabase). A fiók megmarad: újrapróbálás után az app
 * ott folytatódik, ahol abbamaradt.
 */
export function StartupErrorScreen({ onRetry }: StartupErrorScreenProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const [retrying, setRetrying] = useState(false);

  const retry = async () => {
    setRetrying(true);
    try {
      await onRetry();
    } finally {
      setRetrying(false);
    }
  };

  return (
    <Screen style={styles.container}>
      <AppText variant="title" align="center">
        {t('startup.title')}
      </AppText>
      <AppText color="textSecondary" align="center">
        {t('startup.message')}
      </AppText>
      <Button
        title={t('startup.retry')}
        loading={retrying}
        onPress={() => void retry()}
        style={styles.button}
      />
    </Screen>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      justifyContent: 'center',
      gap: theme.spacing.md,
    },
    button: {
      alignSelf: 'center',
      marginTop: theme.spacing.md,
    },
  });
```

### `src/app/_layout.tsx`

A legtöbb változás itt van:

- **Kompozíciós gyökér:** a `services` objektum az egyetlen hely, ahol eldől, hogy az interfészek mögött a Supabase dolgozik.
- **Providerek:** a nyelv és a téma kívül van, hogy a hibaképernyő is a jó nyelven és színekkel jelenjen meg.
- **Splash:** a `preventAutoHideAsync()` a fájl betöltésekor fut (nem a komponensben, mert ott már késő lehet), a `hide()` pedig akkor, amikor a kapuőr már tudja, mit kell mutatni.
- **Védett képernyők:** a `Stack.Protected` csoportok. A Beállítások (`settings/index`) mindkét esetben elérhető, a névváltoztatás (`settings/display-name`) csak névvel.

> A betöltés alatt a navigáció már fut a háttérben (az onboardinggal), csak a splash takarja. Ha kiderül, hogy van név, a kapuőr `ready`-t mond, és az Expo Router átlép a kezdőképernyőre, mielőtt a splash eltűnne. Ezt így ajánlja az Expo dokumentációja is: a navigációt nem szabad betöltés közben „kivenni”.

```tsx
import { SplashScreen, Stack } from 'expo-router';
import { useEffect } from 'react';

import { env } from '@/core/config/env';
import { ServiceProvider, type Services } from '@/core/di/ServiceProvider';
import { createLogger } from '@/core/logger/logger';
import { QueryProvider } from '@/core/query/QueryProvider';
import { SessionProvider } from '@/features/auth/application/SessionProvider';
import { createSupabaseAuthService } from '@/features/auth/data/supabaseAuthService';
import { useAppGate } from '@/features/onboarding/application/useAppGate';
import { StartupErrorScreen } from '@/features/onboarding/ui/StartupErrorScreen';
import { createSupabaseProfileRepository } from '@/features/profile/data/supabaseProfileRepository';
import { supabase } from '@/infrastructure/supabase/client';
import { logSupabaseDiagnostics } from '@/infrastructure/supabase/devDiagnostics';
import { I18nProvider } from '@/shared/i18n';
import { ThemeProvider, useTheme } from '@/shared/theme';

const logger = createLogger('RootLayout');

logger.info('Az alkalmazás elindult', { appEnv: env.EXPO_PUBLIC_APP_ENV });

// Az indítóképernyő (splash) addig marad, amíg ki nem derül, mit kell mutatni (lásd RootNavigator).
// Így nem villan fel az onboarding annak, aki már be van jelentkezve.
void SplashScreen.preventAutoHideAsync();

// Fejlesztés közben induláskor ellenőrizzük a backend-kapcsolatot (az eredmény a terminálban látszik)
if (__DEV__) {
  void logSupabaseDiagnostics();
}

/**
 * Kompozíciós gyökér: itt dől el, melyik interfész mögött melyik megvalósítás dolgozik.
 * Az app a Supabase-t használja, a tesztek ugyanezeket az interfészeket memóriában működő
 * „ál” változatokkal kapják meg (test-utils/fakeServices.ts).
 */
const services: Services = {
  auth: createSupabaseAuthService(supabase),
  profiles: createSupabaseProfileRepository(supabase),
};

/**
 * Gyökér elrendezés – minden képernyő ebbe ágyazódik.
 * Itt vannak a globális providerek: nyelv, téma, adatlekérés, szolgáltatások, munkamenet.
 */
export default function RootLayout() {
  return (
    <I18nProvider>
      <ThemeProvider>
        <QueryProvider>
          <ServiceProvider services={services}>
            <SessionProvider>
              <RootNavigator />
            </SessionProvider>
          </ServiceProvider>
        </QueryProvider>
      </ThemeProvider>
    </I18nProvider>
  );
}

/**
 * A navigáció. A „kapuőr” (useAppGate) alapján dönti el, mely képernyők érhetők el:
 * - név nélkül csak az onboarding (és a Beállítások),
 * - névvel minden más, az onboarding viszont már nem.
 * Ha egy képernyő elérhetetlenné válik, az Expo Router magától továbblép.
 *
 * ⚠️ Ez csak a felületet rendezi. A valódi védelmet a szerver adja (RLS, 6. feladat).
 */
function RootNavigator() {
  const theme = useTheme();
  const gate = useAppGate();

  useEffect(() => {
    if (gate.status !== 'loading') {
      SplashScreen.hide();
    }
  }, [gate.status]);

  if (gate.status === 'error') {
    return <StartupErrorScreen onRetry={gate.retry} />;
  }

  const onboarded = gate.status === 'ready';

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        // A téma színei: így képernyőváltáskor nem villan fehéren a sötét téma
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
    >
      {/* Csak fiók és név nélkül */}
      <Stack.Protected guard={!onboarded}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>

      {/* Csak névvel */}
      <Stack.Protected guard={onboarded}>
        <Stack.Screen name="index" />
        <Stack.Screen name="settings/display-name" />
        <Stack.Screen name="design-system" />
      </Stack.Protected>

      {/* Mindig: a nyelv és a téma már az onboarding előtt is állítható */}
      <Stack.Screen name="settings/index" />
    </Stack>
  );
}
```

### `src/app/onboarding.tsx`

```tsx
import { useRouter } from 'expo-router';

import { OnboardingScreen } from '@/features/onboarding/ui/OnboardingScreen';

/**
 * Útvonal: aura://onboarding
 * Csak addig érhető el, amíg nincs fiók vagy név (lásd _layout.tsx). A név mentése után az
 * app magától továbblép a kezdőképernyőre.
 */
export default function OnboardingRoute() {
  const router = useRouter();
  return <OnboardingScreen onOpenSettings={() => router.push('/settings')} />;
}
```

### `src/app/index.tsx`

```tsx
import { useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';

import { useMyProfile } from '@/features/profile/application/profileQueries';
import { useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Button, Screen } from '@/shared/ui';

/** Ideiglenes kezdőképernyő (a 10. feladatban a hostlista váltja fel). */
export default function HomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const styles = useThemedStyles(createStyles);
  const { data: profile } = useMyProfile();

  return (
    <Screen style={styles.container}>
      <AppText variant="display" color="accent">
        {t('common.appName')}
      </AppText>
      {profile?.displayName ? (
        <AppText variant="heading">{t('home.greeting', { name: profile.displayName })}</AppText>
      ) : null}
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

### `src/__tests__/HomeScreen.test.tsx`

```tsx
import { fireEvent, screen } from '@testing-library/react-native';

import HomeScreen from '@/app/index';
import { createFakeServices, makeProfile } from '@/test-utils/fakeServices';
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

  it('a nevén köszönti a felhasználót', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ displayName: 'Csendes Bagoly' }),
    });

    await renderWithProviders(<HomeScreen />, { services });

    expect(await screen.findByText('Szia, Csendes Bagoly!')).toBeTruthy();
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

### `src/core/README.md`

```markdown
# core

Az egész alkalmazásban használt, **feature-független** alapok:

- `config/` – környezeti beállítások betöltése és ellenőrzése
- `errors/` – egységes hibatípus (`AppError`)
- `logger/` – naplózás
- `di/` – az app szolgáltatásai egy helyen (`ServiceProvider`, `useServices`) – 7. feladat
- `query/` – a szerveradatok gyorsítótára (TanStack Query: `QueryProvider`) – 7. feladat

**Szabály:** a `core` nem importálhat semmit a `features/` mappából. A feature-ök a saját
szolgáltatásukat maguk veszik fel a `Services` típusba (`declare module '@/core/di/ServiceProvider'`,
lásd pl. `features/auth/domain/AuthService.ts`).
```

### `src/features/README.md`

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

**Feature-ök közötti hivatkozás:** egy feature használhatja egy másik `application/` hookjait,
`domain/` típusait vagy `ui/` komponenseit, de csak egy irányban: körbe nem hivatkozhatnak
egymásra (pl. `onboarding → profile → auth`, visszafelé soha).

| Feature           | Tartalom                                                            | Feladat |
| ----------------- | ------------------------------------------------------------------- | ------- |
| `design-showcase` | Fejlesztői nézet az alap komponensekről                             | 2.      |
| `settings`        | Beállítások képernyő                                                | 4., 7.  |
| `auth`            | Bejelentkezés, munkamenet (`SessionProvider`, `useSession`)         | 7.      |
| `profile`         | Profil, felhasználónév, véletlen álnév, névváltoztatás              | 7.      |
| `onboarding`      | Első indítás: névválasztás, a „kapuőr” (`useAppGate`), hibaképernyő | 7.      |
```

### `src/infrastructure/README.md`

```markdown
# infrastructure

Külső rendszerek **technikai** beállítása és illesztése (Adapter minta):

- `storage/` – tárolás a telefonon – 4., 5. feladat
  - `keyValueStorage` – egyszerű kulcs–érték tár (expo-sqlite) a beállításokhoz
  - `secureSessionStorage` – titkosított tár a bejelentkezési munkamenethez (AES-256-GCM, a kulcs a Keychainben / Keystore-ban)
- `supabase/` – a Supabase kliens, a generált adatbázis-típusok (`npm run db:types`) és a fejlesztői kapcsolat-ellenőrzés – 5. feladat
  - `errors.ts` – a Supabase hibáit az app saját hibatípusára (`AppError`) fordítja – 7. feladat
- ML Kit, LiveKit, push értesítések – később

**Szabály:** képernyők és komponensek nem importálnak innen közvetlenül –
csak a feature-ök `data/` rétege, a store-ok mentése (Zustand `persist`) és a
kompozíciós gyökér (DI, `src/app/_layout.tsx`).

**A `database.types.ts`-t soha ne szerkeszd kézzel:** az `npm run db:types` minden
futáskor felülírja.
```

### `supabase/README.md`

```markdown
# supabase

A backend „forráskódja”: az adatbázis szerkezete és a jogosultsági tesztek.

- `config.jsonc` – a helyi Supabase beállításai – 5. feladat (anonim belépés: 7. feladat)
- `migrations/` – az adatbázis szerkezete, időrendben (SQL) – 6. feladattól
- `tests/database/` – pgTAP tesztek: ki mit láthat és módosíthat – 6. feladattól
  - `00_security_baseline` – minden táblára és függvényre érvényes alapszabályok

**Egy már feltöltött (a felhőbe `db push`-olt) migrációt soha ne módosíts.**
Ha javítani kell, írj egy új migrációt.

## Gyakori parancsok

| Parancs                                  | Mit csinál?                                                                      |
| ---------------------------------------- | -------------------------------------------------------------------------------- |
| `npx supabase migration new <név>`       | Új, üres migrációs fájl a `migrations/` mappában                                 |
| `npx supabase db reset`                  | A helyi adatbázist újraépíti az összes migrációból. **A helyi adatok törlődnek** |
| `npx supabase test db`                   | Lefuttatja a teszteket a helyi adatbázison                                       |
| `npx supabase issues --severity warning` | Biztonsági és teljesítmény-figyelmeztetések a helyi adatbázisra                  |
| `npm run db:types`                       | Frissíti az app TypeScript típusait (`database.types.ts`)                        |
| `npx supabase db push --remote`          | Feltölti a felhős projektbe a még hiányzó migrációkat. Csak a `main` ágról       |

## Ellenőrzőlista új táblához

1. `alter table … enable row level security;`
2. `revoke all on table … from anon, authenticated, service_role;` – a tábla „nulláról” indul.
3. Célzott `grant`, csak az `authenticated` szerepkörnek, és csak amit az app tényleg használ.
   Íráshoz oszlopszintű `grant update (oszlop, …)`.
4. RLS szabály (policy) minden engedélyezett műveletre. Admin-művelethez:
   `(select private.is_admin()) and (select private.has_aal2())`.
5. Ha az admin írhatja: naplózó trigger (`private.write_audit_log()`).
6. Új függvény: mindig `set search_path = ''`, és `grant execute … to authenticated`
   (alapból senki nem futtathatja). `security definer` csak akkor, ha muszáj.
7. pgTAP teszt: mit lát és mit nem az anonim, a host és az admin (2FA-val és nélküle).
8. `npx supabase db reset`, `npx supabase test db`, `npm run db:types`.
```

---

## 6. Ellenőrzés / Definition of Done

Akkor vagy kész, ha **minden** pont teljesül:

- [ ] `npm run validate`: végig zöld, **`Test Suites: 30 passed`**, **`Tests: 181 passed`**.
- [ ] A telefonon az első indításkor az onboarding jön, véletlen álnévvel; a 🎲 új nevet ad; a Beállítások fiók nélkül is megnyílik.
- [ ] A „Kezdjük” után a kezdőképernyő a nevén köszönt, és a Studióban ott a felhasználó: `is_anonymous = true`, `role = anonymous`, a választott névvel.
- [ ] Újratöltés (`r`) után egyből a kezdőképernyő jön, onboarding nélkül.
- [ ] A Beállítások → Profil → Felhasználónév alatt a név megváltoztatható, és a foglalt névre („teszt róka”) hibaüzenet jön.
- [ ] Leállított Supabase-nél legfeljebb kb. 10 másodperc múlva a „Nincs kapcsolat” képernyő jön (nem az onboarding), és újraindítás után az „Újrapróbálás” visszavisz.
- [ ] `npx supabase db reset` után az app az onboardinggal indul.
- [ ] A Pull Requesten **mindkét** CI-ellenőrzés zöld: `validate` és `database`.
- [ ] Az ág be van olvasztva a `main`-be, és helyben törölve van.
- [ ] A felhős `aura-dev` projektben be van kapcsolva az **Allow anonymous sign-ins**, és az anonim belépések korlátja óránként 30.

---

## 7. Commit üzenetek összefoglalója

```text
docs: add task 07 anonymous auth and record auth decisions
chore: enable anonymous sign-ins in local supabase
chore: stop tracking supabase studio snippets
chore: add tanstack query and dependency injection
feat: translate supabase errors and time out stalled requests
feat: add display name rules and random aliases
feat: restore and track the auth session
feat: load and update the profile
feat: change display name from settings
feat: add onboarding with anonymous sign-in
docs: describe auth, profile and onboarding features
Merge pull request #7 from .../feature/auth-anonymous     ← a GitHub készíti
```

---

## 8. Gyakori hibák és megoldásuk

| Tünet                                                                                                  | Ok                                                                                                                                                                             | Megoldás                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| „Kezdjük” után: _„Valami hiba történt”_, a terminálban _„Az anonim belépés ki van kapcsolva …”_        | A `config.jsonc` módosítása után nem indult újra a Supabase                                                                                                                    | `npm run supabase:stop`, majd `npm run supabase:start`. Ellenőrizd, hogy a `config.jsonc`-ban `"enable_anonymous_sign_ins": true` áll                              |
| `typecheck` (vagy `git push`): _„Argument of type '"/settings/display-name"' is not assignable …”_     | A `.expo/types/router.d.ts` még nem ismeri az új útvonalat                                                                                                                     | Indítsd el egyszer az `npx expo start`-ot, várd meg a QR-kódot, állítsd le (Ctrl+C), és futtasd újra a `typecheck`-et                                              |
| Teszt: _„useServices(): hiányzik a ServiceProvider”_ vagy _„useSession(): hiányzik a SessionProvider”_ | A komponenst a sima `render`-rel rajzoltad ki                                                                                                                                  | Komponensnél `renderWithProviders`, hooknál `renderHookWithProviders` kell                                                                                         |
| Teszt után: _„A worker process has failed to exit gracefully …”_                                       | A TanStack Query takarító időzítője a teszt után is fut                                                                                                                        | Nézd meg, hogy a `renderWithProviders`-ben a `queries` **és** a `mutations` alatt is ott a `gcTime: Infinity`                                                      |
| A Metróban: _„Unable to resolve module @tanstack/react-query”_                                         | A Metro a csomag telepítése előtt indult                                                                                                                                       | Állítsd le (Ctrl+C), és indítsd újra: `npx expo start --clear`                                                                                                     |
| Az `npm install` / `npx expo install` kiírja: _„npm warn install-scripts … @parcel/watcher …”_         | Az npm 12 alapból nem futtatja a csomagok telepítő szkriptjeit                                                                                                                 | Nem kell vele foglalkozni: a csomagnak van előre lefordított változata, az app és a tesztek így is működnek                                                        |
| `npm run supabase:start`: _„ImagePrepullError … postgrest:v17.1 … not found”_                          | A `supabase link` vagy egy `--remote` parancs a felhős projekt verzióját a `supabase/.temp/rest-version` fájlba írta, és helyben is azt keresi, de ilyen nyilvános image nincs | Töröld a `supabase/.temp/rest-version` fájlt, és indítsd újra. A `.temp` mappa nincs a gitben, a CI-t nem érinti                                                   |
| Leállított Supabase-nél sokáig csak a splash látszik, a „Nincs kapcsolat” nem jön                      | Hiányzik az időkorlát: a Windows tűzfal eldobja a kéréseket, és a telefon percekig vár                                                                                         | Nézd meg, hogy a `client.ts`-ben ott a `global: { fetch: createFetchWithTimeout(…) }`, és a `useAppGate.ts` az `errorUpdatedAt`-ot figyeli. A Metróban nyomj `r`-t |
| Az app indítás után azonnal a „Nincs kapcsolat” képernyőt mutatja                                      | Nem fut a helyi Supabase, vagy a telefon nem éri el a gépet                                                                                                                    | `npm run supabase:status`. A Metro terminálban a _[Supabase]_ sor megmondja, mi a baj (5. feladat). A telefon és a gép ugyanazon a Wi-Fi-n legyen                  |
| Az „Újrapróbálás” nem csinál semmit, pedig a Supabase már fut                                          | Lejárt belépőjegynél a Supabase kliens egy percig nem próbálja újra a megújítást                                                                                               | Várj egy percet: az app magától továbblép, vagy nyomd meg újra az Újrapróbálást                                                                                    |
| Sárga figyelmeztetés a telefonon / a terminálban: _„AuthRetryableFetchError …”_                        | A Supabase kliens kiírja, hogy nem érte el a szervert                                                                                                                          | Offline próbánál rendben van. Ha a szerver fut, nézd meg a fenti sort („Nincs kapcsolat”)                                                                          |
| `db reset` után az app az onboardinggal indul                                                          | A `db reset` minden fiókot töröl                                                                                                                                               | Ez így van rendjén: a kapuőr kijelentkezett. Csak válassz újra nevet                                                                                               |
| A helyi Supabase-en nem jön a „Túl sok próbálkozás” üzenet, hiába nyitsz sok fiókot                    | A helyi szerver nem érvényesíti az IP-korlátot                                                                                                                                 | Nem hiba. A felhőben működik, az app kezelését az `errors.test.ts` ellenőrzi                                                                                       |
| A billentyűzet eltakarja a „Kezdjük” gombot                                                            | Kis kijelző                                                                                                                                                                    | Görgess lejjebb, vagy nyomd meg a billentyűzet **Kész** gombját: az is beküldi a nevet                                                                             |
| ESLint: _„Calling setState synchronously within an effect …”_                                          | A `SessionProvider`-ben az effekt közvetlenül állít állapotot                                                                                                                  | Másold be újra a teljes fájlt: az állapot csak a `.then(...)` visszahívásban változhat                                                                             |

---

## 9. Mit tanultál?

- Hogyan működik az **anonim belépés** a Supabase-ben, és miért csak a „Kezdjük” gombra nyitunk fiókot.
- Miért kell egy **negyedik munkamenet-állapot** (`unreachable`), és hogyan véd meg a fiók elvesztésétől egy offline indításnál.
- Mire jó a **TanStack Query**: lekérdezés (`useQuery`), módosítás (`useMutation`), kulcs, gyorsítótár, érvénytelenítés.
- Hogyan működik a **Dependency Injection**: interfész a domainben, Supabase-megvalósítás a data rétegben, „ál” változat a tesztekben, és egyetlen hely, ahol eldől, melyik dolgozik.
- Hogyan bővít egy feature egy közös típust anélkül, hogy a `core` függene tőle (**`declare module`**).
- Hogyan véd meg a képernyők között az Expo Router **`Stack.Protected`**, és miért csak kényelmi funkció.
- Miért kell a nevet **egységesíteni** (szóközök, NFC), és miért veszélyesek a **hasonló kinézetű betűk**.
- Hogyan tesztelünk időzítőt **hamis órával** (`jest.useFakeTimers`), és véletlent **rögzített** `Math.random`-mal.
- Miért kell **időkorlát** a hálózati kérésekre, és miért kell egy hibát javító tesztet a **javítás előtti kóddal is** lefuttatni (el kell buknia).

---

## ➡️ Következő feladat előnézete: 8. `feature/auth-staff`

Jön a **hostok és az admin belépése**:

- **rejtett belépés:** Beállítások → Névjegy → 7 koppintás a verziószámra. A Beállítások fiók nélkül is elérhető, így a staff belépés nem hagy maga után fölösleges anonim fiókot;
- **e-mail + jelszó**, és a **TOTP 2FA** (hitelesítő app) bekapcsolása helyben és a felhőben;
- **szerepkör szerinti navigáció:** az anonim, a host és az admin más képernyőket lát (`(anon)` és `(staff)` csoportok);
- **kijelentkezés:** a gyorsítótár (TanStack Query) törlésével, hogy egy megosztott telefonon ne maradjon ott az előző felhasználó adata;
- ⚠️ ha a telefonon már van anonim fiók, a staff belépés átveszi a helyét. Ezt a 8. feladatban jelezzük a felhasználónak (a helyreállító kód a 23. feladatban jön).

> Szólj, ha végeztél (vagy elakadtál), és jöhet a 8. feladat!
