# 8. feladat – Munkatársi belépés és 2FA (`feature/auth-staff`)

|                       |                                |
| --------------------- | ------------------------------ |
| **Git ág**            | `feature/auth-staff`           |
| **Előző feladat**     | 7. `feature/auth-anonymous` ✅ |
| **Következő feladat** | 9. `feature/admin-dashboard`   |
| **Becsült idő**       | 7–9 óra (két részletben is jó) |
| **Nehézség**          | ⭐⭐⭐⭐☆                      |

---

## 1. Cél és miért

Eddig az appot csak anonim felhasználók használhatták. Most jönnek a **munkatársak**: a hostok és az admin. Ők e-mail-címmel és jelszóval lépnek be, egy rejtett úton, és a belépéshez a telefonjuk **hitelesítő appjának 6 jegyű kódja** is kell (2FA).

A feladat végére:

- ✅ **rejtett belépés:** Beállítások → Névjegy → **7 gyors koppintás a verziószámra**, és megnyílik a „Munkatárs belépés”. Az anonim felhasználó ebből semmit nem lát;
- ✅ **e-mail + jelszó**, érthető hibaüzenetekkel. Ha a telefonon már van anonim fiók, az app **figyelmeztet**, hogy a belépés átveszi a helyét;
- ✅ **kötelező 2FA minden munkatársnak:** az első belépéskor a hitelesítő app beállítása (egy linkkel vagy a kulcs begépelésével), utána minden új belépéskor a 6 jegyű kód;
- ✅ **szerepkör szerinti navigáció:** az anonim felhasználó és a munkatárs más képernyőket ér el, a munkatárs a 2FA előtt csak a 2FA képernyőt. Mélylinkkel (deep link) sem lehet átjutni;
- ✅ **kijelentkezés**, a gyorsítótár törlésével. Akkor is törlődik, ha egy másik felhasználó lép be;
- ✅ a szerveren: **magától csak anonim fiók jöhet létre** (Auth hook), a 2FA be van kapcsolva, és a jelszó legalább 12 karakter;
- ✅ **54 új automatikus teszt** az appban (összesen 235) és **6 új adatbázis-teszt** (összesen 56).

**Miért most?** A 9. feladat admin dashboardja csak egy 2FA-val belépett adminnak nyílik meg: az adatbázis már a 6. feladat óta kéri hozzá a 2FA-t (`private.has_aal2()`). A hostok funkciói (10–11. feladat) pedig bejelentkezett hostot feltételeznek.

> 💬 **A meghozott döntések** (az [ARCHITECTURE.md](../ARCHITECTURE.md)-be is bekerültek):
>
> - **A 2FA minden munkatársnak kötelező**, a hostnak is (a te döntésed). A hostok lelki beszélgetéseket olvasnak: egy kiszivárgott jelszó önmagában ne adjon hozzáférést. Az összevetés a [3. fejezetben](#két-döntés-és-a-lehetőségek) van.
> - **Magától csak anonim fiók jöhet létre** (a te döntésed). Egy élő teszt kiderítette, hogy a nyilvános kulccsal ma bárki nyithatna e-mail+jelszavas fiókot. Ezt egy „Before User Created” Auth hook zárja le. A munkatársi fiókot az admin hozza létre.
> - **QR-kód nincs**: a hitelesítő app általában ugyanazon a telefonon van, mint az Aura, és a saját képernyőjét nem tudja beolvasni. Helyette egy link nyitja meg a hitelesítő appot, vagy a kulcsot lehet begépelni.
> - **Kijelentkezni csak munkatársként lehet**, a munkatársi kezdőképernyőről (vagy a 2FA képernyőről). Az anonim felhasználónak nincs kijelentkezés gombja: nincs jelszava, így a fiókja elveszne.

---

## 2. Előfeltételek

- A **7. feladat kész**, be van olvasztva a `main`-be, és a felhős `aura-dev` projektben be van kapcsolva az anonim belépés.
- `npm run validate` a `main` ágon zöld: **`Test Suites: 30 passed`**, **`Tests: 181 passed`**.
- A **Docker Desktop** fut, és a helyi Supabase elindul: `npm run supabase:start`.
- A telefonodon ott az **Expo Go**, és ugyanazon a Wi-Fi-n van, mint a géped.
- A telefonodra telepíts egy **hitelesítő appot**: **Google Authenticator** vagy **Microsoft Authenticator** (Play Áruház / App Store). Bármelyik másik TOTP-app is jó (pl. 2FAS, Aegis).

Új npm csomag **nincs**.

> 💡 **Két részletben is megcsinálhatod.** Az 1–5. lépés az „alap”: a szerver beállításai, a szolgáltatások és a képernyők, csupa teszttel ellenőrizve. A 6–10. lépés a navigáció, a kipróbálás a telefonon, a beolvasztás és a felhő. Az 5. lépés végén (commit után) nyugodtan abbahagyhatod.

---

## 3. Háttértudás (röviden)

| Fogalom                         | Magyarázat                                                                                                                                                                                             |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Kétlépcsős azonosítás (2FA)** | A belépéshez két dolog kell: amit tudsz (a jelszó) és ami nálad van (a telefonod a hitelesítő appal). Aki csak a jelszót szerzi meg, nem jut be                                                        |
| **TOTP**                        | _Time-based One-Time Password_: a hitelesítő app egy titkos kulcsból és a pontos időből 30 másodpercenként új 6 jegyű kódot számol. A szerver ugyanezt számolja, és összeveti. SMS nem kell hozzá      |
| **Hitelesítő app**              | Telefonos app (pl. Google Authenticator), ami a kódokat mutatja. Egy fiókot egy `otpauth://` linkkel vagy a titkos kulcs begépelésével lehet hozzáadni                                                 |
| **Faktor**                      | A Supabase így hívja a beállított hitelesítő appot. „Igazolatlan”, amíg az első helyes kód meg nem érkezik, utána „igazolt”                                                                            |
| **aal1 / aal2**                 | A belépőjegy (token) egyik mezője. `aal1`: csak jelszóval (vagy anonim módon) lépett be, `aal2`: jelszóval **és** kóddal. A szerver ebből tudja, volt-e 2FA, és az app is ebből dönti el, mit mutasson |
| **Auth hook**                   | Saját függvény, amit a Supabase Auth egy esemény előtt meghív. A „Before User Created” hook minden új fiók előtt lefut, és elutasíthatja                                                               |
| **`admin.createUser`**          | Fiók létrehozása admin joggal (a Studio és a Dashboard **Create new user** gombja is ezt hívja). Erre a hook nem fut le, ezért így jöhet létre munkatársi fiók                                         |
| **`redirectTo`**                | A `Stack.Protected` egyik beállítása (Expo Router SDK 58): ha egy képernyő nem érhető el, ide visz. Nálunk mindig az aktuális „kezdőképernyő”                                                          |
| **A gyorsítótár törlése**       | Kijelentkezéskor, vagy ha más lép be, a TanStack Query minden lekért adatot elfelejt (`removeQueries`). Így egy megosztott telefonon nem marad ott az előző felhasználó adata                          |

### Hogyan áll össze?

**Ki mit lát?** A kapuőr (`useAppGate`) döntési fája most a munkatársakkal bővül. Amíg „töltődik”, a splash látszik:

```mermaid
flowchart TD
  S["Az app indul<br/>(splash látszik)"] --> R{"Van mentett<br/>munkamenet?"}
  R -- nincs --> O["Onboarding"]
  R -- "van, de nem érjük el" --> E["Hibaképernyő<br/>„Újrapróbálás”"]
  R -- van --> P{"A profil:<br/>szerepkör?"}
  P -- "anonim, név nélkül" --> O
  P -- "anonim, névvel" --> H["Kezdőképernyő"]
  P -- "host vagy admin" --> A{"A belépés:<br/>aal2?"}
  A -- "aal1 (csak jelszó)" --> T["2FA képernyő"]
  A -- "aal2" --> SH["Munkatársi<br/>kezdőképernyő"]
  T -- "helyes kód" --> SH
```

**Egy munkatárs első belépése.** A jelszó után a 2FA beállítása, majd az első kód emeli a belépést `aal2`-re:

```mermaid
sequenceDiagram
  autonumber
  actor M as Munkatárs
  participant A as App
  participant AU as Supabase Auth
  participant DB as Postgres
  participant HA as Hitelesítő app
  M->>A: Beállítások → 7 koppintás a verziószámra
  M->>A: e-mail + jelszó
  A->>AU: signInWithPassword
  AU-->>A: munkamenet (aal1)
  A->>DB: a profil: host vagy admin?
  A->>A: kapuőr: twoFactor → 2FA képernyő
  M->>A: „Beállítás indítása”
  A->>AU: mfa.enroll (új titkos kulcs)
  A->>HA: otpauth:// link (vagy a kulcs kézzel)
  HA-->>M: 6 jegyű kód
  M->>A: a kód
  A->>AU: mfa.challengeAndVerify
  AU-->>A: új munkamenet (aal2)
  A->>A: kapuőr: staff → munkatársi kezdőképernyő
```

**Ki nyithat fiókot?** Az új Auth hook minden regisztráció előtt lefut:

```mermaid
flowchart LR
  N["Új fiók kérése<br/>(az appból vagy bárhonnan)"] --> H{"Auth hook:<br/>anonim fiók?"}
  H -- igen --> OK["Létrejön<br/>(a trigger elkészíti a profilt)"]
  H -- nem --> NO["Elutasítva:<br/>403 signup_not_allowed"]
  ADM["Admin: Create new user<br/>(admin.createUser)"] --> OK2["Létrejön<br/>(a hook nem fut le)"]
```

### Két döntés (és a lehetőségek)

**Kinek kötelező a 2FA?**

| Lehetőség                     | Előny                                                                                     | Hátrány                                                                                                      |
| ----------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| A) Csak az adminnak           | A hostnak egyszerűbb a belépés                                                            | Egy kiszivárgott host-jelszóval sok lelki beszélgetés olvasható. Kétféle belépési út, több kód és teszt      |
| **B) Minden munkatársnak ✅** | Egyetlen belépési út. Egy ellopott jelszó önmagában semmit nem ér, a szerver is ellenőrzi | A hostnak is kell egy hitelesítő app. Ha elveszti a telefonját, az admin állítja vissza a 2FA-t (9. feladat) |

**Hogyan zárjuk le a nyilvános regisztrációt?**

| Lehetőség                                 | Előny                                                                       | Hátrány                                                                                                                                                     |
| ----------------------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A) A regisztráció kikapcsolása            | Egy kapcsoló                                                                | **Az anonim belépést is letiltja** (élő teszttel kipróbálva: `signup_disabled`). Nem használható                                                            |
| **B) „Before User Created” Auth hook ✅** | Csak az anonim fiók jöhet létre magától, a munkatársit az admin hozza létre | Egy kis SQL függvény (+ teszt) és egy beállítás a Dashboardon. A meghívó e-mail sem használható: a 9. feladat ezért `admin.createUser`-rel hoz létre hostot |
| C) Most semmi, a 29. feladat CAPTCHA-ja   | Nulla munka most                                                            | A CAPTCHA csak lassítja a regisztrációt, nem tiltja                                                                                                         |

### Tíz tudnivaló, ami nem magától értetődő

1. **Az `enable_signup` marad bekapcsolva.** Furcsának tűnhet, de ha kikapcsolnád, az anonim belépés is leállna. A regisztrációt a hook tiltja.
2. **A munkatársi fiókot a Studióban (később a Dashboardon) hozod létre**, a **Create new user** gombbal. A **Send invitation** nem működik: azt is elutasítja a hook. A Studio is ellenőrzi a jelszószabályt: legalább 12 karakter, betű és szám.
3. **A szerepkört SQL-lel kell beállítani.** Az új fiók mindig `anonymous` szerepkört kap (a 6. feladat triggere). Ha ezt elfelejted, az app belépés után szól („Ez nem munkatársi fiók”), és kijelentkezik.
4. **A belépés átveszi a telefonon lévő anonim fiók helyét.** Az anonim fióknak nincs jelszava, ezért ezen a telefonon elvész (az app előtte figyelmeztet). Fejlesztés közben ez rendben van. A 23. feladat helyreállító kódja ezen segít majd.
5. **A 2FA újraindítás után is megmarad.** Az `aal2` a mentett munkamenetben van. Kódot csak kijelentkezés után, vagy egy másik telefonon kell újra beírni.
6. **A telefon órája számít.** A kód a pontos időből készül. Ha a telefonon nincs bekapcsolva az automatikus idő, a kódok hibásak lesznek.
7. **Félbehagyott beállítás.** Ha a beállítás közben kilépsz, a következő „Beállítás indítása” új kulcsot ad. A régit töröld a hitelesítő appból: az már nem érvényes.
8. **A navigáció csak felület.** A szerver a 2FA-t a belépőjegyből látja: az admin-műveletekhez már most `aal2` kell (6. feladat), a host-műveletekhez a 10. feladattól.
9. **A Beállításokból a belépés a Beállítások helyére nyílik** (`router.replace`), és a Beállításokban nincs kijelentkezés gomb (csak a munkatársi kezdőképernyőn és a 2FA képernyőn). Így belépés és kilépés után sem marad egy „árva” képernyő a navigáció alján, ahonnan nincs visszaút.
10. **A `redirectTo` nélkül a Beállítások jönne.** Az Expo Router (SDK 58) egy elérhetetlenné vált képernyő helyett magától a Beállításokra lépne (azt mindenki elérheti). Ezért minden védett csoport `redirectTo`-val az aktuális kezdőképernyőre visz. Ezt egy navigációs teszt (`AppNavigator.test.tsx`) ellenőrzi.

---

## 4. Lépésről lépésre

> 💡 Minden parancsot a **VS Code termináljában** futtass, az `Aura` mappában. A fájlok teljes tartalma az [5. fejezetben](#5-fájlok-részletezése) van. Mindig **másold be az egészet**, ne gépeld újra. A módosított fájloknál is a teljes új tartalmat másold be (az egész régit cseréld le), kivéve ahol a leírás csak egy részletet mutat.

### 1. lépés – Új ág és a feladatleírás

```powershell
git switch main
git pull
git switch -c feature/auth-staff
git add docs
git commit -m "docs: add task 08 staff auth and record staff auth decisions"
```

Az első commit ezt a feladatleírást és az `ARCHITECTURE.md` változásait menti: a 2FA a hostnak is kötelező (szerepkörök), két új döntés (staff belépés, staff fiókok létrehozása), a navigáció szerepkör szerint, a `src/app` mappa leírása `(anon)`/`(staff)` csoportok nélkül, a biztonsági fejezet 3. és 8. pontjának kiegészítése, a dashboard „Hostok” sora, a 8–10. feladat pontosítása az ütemtervben, három új és egy átírt kockázat, és három új szó a szójegyzékben.

### 2. lépés – Csak anonim fiók jöhet létre magától

1. Hozz létre egy új, üres migrációt:

   ```powershell
   npx supabase migration new signup_hook
   ```

   A parancs kiírja az új fájl nevét: `supabase/migrations/<időbélyeg>_signup_hook.sql`. Nyisd meg, és másold bele a [tartalmát](#supabasemigrations_signup_hooksql).

2. Hozd létre a tesztet: `supabase/tests/database/04_signup_hook.test.sql`.
3. Építsd újra a helyi adatbázist, és futtasd a teszteket:

   ```powershell
   npx supabase db reset
   npx supabase test db
   ```

   A végén: **`Files=5, Tests=56`** és **`Result: PASS`**.

   > A `db reset` a helyi fiókokat is törli, a telefonod anonim fiókját is. A 7. feladat óta az app ezt felismeri, és az onboardinggal indul.

4. Frissítsd az app adatbázis-típusait:

   ```powershell
   npm run db:types
   ```

   A `database.types.ts`-ben a `Functions` alatt megjelenik egy új sor: `hook_before_user_created`. (Az app nem hívhatja meg: a függvényt csak a Supabase Auth futtathatja.) A kiírt „unformatted” figyelmeztetéssel nem kell foglalkozni.

```powershell
git add supabase/migrations supabase/tests src/infrastructure/supabase/database.types.ts
git commit -m "feat: allow only anonymous accounts to sign up by themselves"
```

### 3. lépés – A hook, a 2FA és a jelszószabály bekapcsolása helyben

1. Nyisd meg a `supabase/config.jsonc`-t, és írd át **négy helyen** a [módosítás](#supabaseconfigjsonc-módosítás) szerint (mindegyiket a Ctrl+F-fel találod meg: `enable_signup`, `minimum_password_length`, `"hook"`, `"totp"`).
2. A Supabase a beállításokat csak induláskor olvassa be, ezért indítsd újra:

   ```powershell
   npm run supabase:stop
   npm run supabase:start
   ```

3. **Próbáld ki, hogy a hook működik.** Ez a két sor egy „idegen” regisztrációt kísérel meg a nyilvános kulccsal (az első sor a `.env.local`-ból olvassa ki a kulcsot):

   ```powershell
   $key = (Select-String -Path .env.local -Pattern '^EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=(.+)$').Matches[0].Groups[1].Value
   Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:54321/auth/v1/signup" -Headers @{ apikey = $key } -ContentType "application/json" -Body '{"email":"valaki@example.com","password":"Teszt-jelszo-123"}'
   ```

   Elvárt: piros hibaüzenet, az elején ezzel: `Invoke-RestMethod : {"code":403,"error_code":"unknown","msg":"signup_not_allowed"}`. A szerver elutasította. 🎉

```powershell
git add supabase/config.jsonc
git commit -m "chore: enable totp, strong staff passwords and the signup hook locally"
```

### 4. lépés – Jelszavas belépés és 2FA a szolgáltatásokban

Hozd létre, illetve cseréld le:

- `src/infrastructure/supabase/errors.ts` és `errors.test.ts` (új hibák: hibás jelszó, hibás kód, kikapcsolt 2FA)
- `src/features/auth/domain/AuthService.ts` (a belépés erőssége: `aal`, és a jelszavas belépés)
- `src/features/auth/domain/TwoFactorService.ts` (új)
- `src/features/auth/data/accessToken.ts` és `accessToken.test.ts` (új)
- `src/features/auth/data/supabaseAuthService.ts` és `supabaseAuthService.test.ts`
- `src/features/auth/data/supabaseTwoFactorService.ts` és `supabaseTwoFactorService.test.ts` (új)
- `src/features/auth/application/SessionProvider.tsx` és `SessionProvider.test.tsx`
- `src/test-utils/accessToken.ts` (új)
- `src/test-utils/fakeServices.ts`
- `src/test-utils/renderWithProviders.tsx`
- `src/app/_layout.tsx`: itt **csak két sort** kell beírnod, lásd a [4. lépés módosítását](#srcapp_layouttsx--4-lépés-módosítás). (A 6. lépésben az egész fájlt lecseréled.)

```powershell
npm run typecheck
npm test
```

A `typecheck` hiba nélkül fut le. Teszt: **`Test Suites: 32 passed`**, **`Tests: 203 passed`**.

A legfontosabb új tesztek: a `SessionProvider.test.tsx` ellenőrzi, hogy kijelentkezéskor, és ha **más** lép be, a gyorsítótár kiürül, de belépéskor és a 2FA után nem. A `supabaseAuthService.test.ts` pedig azt, hogy a 2FA után a belépés `aal2` lesz, és újraindítás után is az marad.

```powershell
git add src
git commit -m "feat: add staff password sign-in and two-factor services"
```

> **Mi történt?** A munkamenet mostantól nemcsak azt tudja, **ki** van bent, hanem azt is, **milyen erős** a belépése (`aal1` vagy `aal2`). Ezt a belépőjegyből olvassuk ki (`accessToken.ts`). A `TwoFactorService` a hitelesítő app beállítását és a kód ellenőrzését végzi. A `SessionProvider` pedig kiüríti a gyorsítótárat, ha kijelentkezik valaki, vagy más lép be.

### 5. lépés – A munkatársi képernyők

1. Cseréld le a három fordítási fájlt (az összes új szöveg most kerül be):
   - `src/shared/i18n/locales/hu.ts`
   - `src/shared/i18n/locales/en.ts`
   - `src/shared/i18n/locales/de.ts`
2. Cseréld le: `src/features/profile/domain/Profile.ts` (új: `isStaffRole`).
3. Hozd létre a `src/features/staff/` mappában:
   - `domain/twoFactorCode.ts` és `domain/twoFactorCode.test.ts`
   - `application/staffAuth.ts`
   - `ui/StaffLoginScreen.tsx` és `ui/StaffLoginScreen.test.tsx`
   - `ui/TwoFactorCodeForm.tsx`
   - `ui/TwoFactorSetup.tsx`
   - `ui/TwoFactorScreen.tsx` és `ui/TwoFactorScreen.test.tsx`
   - `ui/StaffHomeScreen.tsx` és `ui/StaffHomeScreen.test.tsx`

```powershell
npm run typecheck
npm test
```

Elvárt: **`Test Suites: 36 passed`**, **`Tests: 221 passed`**.

```powershell
git add src
git commit -m "feat: add staff sign-in, two-factor and staff home screens"
```

> A telefonon ebből még semmi nem látszik: a képernyőkhöz még nincs útvonal. Az a következő lépésben jön.

> ☕ **Jó megállóhely.** Az „alap” kész és tesztelt. Innen a navigáció és a kipróbálás jön.

### 6. lépés – Rejtett belépés és szerepkör szerinti navigáció

1. A kapuőr átköltözik egy új feature-be (`navigation`), mert már nemcsak az onboardingról dönt. Hozd létre a mappákat, és helyezd át a két fájlt (a `git mv` a git számára is jelzi, hogy ez költözés):

   ```powershell
   New-Item -ItemType Directory -Force src/features/navigation/application, src/features/navigation/ui
   git mv src/features/onboarding/application/useAppGate.ts src/features/navigation/application/useAppGate.ts
   git mv src/features/onboarding/application/useAppGate.test.tsx src/features/navigation/application/useAppGate.test.tsx
   ```

2. Cseréld le a két áthelyezett fájl tartalmát:
   - `src/features/navigation/application/useAppGate.ts`
   - `src/features/navigation/application/useAppGate.test.tsx`
3. Hozd létre, illetve cseréld le:
   - `src/features/navigation/ui/AppNavigator.tsx` és `AppNavigator.test.tsx` (új: a navigáció költözik ide a `_layout.tsx`-ből)
   - `src/app/_layout.tsx` (most már az egészet)
   - `src/features/settings/domain/tapCounter.ts` és `tapCounter.test.ts` (új)
   - `src/features/settings/ui/SettingsScreen.tsx` és `SettingsScreen.test.tsx`
   - `src/app/settings/index.tsx`
   - `src/app/staff/login.tsx`, `src/app/staff/two-factor.tsx` és `src/app/staff/index.tsx` (három új útvonal)
4. Új útvonalak vannak, ezért frissítsd a típusos útvonalakat: indítsd el az `npx expo start`-ot, várd meg a QR-kódot, majd állítsd le (**Ctrl+C**). (Előtte a `typecheck` négy hibát jelezne: _„'"/staff/login"' is not assignable …”_.) Utána:

   ```powershell
   npm run typecheck
   npm test
   ```

   A `typecheck` hiba nélkül fut le. Teszt: **`Test Suites: 38 passed`**, **`Tests: 235 passed`**.

```powershell
git add src
git commit -m "feat: route by role and open the hidden staff sign-in from settings"
```

> **Mi történt?** Az `AppNavigator` a kapuőr alapján dönti el, ki mely képernyőket érheti el, és minden tiltott képernyőről az aktuális kezdőképernyőre visz (`redirectTo`). Az `AppNavigator.test.tsx` egy „ál” appot indít az összes útvonallal, és végigjátssza a teljes utat: rejtett belépés → 2FA → munkatársi kezdőképernyő → kijelentkezés. Közben azt is ellenőrzi, hogy a munkatárs ne juthasson vissza az anonim felületre, és fordítva.

### 7. lépés – Kipróbálás a telefonon

A helyi Supabase fusson (`npm run supabase:status`).

**a) Egy anonim fiók (a hook átengedi).** Indítsd el az appot (`npx expo start`), és nyisd meg az Expo Góban. A 2. lépés `db reset`-je miatt az onboarding jön: nyomd meg a **Kezdjük**-et. A kezdőképernyő a nevén köszönt: a hook az anonim fiókot átengedte.

**b) Két munkatársi fiók a Studióban** (`http://127.0.0.1:54323`):

1. **Authentication → Users → Add user → Create new user**.
2. Email: `admin@aura.test`, Password: egy saját jelszó (legalább 12 karakter, betű és szám, pl. `Aura-admin-2026`), és pipáld be: **Auto Confirm User**. **Create user**.
3. Ugyanígy: `host@aura.test`, egy másik jelszóval.
4. **SQL Editor**: add meg a szerepköröket és a neveket (a három utasítást egyszerre futtathatod):

   ```sql
   update public.profiles
   set role = 'admin', display_name = 'Teszt Admin'
   where id = (select id from auth.users where email = 'admin@aura.test');

   update public.profiles
   set role = 'host', display_name = 'Teszt Host'
   where id = (select id from auth.users where email = 'host@aura.test');

   select u.email, p.role, p.display_name
   from auth.users u
   join public.profiles p on p.id = u.id
   where u.email like '%@aura.test';
   ```

   Az eredményben: `admin@aura.test | admin | Teszt Admin` és `host@aura.test | host | Teszt Host`.

**c) A rejtett belépés.** Az appban: **Beállítások**, görgess le a **Névjegy**-hez, és koppints **gyorsan hétszer** a **Verzió** sorra. Megnyílik a **„Munkatárs belépés”**, a tetején egy figyelmeztetéssel: a telefonon lévő anonim fiók (az a) pontból) a belépéssel elvész. Lépj be az `admin@aura.test` adataival.

**d) A 2FA beállítása.** A **„Kétlépcsős azonosítás”** képernyő jön. Nyomd meg: **Beállítás indítása**, majd: **Megnyitás a hitelesítő appban**. A hitelesítő app megnyílik, és felajánlja az **„Aura (admin@aura.test)”** fiókot: fogadd el. Ha nem nyílik meg (vagy az app nem kezeli a linket), add hozzá kézzel: a hitelesítő appban **fiók hozzáadása → kulcs megadása** (_Enter a setup key_), fiók: `Aura`, kulcs: a képernyőn látható betűsor, típus: **időalapú**. Válts vissza az Expo Góra, írd be a 6 jegyű kódot, és nyomd meg: **Ellenőrzés**. A munkatársi kezdőképernyő jön: **„Szia, Teszt Admin!”**, alatta: _„Munkatársként vagy bejelentkezve (admin).”_

**Nézd meg a Studióban**, az **SQL Editorban**:

```sql
select u.email, f.factor_type, f.status, f.created_at
from auth.mfa_factors f
join auth.users u on u.id = f.user_id;

select table_name, old_data ->> 'role' as old_role, new_data ->> 'role' as new_role, actor_id
from public.audit_log
order by created_at desc
limit 2;
```

Az első: `admin@aura.test | totp | verified`. A második: a két szerepkörváltás (`anonymous → admin`, `anonymous → host`) a naplóban. Az `actor_id` üres, mert nem az appból, hanem SQL-ből történt.

**e) Újraindítás.** A Metro terminálban nyomd meg az `r`-t. Egyből a munkatársi kezdőképernyő jön: a 2FA (`aal2`) a mentett munkamenetben megmaradt.

**f) Hibás kód.** Nyomd meg: **Kijelentkezés**. Az onboarding jön (a telefon „üres”). Nyisd meg újra a rejtett belépést (Beállítások → 7 koppintás), és lépj be ugyanúgy. Most már **csak a kódot** kéri. Írj be `000000`-t: _„Hibás kód. …”_, és a mező kiürül. Írd be a helyeset: a munkatársi kezdőképernyő jön.

**g) A host.** Jelentkezz ki, és lépj be a `host@aura.test` adataival. Neki is be kell állítania a 2FA-t (a hitelesítő appban egy második „Aura” fiók lesz). A végén: _„Munkatársként vagy bejelentkezve (host).”_

**h) Hibás jelszó.** Jelentkezz ki, és próbálj belépni rossz jelszóval: _„Hibás e-mail-cím vagy jelszó.”_ Utána nyomd meg a „vissza” nyilat, és indíts egy új anonim fiókot (**Kezdjük**): az app újra anonim módban működik. A Beállításokban a verziószámra 2-3-szor koppintva semmi nem történik.

### 8. lépés – A mappák leírása

Cseréld le:

- `src/features/README.md`
- `supabase/README.md`

```powershell
git add src/features/README.md supabase/README.md
git commit -m "docs: describe staff, navigation and the signup hook"
```

### 9. lépés – Végső ellenőrzés és beolvasztás

```powershell
npm run validate
```

Elvárt: típusellenőrzés, lint és formázás hiba nélkül, a végén **`Test Suites: 38 passed, 38 total`** és **`Tests: 235 passed, 235 total`**.

```powershell
git push -u origin feature/auth-staff
```

A GitHubon nyiss Pull Requestet (**Compare & pull request**), várd meg, hogy **mindkét** ellenőrzés zöld legyen (`validate` és `database`; az utóbbi már az 56 adatbázis-tesztet futtatja), majd **Merge pull request**. Utána helyben:

```powershell
git switch main
git pull
git branch -d feature/auth-staff
```

### 10. lépés – A felhős projekt

Most van **új migráció**, és a `config.jsonc` megint csak a helyi Supabase-re hat. A felhőben ezért négy teendő vár rád.

1. **A migráció feltöltése** (a `main` ágon, a beolvasztás után):

   ```powershell
   npx supabase db push --remote --dry-run
   npx supabase db push --remote
   npx supabase migration list --remote
   ```

   Az első csak megmutatja, mi menne fel (egy fájl: `…_signup_hook.sql`), a második feltölti, a harmadik kiírja: mind a négy migráció ott van a felhőben is.

   > ⚠️ Egy `--remote` parancs után a helyi `npm run supabase:start` egyszer hibára futhat (_„ImagePrepullError … postgrest …”_). Ilyenkor töröld a `supabase/.temp/rest-version` fájlt, és indítsd újra (lásd a [Gyakori hibákat](#8-gyakori-hibák-és-megoldásuk)).

2. **A hook bekapcsolása.** Nyisd meg a Supabase Dashboardon az `aura-dev` projektet. **Authentication → Hooks** (vagy _Auth Hooks_) → **Add hook** → **Before User Created**. Típus: **Postgres**, séma: `public`, függvény: `hook_before_user_created`. Mentsd (**Create** / **Save**).
3. **A 2FA ellenőrzése.** **Authentication → Multi-Factor**: az **Authenticator app (TOTP)** legyen **Enabled** (a felhőben alapból az).
4. **A jelszószabály.** **Authentication → Sign In / Providers → Email**: **Minimum password length**: `12`, **Password requirements**: _letters and digits_ (betű és szám). Mentsd.

> 🧪 **Nem kötelező: próba a felhővel.** Hozz létre a Dashboardon egy admint (**Authentication → Users → Add user → Create new user**, Auto Confirm), és az **SQL Editorban** add meg a szerepkörét (ugyanaz az `update`, mint a 7. b) pontban, a saját e-mail-címeddel). Utána a `.env.local`-ban válts a felhős értékekre (a fájlban leírtak szerint), indítsd az appot `npx expo start --clear`-rel, és lépj be. A végén állítsd vissza a `.env.local`-t a helyi értékekre, és indítsd újra a Metrót `--clear`-rel.

---

## 5. Fájlok részletezése

### A projekt szerkezete a feladat végén

```text
src/
├── app/
│   ├── _layout.tsx                  ← csak a providerek és a szolgáltatások (módosult)
│   ├── settings/index.tsx           ← a rejtett belépés megnyitása (módosult)
│   └── staff/                       ← ÚJ: munkatársi útvonalak
│       ├── index.tsx                ← munkatársi kezdőképernyő
│       ├── login.tsx                ← munkatárs belépés
│       └── two-factor.tsx           ← 2FA (beállítás vagy kód)
├── features/
│   ├── auth/
│   │   ├── domain/                  ← AuthService (aal), ÚJ: TwoFactorService
│   │   ├── data/                    ← ÚJ: accessToken, supabaseTwoFactorService (+ tesztek)
│   │   └── application/SessionProvider.tsx ← aal + a gyorsítótár törlése (módosult)
│   ├── navigation/                  ← ÚJ: ki mit láthat
│   │   ├── application/useAppGate.ts (+ teszt) ← az onboardingból költözött
│   │   └── ui/AppNavigator.tsx (+ teszt)       ← a _layout.tsx-ből költözött
│   ├── onboarding/                  ← a kapuőr nélkül
│   ├── profile/domain/Profile.ts    ← isStaffRole (módosult)
│   ├── settings/
│   │   ├── domain/tapCounter.ts (+ teszt) ← ÚJ: 7 gyors koppintás
│   │   └── ui/SettingsScreen.tsx    ← a verziószám koppintható (módosult)
│   └── staff/                       ← ÚJ: munkatársi belépés, 2FA, kezdőképernyő
│       ├── domain/twoFactorCode.ts (+ teszt)
│       ├── application/staffAuth.ts
│       └── ui/ (StaffLoginScreen, TwoFactorScreen, TwoFactorSetup,
│                TwoFactorCodeForm, StaffHomeScreen + tesztek)
├── infrastructure/supabase/
│   ├── errors.ts                    ← hibás jelszó, hibás kód (módosult)
│   └── database.types.ts            ← új függvény: hook_before_user_created
└── test-utils/
    ├── accessToken.ts               ← ÚJ: tesztbeli belépőjegy
    ├── fakeServices.ts              ← munkatársak, 2FA (módosult)
    └── renderWithProviders.tsx      ← createTestProviders exportálva (módosult)
supabase/
├── config.jsonc                     ← hook, 2FA, jelszószabály (módosult)
├── migrations/…_signup_hook.sql     ← ÚJ
└── tests/database/04_signup_hook.test.sql ← ÚJ
```

### `supabase/migrations/…_signup_hook.sql`

A fájl nevének eleje (az időbélyeg) nálad más lesz: a `migration new` parancs adja.

```sql
-- =============================================================================
-- Csak anonim fiók jöhet létre magától (8. feladat)
--
-- A nyilvános kulccsal bárki hívhatná a Supabase regisztrációját (e-mail +
-- jelszó). Az így nyitott fiók jogot nem kapna (a szerepköre anonymous), de
-- megkerülné az anonim belépés óránkénti korlátját. A regisztrációt kikapcsolni
-- nem lehet, mert az az anonim belépést is letiltaná.
--
-- Ezért ez a függvény ("Before User Created" Auth hook) minden új fiók előtt
-- lefut, és csak az anonimot engedi át. A staff fiókot az admin hozza létre
-- (Studio / Dashboard: "Create new user"); arra a hook nem fut le.
--
-- ⚠️ Ha ez a függvény hibára fut, senki nem tud anonim fiókot nyitni. Ezért
-- szándékosan egyszerű, és teszt is ellenőrzi (04_signup_hook.test.sql).
-- =============================================================================

create function public.hook_before_user_created(event jsonb)
returns jsonb
language sql
set search_path = ''
as $$
  select case
    -- anonim fiók: mehet (üres válasz = engedélyezve)
    when coalesce((event -> 'user' ->> 'is_anonymous')::boolean, false) then '{}'::jsonb
    -- minden más: elutasítva (az app ezt a gépi kódot kapja: signup_not_allowed)
    else jsonb_build_object(
      'error', jsonb_build_object('http_code', 403, 'message', 'signup_not_allowed')
    )
  end;
$$;

comment on function public.hook_before_user_created(jsonb) is
  'Auth hook: magától csak anonim fiók jöhet létre (a staffot az admin hozza létre)';

-- Csak a Supabase Auth szolgáltatás (supabase_auth_admin) futtathatja, az app nem
grant usage on schema public to supabase_auth_admin;
grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;
revoke execute on function public.hook_before_user_created(jsonb)
  from public, anon, authenticated, service_role;
```

### `supabase/tests/database/04_signup_hook.test.sql`

```sql
-- =============================================================================
-- A regisztrációs Auth hook: csak anonim fiók jöhet létre magától
-- =============================================================================
begin;

select plan(6);

-- Egy új anonim fiók (ilyen eseményt küld a Supabase Auth a függvénynek)
select is(
  public.hook_before_user_created(
    '{"metadata": {"name": "before-user-created"}, "user": {"is_anonymous": true}}'
  ),
  '{}'::jsonb,
  'Anonim fiók létrejöhet (üres válasz)'
);

-- Nyilvános e-mailes regisztráció (signUp) vagy meghívó
select is(
  public.hook_before_user_created(
    '{"user": {"is_anonymous": false, "email": "valaki@example.com"}}'
  ),
  '{"error": {"http_code": 403, "message": "signup_not_allowed"}}'::jsonb,
  'E-mailes regisztráció: elutasítva, 403-mal'
);

select is(
  public.hook_before_user_created('{"user": {}}') -> 'error' ->> 'message',
  'signup_not_allowed',
  'Hiányzó is_anonymous mező: elutasítva (kétség esetén tilt)'
);

-- Ki futtathatja?
select ok(
  has_function_privilege('supabase_auth_admin', 'public.hook_before_user_created(jsonb)', 'EXECUTE'),
  'A Supabase Auth (supabase_auth_admin) futtathatja'
);

select ok(
  not has_function_privilege('authenticated', 'public.hook_before_user_created(jsonb)', 'EXECUTE'),
  'A bejelentkezett felhasználó (az app) nem futtathatja'
);

select ok(
  not has_function_privilege('service_role', 'public.hook_before_user_created(jsonb)', 'EXECUTE'),
  'A service_role sem futtathatja (nincs rá szüksége)'
);

select * from finish();

rollback;
```

### `supabase/config.jsonc` módosítás

Négy helyen változik, mindegyik az `auth` blokkban. A többi sor marad.

**1. Az `enable_signup` fölé** két megjegyzéssor (az érték marad `true`):

```jsonc
    // Allow/disallow new user signups to your project. Existing users can still sign in.
    // Aura: NE kapcsold ki, mert az anonim belépést is letiltaná! Az e-mailes regisztrációt
    // a before_user_created hook tiltja (lejjebb, 8. feladat).
    "enable_signup": true,
```

**2. A jelszószabály** (`6` helyett `12`, és `""` helyett `"letters_digits"`):

```jsonc
    // Passwords shorter than this value will be rejected as weak. Minimum 6, recommended 8 or more.
    // Aura: jelszava csak a staffnak van (8. feladat), legalább 12 karakter, betű és szám.
    "minimum_password_length": 12,
    // Passwords that do not meet the following requirements will be rejected as weak. Supported values
    // are: `letters_digits`, `lower_upper_letters_digits`, `lower_upper_letters_digits_symbols`
    "password_requirements": "letters_digits",
```

**3. A hook.** A `// "hook": {` kezdetű, **megjegyzésben lévő** blokkot (a `// },` soráig, a `custom_access_token` részt is beleértve) cseréld le erre:

```jsonc
    // This hook runs before a new user is created and allows developers to reject the request based on the incoming user object.
    // Aura: magától csak anonim fiók jöhet létre, a staff fiókot az admin hozza létre (8. feladat).
    // A felhős projektben a Dashboardon kell beállítani: Authentication → Hooks.
    "hook": {
      "before_user_created": {
        "enabled": true,
        "uri": "pg-functions://postgres/public/hook_before_user_created",
      },
    },
```

**4. A 2FA** (a `"totp"` blokkban mindkét `false` helyett `true`, és két új megjegyzéssor az `"mfa"` fölé):

```jsonc
    // Multi-factor-authentication is available to Supabase Pro plan.
    // Aura: a hitelesítő appos 2FA (TOTP) az ingyenes csomagban is elérhető, és minden staffnak
    // kötelező (8. feladat). A felhőben alapból be van kapcsolva.
    "mfa": {
      // Control how many MFA factors can be enrolled at once per user.
      "max_enrolled_factors": 10,

      // Control MFA via App Authenticator (TOTP)
      "totp": {
        "enroll_enabled": true,
        "verify_enabled": true,
      },
```

### `src/infrastructure/supabase/errors.ts`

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
    // Hibás e-mail-cím vagy jelszó (a szerver szándékosan nem árulja el, melyik)
    if (error.code === 'invalid_credentials') {
      return new AppError('UNAUTHORIZED', error.message, error);
    }
    // Hibás 2FA kód (vagy elkésett: a kód 30 másodpercenként változik)
    if (error.code === 'mfa_verification_failed') {
      return new AppError('VALIDATION', error.message, error);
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
    // Fejlesztői hiba: a Supabase-ben nincs bekapcsolva a hitelesítő appos 2FA (TOTP)
    if (
      error.code === 'mfa_totp_enroll_not_enabled' ||
      error.code === 'mfa_totp_verify_not_enabled'
    ) {
      return new AppError(
        'CONFIG',
        'A kétlépcsős azonosítás (TOTP) ki van kapcsolva. Helyben: supabase/config.jsonc → ' +
          'auth.mfa.totp, a felhőben: Dashboard → Authentication → Multi-Factor.',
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

  it('hibás e-mail-cím vagy jelszó → UNAUTHORIZED', () => {
    const error = new AuthApiError('Invalid login credentials', 400, 'invalid_credentials');
    expect(fromAuthError(error).code).toBe('UNAUTHORIZED');
  });

  it('hibás 2FA kód → VALIDATION', () => {
    const error = new AuthApiError('Invalid TOTP code entered', 422, 'mfa_verification_failed');
    expect(fromAuthError(error).code).toBe('VALIDATION');
  });

  it('kikapcsolt 2FA (TOTP) → CONFIG, a megoldás leírásával', () => {
    const error = new AuthApiError('MFA enroll is disabled', 422, 'mfa_totp_enroll_not_enabled');
    const appError = fromAuthError(error);

    expect(appError.code).toBe('CONFIG');
    expect(appError.message).toContain('auth.mfa.totp');
  });

  it('minden más hiba → UNKNOWN', () => {
    expect(fromAuthError(new Error('???')).code).toBe('UNKNOWN');
  });
});
```

### `src/features/auth/domain/AuthService.ts`

```ts
/**
 * Mennyire erős a belépés (a belépőjegy „aal” mezője, _Authenticator Assurance Level_):
 * - `aal1`: anonim módon vagy csak jelszóval;
 * - `aal2`: jelszóval ÉS a hitelesítő app 6 jegyű kódjával (2FA). A staffnak ez kötelező.
 */
export type AssuranceLevel = 'aal1' | 'aal2';

/** A bejelentkezett felhasználó: ki ő, és milyen erős a belépése. */
export type SessionUser = { id: string; aal: AssuranceLevel };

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
  | { status: 'signedIn'; userId: string; aal: AssuranceLevel }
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
   * Szól, ha megváltozik a bejelentkezett felhasználó vagy a belépés erőssége (belépés,
   * kilépés, 2FA, megújítás). `null`: kijelentkezett. A visszaadott függvénnyel lehet
   * leiratkozni.
   */
  onUserChange(listener: (user: SessionUser | null) => void): () => void;
  /** Új anonim fiókot nyit, és belép vele. Az új felhasználó azonosítóját adja vissza. */
  signInAnonymously(): Promise<string>;
  /**
   * Munkatárs (host, admin) belépése e-mail-címmel és jelszóval. A felhasználó azonosítóját
   * adja vissza. Ha a telefonon már van (pl. anonim) munkamenet, ez a helyére lép.
   * Hibás e-mail-címnél vagy jelszónál `AppError('UNAUTHORIZED')`-t dob.
   */
  signInWithPassword(email: string, password: string): Promise<string>;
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

### `src/features/auth/domain/TwoFactorService.ts`

```ts
/** Egy új, hitelesítő appos (TOTP) 2FA beállítás adatai. */
export type TotpEnrollment = {
  /** A szerveren létrejött, még nem igazolt „faktor” azonosítója */
  factorId: string;
  /** A titkos kulcs: ebből számolja a hitelesítő app a 6 jegyű kódokat */
  secret: string;
  /** `otpauth://` link: megnyitva a hitelesítő app magától felveszi az Aurát */
  uri: string;
};

/**
 * Kétlépcsős azonosítás (2FA) hitelesítő appal (TOTP). A staffnak kötelező: a jelszó után
 * a 6 jegyű kód emeli a belépést `aal2`-re. A megvalósítás: supabaseTwoFactorService.ts.
 */
export interface TwoFactorService {
  /** A már beállított (igazolt) hitelesítő app azonosítója, vagy `null`, ha még nincs. */
  getVerifiedFactorId(): Promise<string | null>;
  /** Új beállítást indít. Egy korábbi, félbehagyott beállítást előbb töröl. */
  startEnrollment(): Promise<TotpEnrollment>;
  /**
   * Ellenőrzi a 6 jegyű kódot. Siker után a belépés `aal2` lesz (az `onUserChange` szól róla).
   * Hibás kódnál `AppError('VALIDATION')`-t dob.
   */
  verify(factorId: string, code: string): Promise<void>;
}

// A TwoFactorService felvétele az app szolgáltatásai közé (lásd core/di/ServiceProvider.tsx)
declare module '@/core/di/ServiceProvider' {
  interface Services {
    twoFactor: TwoFactorService;
  }
}
```

### `src/features/auth/data/accessToken.ts`

```ts
import type { AssuranceLevel } from '../domain/AuthService';

/**
 * A belépőjegy (access token) „aal” mezője: `aal1` = anonim vagy csak jelszó, `aal2` = 2FA-val.
 *
 * A belépőjegy egy JWT: három, ponttal elválasztott, base64url kódolású rész. A középső
 * a tartalom (payload), benne az `aal` mező.
 *
 * Az aláírást itt NEM ellenőrizzük, és nem is kell: ez csak azt dönti el, melyik képernyőt
 * mutassuk. A szerver minden kérésnél maga ellenőrzi a jegyet (RLS, `private.has_aal2()`).
 * Hibás jegynél `aal1`-et ad: kétség esetén inkább kérjük még egyszer a 2FA-t.
 */
export function readAssuranceLevel(accessToken: string): AssuranceLevel {
  try {
    const payload = accessToken.split('.')[1] ?? '';
    // base64url → base64: más a két „különleges” karakter, és hiányozhat a végéről a kitöltés (=)
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const claims: unknown = JSON.parse(atob(padded));
    const isAal2 =
      typeof claims === 'object' && claims !== null && 'aal' in claims && claims.aal === 'aal2';
    return isAal2 ? 'aal2' : 'aal1';
  } catch {
    return 'aal1';
  }
}
```

### `src/features/auth/data/accessToken.test.ts`

```ts
import { makeAccessToken } from '@/test-utils/accessToken';

import { readAssuranceLevel } from './accessToken';

describe('readAssuranceLevel', () => {
  it('2FA-val: aal2', () => {
    expect(readAssuranceLevel(makeAccessToken({ sub: 'user-1', aal: 'aal2' }))).toBe('aal2');
  });

  it('jelszóval vagy anonim módon: aal1', () => {
    expect(readAssuranceLevel(makeAccessToken({ sub: 'user-1', aal: 'aal1' }))).toBe('aal1');
  });

  it('ékezetes e-mail-címmel is (több bájtos betűk a tartalomban)', () => {
    const token = makeAccessToken({ email: 'józsef.ő@példa.hu', aal: 'aal2' });
    expect(readAssuranceLevel(token)).toBe('aal2');
  });

  it('a kitöltés (=) nélküli, bármilyen hosszú tartalmat is olvassa', () => {
    for (const sub of ['a', 'ab', 'abc', 'abcd']) {
      expect(readAssuranceLevel(makeAccessToken({ sub, aal: 'aal2' }))).toBe('aal2');
    }
  });

  it('hiányzó mezőnél vagy hibás jegynél: aal1 (kétség esetén a gyengébb)', () => {
    expect(readAssuranceLevel(makeAccessToken({ sub: 'user-1' }))).toBe('aal1');
    expect(readAssuranceLevel('ez-nem-jwt')).toBe('aal1');
    expect(readAssuranceLevel('a.!!!.c')).toBe('aal1');
  });
});
```

### `src/test-utils/accessToken.ts`

```ts
/**
 * Egy tesztbeli belépőjegy (JWT) a megadott tartalommal. Az aláírás nem valódi: az app nem
 * ellenőrzi (azt a szerver teszi), csak a tartalmát olvassa (lásd features/auth/data/accessToken.ts).
 */
export function makeAccessToken(claims: object): string {
  const bytes = new TextEncoder().encode(JSON.stringify(claims));
  const base64 = btoa(String.fromCharCode(...bytes));
  // base64 → base64url: más a két „különleges” karakter, és nincs kitöltés (=) a végén
  const base64url = base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `header.${base64url}.signature`;
}
```

### `src/features/auth/data/supabaseAuthService.ts`

```ts
import {
  isAuthRetryableFetchError,
  type Session,
  type SupabaseClient,
} from '@supabase/supabase-js';

import { AppError } from '@/core/errors/AppError';
import { createLogger } from '@/core/logger/logger';
import type { Database } from '@/infrastructure/supabase/database.types';
import { fromAuthError } from '@/infrastructure/supabase/errors';

import type { AuthService, RestoredSession, SessionUser } from '../domain/AuthService';
import { readAssuranceLevel } from './accessToken';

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

/** A Supabase munkamenetéből a számunkra fontos rész: ki van bent, és milyen erős a belépése. */
function toSessionUser(session: Session): SessionUser {
  return { id: session.user.id, aal: readAssuranceLevel(session.access_token) };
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
        const user = toSessionUser(data.session);
        return { status: 'signedIn', userId: user.id, aal: user.aal };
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
        // Belépés, kilépés, 2FA (MFA_CHALLENGE_VERIFIED) és a belépőjegy megújítása is ide fut
        listener(session ? toSessionUser(session) : null);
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

    async signInWithPassword(email, password) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        throw fromAuthError(error);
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

```ts
import {
  AuthApiError,
  type AuthChangeEvent,
  AuthRetryableFetchError,
  type Session,
  type SupabaseClient,
} from '@supabase/supabase-js';

import type { Database } from '@/infrastructure/supabase/database.types';
import { makeAccessToken } from '@/test-utils/accessToken';

import { createSupabaseAuthService } from './supabaseAuthService';

/** A `getSession()` válaszának alakja. */
type SessionResponse = { data: { session: Session | null }; error: unknown };

/** Az `onAuthStateChange`-nek átadott függvény. */
type AuthListener = (event: AuthChangeEvent, session: Session | null) => void;

/** Egy munkamenet a megadott felhasználóval és belépési erősséggel. */
function sessionOf(userId: string, aal: 'aal1' | 'aal2' = 'aal1'): Session {
  return { user: { id: userId }, access_token: makeAccessToken({ sub: userId, aal }) } as Session;
}

/** Egy „ál” Supabase kliens: a metódusai azt adják, amit a teszt kér. */
function fakeSupabase(getSession: () => Promise<SessionResponse> = async () => noSession) {
  const listeners: AuthListener[] = [];
  const auth = {
    getSession: jest.fn(getSession),
    onAuthStateChange: jest.fn((listener: AuthListener) => {
      listeners.push(listener);
      return { data: { subscription: { unsubscribe: jest.fn() } } };
    }),
    signInWithPassword: jest.fn(),
  };
  const service = createSupabaseAuthService({ auth } as unknown as SupabaseClient<Database>);
  /** A Supabase kliens eseményt küld (pl. belépés után). */
  const emit = (event: AuthChangeEvent, session: Session | null) =>
    listeners.forEach((listener) => listener(event, session));
  return { service, auth, emit };
}

const noSession: SessionResponse = { data: { session: null }, error: null };

describe('supabaseAuthService.restoreSession', () => {
  it('mentett munkamenettel: bejelentkezve, a belépés erősségével', async () => {
    const { service } = fakeSupabase(async () => ({
      data: { session: sessionOf('user-1') },
      error: null,
    }));

    await expect(service.restoreSession()).resolves.toEqual({
      status: 'signedIn',
      userId: 'user-1',
      aal: 'aal1',
    });
  });

  it('2FA-val mentett munkamenet: aal2 (újraindítás után nem kell újra a kód)', async () => {
    const { service } = fakeSupabase(async () => ({
      data: { session: sessionOf('host-1', 'aal2') },
      error: null,
    }));

    await expect(service.restoreSession()).resolves.toEqual({
      status: 'signedIn',
      userId: 'host-1',
      aal: 'aal2',
    });
  });

  it('munkamenet nélkül: kijelentkezve', async () => {
    const { service } = fakeSupabase(async () => noSession);

    await expect(service.restoreSession()).resolves.toEqual({ status: 'signedOut' });
  });

  it('a szerver elutasította a megújítást (pl. törölt fiók): kijelentkezve', async () => {
    const error = new AuthApiError('Invalid Refresh Token', 400, 'refresh_token_not_found');
    const { service } = fakeSupabase(async () => ({ data: { session: null }, error }));

    await expect(service.restoreSession()).resolves.toEqual({ status: 'signedOut' });
  });

  it('hálózati hiba: NEM jelentkeztet ki, hanem „nem elérhető”', async () => {
    const error = new AuthRetryableFetchError('fetch failed', 0);
    const { service } = fakeSupabase(async () => ({ data: { session: null }, error }));

    await expect(service.restoreSession()).resolves.toEqual({ status: 'unreachable' });
  });

  it('ha 5 másodperc alatt nincs válasz: „nem elérhető” (nem vár tovább)', async () => {
    jest.useFakeTimers();
    try {
      // Egy soha véget nem érő betöltés (offline a Supabase ~25 mp-ig próbálkozna)
      const { service } = fakeSupabase(() => new Promise(() => {}));

      const result = service.restoreSession();
      await jest.advanceTimersByTimeAsync(5000);

      await expect(result).resolves.toEqual({ status: 'unreachable' });
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('supabaseAuthService.onUserChange', () => {
  it('belépéskor, 2FA után és kilépéskor szól, a belépés erősségével', () => {
    const { service, emit } = fakeSupabase();
    const listener = jest.fn();
    service.onUserChange(listener);

    emit('SIGNED_IN', sessionOf('host-1'));
    emit('MFA_CHALLENGE_VERIFIED', sessionOf('host-1', 'aal2'));
    emit('SIGNED_OUT', null);

    expect(listener.mock.calls).toEqual([
      [{ id: 'host-1', aal: 'aal1' }],
      [{ id: 'host-1', aal: 'aal2' }],
      [null],
    ]);
  });

  it('a kezdő eseményt (INITIAL_SESSION) kihagyja: azt a restoreSession adja', () => {
    const { service, emit } = fakeSupabase();
    const listener = jest.fn();
    service.onUserChange(listener);

    emit('INITIAL_SESSION', null);

    expect(listener).not.toHaveBeenCalled();
  });
});

describe('supabaseAuthService.signInWithPassword', () => {
  it('sikeres belépéskor a felhasználó azonosítóját adja', async () => {
    const { service, auth } = fakeSupabase();
    auth.signInWithPassword.mockResolvedValue({ data: { user: { id: 'host-1' } }, error: null });

    await expect(service.signInWithPassword('host@aura.test', 'jelszo-12345')).resolves.toBe(
      'host-1',
    );
    expect(auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'host@aura.test',
      password: 'jelszo-12345',
    });
  });

  it('hibás e-mail-cím vagy jelszó: UNAUTHORIZED', async () => {
    const { service, auth } = fakeSupabase();
    auth.signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: new AuthApiError('Invalid login credentials', 400, 'invalid_credentials'),
    });

    await expect(service.signInWithPassword('host@aura.test', 'rossz')).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });
  });
});
```

### `src/features/auth/data/supabaseTwoFactorService.ts`

```ts
import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/infrastructure/supabase/database.types';
import { fromAuthError } from '@/infrastructure/supabase/errors';

import type { TwoFactorService } from '../domain/TwoFactorService';

/** Ezen a néven jelenik meg a fiók a hitelesítő appban (pl. „Aura: host@pelda.hu”). */
const TOTP_ISSUER = 'Aura';

/**
 * A TwoFactorService megvalósítása a Supabase MFA (többlépcsős azonosítás) API-jával.
 * A Supabase „faktornak” hívja a beállított hitelesítő appot.
 */
export function createSupabaseTwoFactorService(
  supabase: SupabaseClient<Database>,
): TwoFactorService {
  /** A felhasználó faktorai. A szervertől kéri le, így mindig friss (pl. admin általi törlés után). */
  async function listFactors() {
    const { data, error } = await supabase.auth.mfa.listFactors();
    if (error) {
      throw fromAuthError(error);
    }
    return data;
  }

  return {
    async getVerifiedFactorId() {
      // A `totp` lista csak az igazolt (beállítás után kóddal megerősített) faktorokat tartalmazza
      const { totp } = await listFactors();
      return totp[0]?.id ?? null;
    },

    async startEnrollment() {
      // Egy félbehagyott (igazolatlan) beállítás útban van: amíg létezik, a Supabase nem enged
      // újat (mfa_factor_name_conflict). Ezért előbb töröljük.
      const { all } = await listFactors();
      for (const factor of all) {
        if (factor.status === 'unverified') {
          const { error } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
          if (error) {
            throw fromAuthError(error);
          }
        }
      }

      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        issuer: TOTP_ISSUER,
      });
      if (error) {
        throw fromAuthError(error);
      }
      return { factorId: data.id, secret: data.totp.secret, uri: data.totp.uri };
    },

    async verify(factorId, code) {
      // Kihívás (challenge) és ellenőrzés egy lépésben. Siker után a Supabase kliens új,
      // aal2-es belépőjegyet ment, és MFA_CHALLENGE_VERIFIED eseményt küld.
      const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
      if (error) {
        throw fromAuthError(error);
      }
    },
  };
}
```

### `src/features/auth/data/supabaseTwoFactorService.test.ts`

```ts
import { AuthApiError, AuthRetryableFetchError, type SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/infrastructure/supabase/database.types';

import { createSupabaseTwoFactorService } from './supabaseTwoFactorService';

type Factor = { id: string; status: 'verified' | 'unverified'; factor_type: 'totp' };

/** A Supabase válaszainak alakja: vagy adat, vagy hiba. */
type Result<T> = { data: T | null; error: unknown };

/** A `listFactors()` válasza: az `all` mindent, a `totp` csak az igazolt faktorokat tartalmazza. */
function factorsResponse(factors: Factor[]): Result<{ all: Factor[]; totp: Factor[] }> {
  return {
    data: { all: factors, totp: factors.filter((factor) => factor.status === 'verified') },
    error: null,
  };
}

/** Egy „ál” Supabase kliens a megadott faktorokkal. */
function fakeSupabase(factors: Factor[] = []) {
  const mfa = {
    listFactors: jest.fn(async () => factorsResponse(factors)),
    unenroll: jest.fn(async () => ({ data: {}, error: null })),
    enroll: jest.fn(async () => ({
      data: {
        id: 'factor-new',
        type: 'totp',
        totp: { secret: 'ABCDEFGH', uri: 'otpauth://totp/Aura:host?secret=ABCDEFGH', qr_code: '' },
      },
      error: null,
    })),
    challengeAndVerify: jest.fn(async (): Promise<Result<object>> => ({ data: {}, error: null })),
  };
  const service = createSupabaseTwoFactorService({
    auth: { mfa },
  } as unknown as SupabaseClient<Database>);
  return { service, mfa };
}

describe('supabaseTwoFactorService', () => {
  it('a beállított hitelesítő app azonosítója, vagy null, ha még nincs', async () => {
    const withApp = fakeSupabase([{ id: 'factor-1', status: 'verified', factor_type: 'totp' }]);
    const halfDone = fakeSupabase([{ id: 'factor-2', status: 'unverified', factor_type: 'totp' }]);

    await expect(withApp.service.getVerifiedFactorId()).resolves.toBe('factor-1');
    await expect(halfDone.service.getVerifiedFactorId()).resolves.toBeNull();
  });

  it('új beállítás előtt törli a félbehagyottat, és „Aura” néven kér új kulcsot', async () => {
    const { service, mfa } = fakeSupabase([
      { id: 'factor-old', status: 'unverified', factor_type: 'totp' },
    ]);

    const enrollment = await service.startEnrollment();

    expect(mfa.unenroll).toHaveBeenCalledWith({ factorId: 'factor-old' });
    expect(mfa.enroll).toHaveBeenCalledWith({ factorType: 'totp', issuer: 'Aura' });
    expect(enrollment).toEqual({
      factorId: 'factor-new',
      secret: 'ABCDEFGH',
      uri: 'otpauth://totp/Aura:host?secret=ABCDEFGH',
    });
  });

  it('a kódot a megadott faktorral ellenőrzi', async () => {
    const { service, mfa } = fakeSupabase();

    await service.verify('factor-1', '123456');

    expect(mfa.challengeAndVerify).toHaveBeenCalledWith({ factorId: 'factor-1', code: '123456' });
  });

  it('hibás kód: VALIDATION', async () => {
    const { service, mfa } = fakeSupabase();
    mfa.challengeAndVerify.mockResolvedValueOnce({
      data: {},
      error: new AuthApiError('Invalid TOTP code entered', 422, 'mfa_verification_failed'),
    });

    await expect(service.verify('factor-1', '000000')).rejects.toMatchObject({
      code: 'VALIDATION',
    });
  });

  it('hálózati hiba: NETWORK', async () => {
    const { service, mfa } = fakeSupabase();
    mfa.listFactors.mockResolvedValueOnce({
      data: null,
      error: new AuthRetryableFetchError('fetch failed', 0),
    });

    await expect(service.getVerifiedFactorId()).rejects.toMatchObject({ code: 'NETWORK' });
  });
});
```

### `src/features/auth/application/SessionProvider.tsx`

```tsx
import { useQueryClient } from '@tanstack/react-query';
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from 'react';

import { useServices } from '@/core/di/ServiceProvider';

import type { RestoredSession, SessionState, SessionUser } from '../domain/AuthService';

type SessionContextValue = {
  session: SessionState;
  /** Újra megpróbálja betölteni a mentett munkamenetet (az `unreachable` állapotból). */
  retry: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

/**
 * Az új állapot egy változás után. Ha ugyanaz a felhasználó maradt, ugyanolyan erős
 * belépéssel (pl. csak megújult a belépőjegy), a régi objektumot adja vissza, így semmi
 * nem rajzolódik újra.
 */
function nextSessionState(previous: SessionState, user: SessionUser | null): SessionState {
  if (user === null) {
    return previous.status === 'signedOut' ? previous : { status: 'signedOut' };
  }
  if (previous.status === 'signedIn' && previous.userId === user.id && previous.aal === user.aal) {
    return previous;
  }
  return { status: 'signedIn', userId: user.id, aal: user.aal };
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
 *
 * Kijelentkezéskor, vagy ha más lép be (pl. az anonim helyett egy host), törli a
 * gyorsítótárat (TanStack Query): egy megosztott telefonon se maradjon ott az előző
 * felhasználó adata.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const { auth } = useServices();
  const queryClient = useQueryClient();
  const [session, setSession] = useState<SessionState>({ status: 'loading' });
  // Az utoljára bejelentkezett felhasználó azonosítója (a gyorsítótár törléséhez)
  const lastUserId = useRef<string | null>(null);

  useEffect(() => {
    // Előbb feliratkozunk, hogy a betöltés közbeni változás se vesszen el
    const unsubscribe = auth.onUserChange((user) => {
      const userId = user?.id ?? null;
      // Kilépett, vagy más lépett be. Még az új állapot kirajzolása ELŐTT töröljük az előző
      // felhasználó adatait, így egyetlen képernyő sem láthatja őket.
      if (lastUserId.current !== null && lastUserId.current !== userId) {
        queryClient.removeQueries();
      }
      lastUserId.current = userId;
      setSession((previous) => nextSessionState(previous, user));
    });
    // A mentett munkamenet betöltése induláskor
    void auth.restoreSession().then((restored) => setSession(applyRestored(restored)));
    return unsubscribe;
  }, [auth, queryClient]);

  // A visszaállított munkamenet felhasználóját is megjegyezzük (a fenti feliratkozás csak a
  // későbbi változásokról szól)
  useEffect(() => {
    if (session.status === 'signedIn') {
      lastUserId.current = session.userId;
    }
  }, [session]);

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
import { useQueryClient } from '@tanstack/react-query';
import { act, waitFor } from '@testing-library/react-native';

import {
  createFakeServices,
  FAKE_TOTP_CODE,
  makeProfile,
  makeStaffAccount,
} from '@/test-utils/fakeServices';
import { renderHookWithProviders } from '@/test-utils/renderWithProviders';

import { useSession } from './SessionProvider';

/** A munkamenet és a teszt gyorsítótára (ugyanazt látja, mint az app). */
function useSessionAndCache() {
  return { ...useSession(), queryClient: useQueryClient() };
}

describe('SessionProvider', () => {
  it('induláskor betölti a mentett munkamenetet', async () => {
    const services = createFakeServices({ signedInAs: makeProfile({ id: 'user-1' }) });

    const { result } = await renderHookWithProviders(() => useSession(), { services });

    await waitFor(() => {
      expect(result.current.session).toEqual({ status: 'signedIn', userId: 'user-1', aal: 'aal1' });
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

    expect(result.current.session).toEqual({ status: 'signedIn', userId: 'user-1', aal: 'aal1' });
  });

  it('követi a be- és kijelentkezést', async () => {
    const services = createFakeServices();
    const { result } = await renderHookWithProviders(() => useSession(), { services });
    await waitFor(() => {
      expect(result.current.session.status).toBe('signedOut');
    });

    await act(() => services.auth.signInAnonymously());
    expect(result.current.session).toEqual({ status: 'signedIn', userId: 'anon-1', aal: 'aal1' });

    await act(() => services.auth.signOut());
    expect(result.current.session).toEqual({ status: 'signedOut' });
  });

  it('a 2FA után ugyanaz a felhasználó marad, de a belépés aal2 lesz', async () => {
    const services = createFakeServices({ staff: [makeStaffAccount()] });
    const { result } = await renderHookWithProviders(() => useSession(), { services });
    await act(() => services.auth.signInWithPassword('host@aura.test', 'jelszo-12345'));
    expect(result.current.session).toEqual({ status: 'signedIn', userId: 'host-1', aal: 'aal1' });

    await act(() => services.twoFactor.verify('factor-host-1', FAKE_TOTP_CODE));

    expect(result.current.session).toEqual({ status: 'signedIn', userId: 'host-1', aal: 'aal2' });
  });

  it('kijelentkezéskor törli a gyorsítótárat', async () => {
    const services = createFakeServices({ signedInAs: makeProfile({ id: 'user-1' }) });
    const { result } = await renderHookWithProviders(() => useSessionAndCache(), { services });
    await waitFor(() => {
      expect(result.current.session.status).toBe('signedIn');
    });
    result.current.queryClient.setQueryData(['titok'], 'az első felhasználó adata');

    await act(() => services.auth.signOut());

    expect(result.current.queryClient.getQueryData(['titok'])).toBeUndefined();
  });

  it('ha más lép be (az anonim helyett egy host), szintén törli', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ id: 'user-1' }),
      staff: [makeStaffAccount()],
    });
    const { result } = await renderHookWithProviders(() => useSessionAndCache(), { services });
    await waitFor(() => {
      expect(result.current.session.status).toBe('signedIn');
    });
    result.current.queryClient.setQueryData(['titok'], 'az anonim felhasználó adata');

    await act(() => services.auth.signInWithPassword('host@aura.test', 'jelszo-12345'));

    expect(result.current.queryClient.getQueryData(['titok'])).toBeUndefined();
  });

  it('belépéskor (kijelentkezett állapotból) és 2FA után nem töröl', async () => {
    const services = createFakeServices({ staff: [makeStaffAccount()] });
    const { result } = await renderHookWithProviders(() => useSessionAndCache(), { services });
    await waitFor(() => {
      expect(result.current.session.status).toBe('signedOut');
    });
    result.current.queryClient.setQueryData(['marad'], 'adat');

    await act(() => services.auth.signInWithPassword('host@aura.test', 'jelszo-12345'));
    await act(() => services.twoFactor.verify('factor-host-1', FAKE_TOTP_CODE));

    expect(result.current.queryClient.getQueryData(['marad'])).toBe('adat');
  });
});
```

### `src/test-utils/fakeServices.ts`

```ts
import type { Services } from '@/core/di/ServiceProvider';
import { AppError } from '@/core/errors/AppError';
import type {
  AssuranceLevel,
  RestoredSession,
  SessionUser,
} from '@/features/auth/domain/AuthService';
import { DisplayNameError } from '@/features/profile/domain/displayName';
import type { Profile } from '@/features/profile/domain/Profile';

/** Egy tesztprofil. Alapból egy anonim felhasználó, akinek már van neve. */
export function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return { id: 'user-1', role: 'anonymous', displayName: 'Csendes Bagoly', ...overrides };
}

/** Az „ál” hitelesítő app titkos kulcsa és az egyetlen kód, amit a „szerver” elfogad. */
export const FAKE_TOTP_SECRET = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
export const FAKE_TOTP_CODE = '123456';

/** Egy munkatársi fiók a „szerveren”: e-mail-cím, jelszó és a profilja. */
export type FakeStaffAccount = {
  email: string;
  password: string;
  profile: Profile;
  /** Be van-e már állítva a hitelesítő app (2FA). Alapból nincs */
  twoFactor?: boolean;
};

/** Egy host (2FA nélkül), a tesztekben ezzel lehet belépni. */
export function makeStaffAccount(overrides: Partial<FakeStaffAccount> = {}): FakeStaffAccount {
  return {
    email: 'host@aura.test',
    password: 'jelszo-12345',
    profile: makeProfile({ id: 'host-1', role: 'host', displayName: 'Napsugár' }),
    ...overrides,
  };
}

export type FakeServicesOptions = {
  /** Ki van bejelentkezve induláskor (alapból senki) */
  signedInAs?: Profile;
  /** A bejelentkezett felhasználó belépésének erőssége (alapból aal1; 2FA után aal2) */
  aal?: AssuranceLevel;
  /** További felhasználók a „szerveren” (pl. hogy egy név már foglalt legyen) */
  otherProfiles?: Profile[];
  /** Munkatársi fiókok, amelyekkel e-mail-címmel és jelszóval be lehet lépni */
  staff?: FakeStaffAccount[];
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
export function createFakeServices({
  signedInAs,
  aal = 'aal1',
  otherProfiles = [],
  staff = [],
}: FakeServicesOptions = {}) {
  const profiles = new Map<string, Profile>();
  for (const profile of [
    ...otherProfiles,
    ...staff.map((account) => account.profile),
    ...(signedInAs ? [signedInAs] : []),
  ]) {
    profiles.set(profile.id, profile);
  }
  // Kinek van már beállított hitelesítő appja
  const verifiedFactors = new Set(
    staff.filter((account) => account.twoFactor).map((account) => account.profile.id),
  );
  let currentUser: SessionUser | null = signedInAs ? { id: signedInAs.id, aal } : null;
  let nextUserNumber = 1;
  const listeners = new Set<(user: SessionUser | null) => void>();

  /** Belépés, kilépés vagy 2FA: szól a feliratkozóknak (mint a Supabase onAuthStateChange). */
  function setCurrentUser(user: SessionUser | null) {
    currentUser = user;
    listeners.forEach((listener) => listener(user));
  }

  /** A bejelentkezett felhasználó, vagy hiba, ha nincs ilyen. */
  function requireUser(): SessionUser {
    if (!currentUser) {
      throw new AppError('UNAUTHORIZED', 'not_authenticated');
    }
    return currentUser;
  }

  const auth = {
    restoreSession: jest.fn(async (): Promise<RestoredSession> =>
      currentUser
        ? { status: 'signedIn', userId: currentUser.id, aal: currentUser.aal }
        : { status: 'signedOut' },
    ),
    onUserChange: jest.fn((listener: (user: SessionUser | null) => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    }),
    signInAnonymously: jest.fn(async () => {
      const id = `anon-${nextUserNumber++}`;
      // A valódi szerveren ezt a trigger csinálja (6. feladat)
      profiles.set(id, { id, role: 'anonymous', displayName: null });
      setCurrentUser({ id, aal: 'aal1' });
      return id;
    }),
    signInWithPassword: jest.fn(async (email: string, password: string) => {
      const account = staff.find((item) => item.email === email && item.password === password);
      if (!account) {
        throw new AppError('UNAUTHORIZED', 'invalid_credentials');
      }
      // Jelszóval a belépés még csak aal1: a 2FA kód emeli aal2-re
      setCurrentUser({ id: account.profile.id, aal: 'aal1' });
      return account.profile.id;
    }),
    signOut: jest.fn(async () => {
      setCurrentUser(null);
    }),
  };

  const twoFactor = {
    getVerifiedFactorId: jest.fn(async () => {
      const user = requireUser();
      return verifiedFactors.has(user.id) ? `factor-${user.id}` : null;
    }),
    startEnrollment: jest.fn(async () => {
      const user = requireUser();
      return {
        factorId: `factor-${user.id}`,
        secret: FAKE_TOTP_SECRET,
        uri: `otpauth://totp/Aura:${user.id}?secret=${FAKE_TOTP_SECRET}&issuer=Aura`,
      };
    }),
    verify: jest.fn(async (_factorId: string, code: string) => {
      const user = requireUser();
      if (code !== FAKE_TOTP_CODE) {
        throw new AppError('VALIDATION', 'mfa_verification_failed');
      }
      verifiedFactors.add(user.id);
      setCurrentUser({ id: user.id, aal: 'aal2' });
    }),
  };

  const profileRepository = {
    getProfile: jest.fn(async (userId: string) => profiles.get(userId) ?? null),
    updateDisplayName: jest.fn(async (name: string) => {
      const me = currentUser ? profiles.get(currentUser.id) : undefined;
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

  return { auth, twoFactor, profiles: profileRepository } satisfies Services;
}

export type FakeServices = ReturnType<typeof createFakeServices>;
```

### `src/test-utils/renderWithProviders.tsx`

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

/**
 * Az app providerei a teszt számára: minden teszt saját, üres gyorsítótárat kap.
 * A navigációs tesztek (renderRouter) ezt közvetlenül is használják `wrapper`-ként.
 */
export function createTestProviders({
  language = 'hu',
  services = createFakeServices(),
}: ProvidersOptions = {}) {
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

### `src/app/_layout.tsx` – 4. lépés (módosítás)

Ebben a lépésben csak két sor kerül be (a 6. lépésben az egész fájlt lecseréled). Az importok közé, az `AuthService` importja alá:

```tsx
import { createSupabaseAuthService } from '@/features/auth/data/supabaseAuthService';
import { createSupabaseTwoFactorService } from '@/features/auth/data/supabaseTwoFactorService';
```

És a `services` objektumba, az `auth` sor alá:

```tsx
const services: Services = {
  auth: createSupabaseAuthService(supabase),
  twoFactor: createSupabaseTwoFactorService(supabase),
  profiles: createSupabaseProfileRepository(supabase),
};
```

### `src/features/profile/domain/Profile.ts`

```ts
/** Az app szerepkörei (az adatbázisban: `profiles.role`). */
export type UserRole = 'anonymous' | 'host' | 'admin';

/** A munkatársak szerepkörei: nekik jelszavuk és kötelező 2FA-juk van. */
export type StaffRole = Exclude<UserRole, 'anonymous'>;

/** Munkatárs-e (host vagy admin)? */
export function isStaffRole(role: UserRole): role is StaffRole {
  return role === 'host' || role === 'admin';
}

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

### `src/shared/i18n/locales/hu.ts`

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
      changeIntro: 'Ezen a néven látnak mások a beszélgetésekben. Bármikor megváltoztathatod.',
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
  staff: {
    roles: {
      host: 'host',
      admin: 'admin',
    },
    signOut: 'Kijelentkezés',
    login: {
      title: 'Munkatárs belépés',
      intro: 'Ez a belépés a hostoknak és az adminnak szól.',
      anonymousWarning:
        'Figyelem: ezen a telefonon most {{name}} néven, anonim felhasználóként vagy bent. Ha munkatársként belépsz, ez az anonim fiók a beszélgetéseivel együtt elvész erről a telefonról.',
      email: 'E-mail-cím',
      password: 'Jelszó',
      submit: 'Belépés',
      errors: {
        emailRequired: 'Add meg az e-mail-címed.',
        passwordRequired: 'Add meg a jelszavad.',
        invalidCredentials: 'Hibás e-mail-cím vagy jelszó.',
        notStaff:
          'Ez nem munkatársi fiók. Kérd meg az admint, hogy állítsa be a szerepköröd, és lépj be újra.',
      },
    },
    twoFactor: {
      title: 'Kétlépcsős azonosítás',
      setupIntro:
        'A munkatársi fiókhoz kötelező a kétlépcsős azonosítás: a jelszó mellé egy hitelesítő app 6 jegyű kódja is kell. Telepíts egy ilyen appot (pl. Google Authenticator vagy Microsoft Authenticator), majd kezdd el a beállítást.',
      start: 'Beállítás indítása',
      addStep: '1. Add hozzá az Aurát a hitelesítő appodhoz.',
      openApp: 'Megnyitás a hitelesítő appban',
      openAppFailed:
        'Nem találtunk hitelesítő appot, amelyik megnyitná. Add hozzá kézzel, az alábbi kulccsal.',
      manualKey: 'Vagy add hozzá kézzel ezzel a kulccsal (fiók: Aura):',
      codeStep: '2. Írd be a 6 jegyű kódot, amit az app mutat.',
      verifyIntro: 'Írd be a hitelesítő appod 6 jegyű kódját.',
      codeLabel: '6 jegyű kód',
      verify: 'Ellenőrzés',
      lostDevice:
        'Elveszett vagy új a telefonod? Kérd meg az admint, hogy állítsa vissza a kétlépcsős azonosításodat.',
      errors: {
        invalidFormat: 'A kód 6 számjegyből áll.',
        wrongCode: 'Hibás kód. Nézd meg újra az appban: a kód 30 másodpercenként változik.',
      },
    },
    home: {
      greeting: 'Szia, {{name}}!',
      greetingNoName: 'Szia!',
      signedInAs: 'Munkatársként vagy bejelentkezve ({{role}}).',
      placeholder: 'Hamarosan itt jelennek meg a beszélgetéseid.',
    },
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
      changeIntro: 'Others see you by this name in conversations. You can change it any time.',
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
  staff: {
    roles: {
      host: 'host',
      admin: 'admin',
    },
    signOut: 'Sign out',
    login: {
      title: 'Staff sign-in',
      intro: 'This sign-in is for hosts and the admin.',
      anonymousWarning:
        'Heads up: on this phone you are currently signed in anonymously as {{name}}. If you sign in as staff, this anonymous account and its conversations will be lost from this phone.',
      email: 'Email',
      password: 'Password',
      submit: 'Sign in',
      errors: {
        emailRequired: 'Enter your email address.',
        passwordRequired: 'Enter your password.',
        invalidCredentials: 'Wrong email or password.',
        notStaff:
          'This is not a staff account. Ask the admin to set your role, then sign in again.',
      },
    },
    twoFactor: {
      title: 'Two-step verification',
      setupIntro:
        'Staff accounts require two-step verification: besides your password, you also need a 6-digit code from an authenticator app. Install one (for example Google Authenticator or Microsoft Authenticator), then start the setup.',
      start: 'Start setup',
      addStep: '1. Add Aura to your authenticator app.',
      openApp: 'Open in authenticator app',
      openAppFailed:
        "We couldn't find an authenticator app to open. Add it manually with the key below.",
      manualKey: 'Or add it manually with this key (account: Aura):',
      codeStep: '2. Enter the 6-digit code the app shows.',
      verifyIntro: 'Enter the 6-digit code from your authenticator app.',
      codeLabel: '6-digit code',
      verify: 'Verify',
      lostDevice: 'Lost or new phone? Ask the admin to reset your two-step verification.',
      errors: {
        invalidFormat: 'The code has 6 digits.',
        wrongCode: 'Wrong code. Check the app again: the code changes every 30 seconds.',
      },
    },
    home: {
      greeting: 'Hi, {{name}}!',
      greetingNoName: 'Hi!',
      signedInAs: 'You are signed in as staff ({{role}}).',
      placeholder: 'Your conversations will show up here soon.',
    },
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
      changeIntro:
        'Unter diesem Namen sehen dich die anderen in Gesprächen. Du kannst ihn jederzeit ändern.',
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
  staff: {
    roles: {
      host: 'Host',
      admin: 'Admin',
    },
    signOut: 'Abmelden',
    login: {
      title: 'Anmeldung für Mitarbeitende',
      intro: 'Diese Anmeldung ist für die Hosts und den Admin.',
      anonymousWarning:
        'Achtung: Auf diesem Handy bist du gerade anonym als {{name}} angemeldet. Wenn du dich als Mitarbeiter:in anmeldest, geht dieses anonyme Konto mit seinen Gesprächen auf diesem Handy verloren.',
      email: 'E-Mail-Adresse',
      password: 'Passwort',
      submit: 'Anmelden',
      errors: {
        emailRequired: 'Gib deine E-Mail-Adresse ein.',
        passwordRequired: 'Gib dein Passwort ein.',
        invalidCredentials: 'E-Mail-Adresse oder Passwort ist falsch.',
        notStaff:
          'Das ist kein Mitarbeiterkonto. Bitte den Admin, deine Rolle einzustellen, und melde dich dann erneut an.',
      },
    },
    twoFactor: {
      title: 'Zwei-Faktor-Authentifizierung',
      setupIntro:
        'Für Mitarbeiterkonten ist die Zwei-Faktor-Authentifizierung Pflicht: Neben dem Passwort brauchst du einen 6-stelligen Code aus einer Authenticator-App. Installiere eine (z. B. Google Authenticator oder Microsoft Authenticator) und starte dann die Einrichtung.',
      start: 'Einrichtung starten',
      addStep: '1. Füge Aura in deiner Authenticator-App hinzu.',
      openApp: 'In der Authenticator-App öffnen',
      openAppFailed:
        'Wir haben keine Authenticator-App gefunden, die das öffnen kann. Füge Aura manuell mit dem Schlüssel unten hinzu.',
      manualKey: 'Oder füge Aura manuell mit diesem Schlüssel hinzu (Konto: Aura):',
      codeStep: '2. Gib den 6-stelligen Code ein, den die App anzeigt.',
      verifyIntro: 'Gib den 6-stelligen Code aus deiner Authenticator-App ein.',
      codeLabel: '6-stelliger Code',
      verify: 'Bestätigen',
      lostDevice:
        'Handy verloren oder neu? Bitte den Admin, deine Zwei-Faktor-Authentifizierung zurückzusetzen.',
      errors: {
        invalidFormat: 'Der Code hat 6 Ziffern.',
        wrongCode:
          'Falscher Code. Schau noch einmal in die App: Der Code ändert sich alle 30 Sekunden.',
      },
    },
    home: {
      greeting: 'Hallo, {{name}}!',
      greetingNoName: 'Hallo!',
      signedInAs: 'Du bist als Mitarbeiter:in angemeldet ({{role}}).',
      placeholder: 'Deine Gespräche erscheinen bald hier.',
    },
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

### `src/features/staff/domain/twoFactorCode.ts`

```ts
/** A hitelesítő appok 6 jegyű kódot mutatnak, ami 30 másodpercenként változik. */
export const TOTP_CODE_LENGTH = 6;

/**
 * A beírt kód szóközök nélkül, ha pontosan 6 számjegy; különben `null`.
 * (Néhány app „123 456” alakban mutatja: a szóközt elfogadjuk.)
 */
export function normalizeTotpCode(input: string): string | null {
  const code = input.replace(/\s/g, '');
  return /^\d{6}$/.test(code) ? code : null;
}

/**
 * A titkos kulcs négyes csoportokban („JBSW Y3DP …”), hogy kézzel is könnyű legyen
 * begépelni a hitelesítő appba. A szóközöket az appok figyelmen kívül hagyják.
 */
export function formatSecretKey(secret: string): string {
  return secret.match(/.{1,4}/g)?.join(' ') ?? '';
}
```

### `src/features/staff/domain/twoFactorCode.test.ts`

```ts
import { formatSecretKey, normalizeTotpCode } from './twoFactorCode';

describe('normalizeTotpCode', () => {
  it('a 6 számjegyű kódot elfogadja, a szóközöket kiveszi', () => {
    expect(normalizeTotpCode('123456')).toBe('123456');
    expect(normalizeTotpCode(' 123 456 ')).toBe('123456');
  });

  it('a rövid, a hosszú és a nem csak számjegyből álló kódot elutasítja', () => {
    expect(normalizeTotpCode('12345')).toBeNull();
    expect(normalizeTotpCode('1234567')).toBeNull();
    expect(normalizeTotpCode('12345a')).toBeNull();
    expect(normalizeTotpCode('')).toBeNull();
  });
});

describe('formatSecretKey', () => {
  it('négyes csoportokra bontja a kulcsot', () => {
    expect(formatSecretKey('JBSWY3DPEHPK3PXP')).toBe('JBSW Y3DP EHPK 3PXP');
    expect(formatSecretKey('ABCDEF')).toBe('ABCD EF');
    expect(formatSecretKey('')).toBe('');
  });
});
```

### `src/features/staff/application/staffAuth.ts`

```ts
import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useServices } from '@/core/di/ServiceProvider';
import { AppError } from '@/core/errors/AppError';
import { useSession } from '@/features/auth/application/SessionProvider';
import { profileKeys } from '@/features/profile/application/profileQueries';
import { isStaffRole } from '@/features/profile/domain/Profile';

/** A 2FA lekérdezések kulcsai a gyorsítótárban. */
export const twoFactorKeys = {
  verifiedFactor: (userId: string | null) => ['twoFactor', 'verifiedFactor', userId] as const,
};

export type StaffCredentials = { email: string; password: string };

/**
 * Munkatárs belépése e-mail-címmel és jelszóval.
 *
 * Belépés után ellenőrzi, hogy a fiók tényleg munkatársi-e (host vagy admin). Ha nem (pl. az
 * admin elfelejtette beállítani a szerepkört), kijelentkezik, és `AppError('FORBIDDEN')`-t dob:
 * egy ilyen fiók ne kerüljön az anonim felhasználók közé.
 *
 * Siker után nem kell navigálni: a kapuőr (useAppGate) a 2FA képernyőre visz.
 */
export function useStaffSignIn() {
  const { auth, profiles } = useServices();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ email, password }: StaffCredentials) => {
      const userId = await auth.signInWithPassword(email, password);
      // Ugyanazzal a kulccsal kérjük le, mint a useMyProfile: a kapuőr már a kész profilt kapja
      const profile = await queryClient.fetchQuery({
        queryKey: profileKeys.detail(userId),
        queryFn: () => profiles.getProfile(userId),
      });
      if (!profile || !isStaffRole(profile.role)) {
        await auth.signOut();
        throw new AppError('FORBIDDEN', 'not_staff');
      }
    },
  });
}

/** Kijelentkezés ezen a telefonon. A gyorsítótárat a SessionProvider üríti. */
export function useSignOut() {
  const { auth } = useServices();
  return useMutation({ mutationFn: () => auth.signOut() });
}

/**
 * A bejelentkezett felhasználó már beállított hitelesítő appja: a faktor azonosítója,
 * vagy `null`, ha még nincs (ilyenkor a beállítás jön, különben a kód kérése).
 */
export function useVerifiedTotpFactor() {
  const { twoFactor } = useServices();
  const { session } = useSession();
  const userId = session.status === 'signedIn' ? session.userId : null;

  return useQuery({
    queryKey: twoFactorKeys.verifiedFactor(userId),
    queryFn: userId ? () => twoFactor.getVerifiedFactorId() : skipToken,
  });
}

/** Új hitelesítő app beállításának indítása: titkos kulcs és `otpauth://` link. */
export function useStartTotpEnrollment() {
  const { twoFactor } = useServices();
  return useMutation({ mutationFn: () => twoFactor.startEnrollment() });
}

/**
 * A 6 jegyű kód ellenőrzése. Siker után a belépés aal2 lesz, és a kapuőr továbbvisz
 * (itt sem kell navigálni).
 */
export function useVerifyTotp() {
  const { twoFactor } = useServices();
  return useMutation({
    mutationFn: ({ factorId, code }: { factorId: string; code: string }) =>
      twoFactor.verify(factorId, code),
  });
}
```

### `src/features/staff/ui/StaffLoginScreen.tsx`

```tsx
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { AppError } from '@/core/errors/AppError';
import { createLogger } from '@/core/logger/logger';
import { useMyProfile } from '@/features/profile/application/profileQueries';
import { useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Button, Card, Screen, TextField } from '@/shared/ui';

import { useStaffSignIn } from '../application/staffAuth';

const logger = createLogger('StaffLoginScreen');

/** Ami miatt a belépés nem sikerült. */
type LoginProblem =
  | 'emailRequired'
  | 'passwordRequired'
  | 'invalidCredentials'
  | 'notStaff'
  | 'network'
  | 'rateLimited'
  | 'unknown';

/** A belépéskor kapott hibából a felhasználónak szóló üzenet „kulcsa”. */
function toLoginProblem(error: unknown): LoginProblem {
  if (error instanceof AppError) {
    switch (error.code) {
      case 'UNAUTHORIZED':
        return 'invalidCredentials';
      case 'FORBIDDEN':
        return 'notStaff';
      case 'NETWORK':
        return 'network';
      case 'RATE_LIMITED':
        return 'rateLimited';
    }
  }
  logger.error('A munkatárs belépése nem sikerült', { error });
  return 'unknown';
}

/**
 * Munkatárs (host, admin) belépése e-mail-címmel és jelszóval. A Beállításokból nyílik,
 * a verziószámra koppintva (rejtett belépés).
 *
 * Sikeres belépés után nem kell navigálni: a kapuőr a 2FA képernyőre visz.
 */
export function StaffLoginScreen() {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const { data: profile } = useMyProfile();
  const signIn = useStaffSignIn();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState<LoginProblem | null>(null);

  // Ha a telefonon már van névvel rendelkező anonim fiók, a belépés átveszi a helyét
  const anonymousName = profile?.role === 'anonymous' ? profile.displayName : null;

  const submit = () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setProblem('emailRequired');
      return;
    }
    if (!password) {
      setProblem('passwordRequired');
      return;
    }
    setProblem(null);
    signIn.mutate(
      { email: trimmedEmail, password },
      { onError: (error) => setProblem(toLoginProblem(error)) },
    );
  };

  let errorText: string | undefined;
  if (problem === 'network' || problem === 'rateLimited' || problem === 'unknown') {
    errorText = t(`errors.${problem}`);
  } else if (problem !== null && problem !== 'emailRequired') {
    errorText = t(`staff.login.errors.${problem}`);
  }

  return (
    // Fölül nem kell biztonsági sáv: a fejléc (a „vissza” nyíllal) már helyet hagy
    <Screen scroll edges={['bottom', 'left', 'right']}>
      <AppText color="textSecondary">{t('staff.login.intro')}</AppText>

      {anonymousName ? (
        <Card>
          <AppText color="warning" accessibilityRole="alert">
            {t('staff.login.anonymousWarning', { name: anonymousName })}
          </AppText>
        </Card>
      ) : null}

      <TextField
        label={t('staff.login.email')}
        value={email}
        onChangeText={(text) => {
          setEmail(text);
          setProblem(null);
        }}
        error={problem === 'emailRequired' ? t('staff.login.errors.emailRequired') : undefined}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        // A jelszókezelő (pl. Google, iCloud) felajánlhatja a mentett adatokat
        autoComplete="email"
        textContentType="username"
        returnKeyType="next"
        editable={!signIn.isPending}
      />
      <TextField
        label={t('staff.login.password')}
        value={password}
        onChangeText={(text) => {
          setPassword(text);
          setProblem(null);
        }}
        error={errorText}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="done"
        onSubmitEditing={submit}
        editable={!signIn.isPending}
      />
      <Button
        title={t('staff.login.submit')}
        size="lg"
        fullWidth
        loading={signIn.isPending}
        onPress={submit}
        style={styles.submit}
      />
    </Screen>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    submit: {
      marginTop: theme.spacing.sm,
    },
  });
```

### `src/features/staff/ui/StaffLoginScreen.test.tsx`

```tsx
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { AppError } from '@/core/errors/AppError';
import { createFakeServices, makeProfile, makeStaffAccount } from '@/test-utils/fakeServices';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { StaffLoginScreen } from './StaffLoginScreen';

const emailField = () => screen.getByLabelText('E-mail-cím');
const passwordField = () => screen.getByLabelText('Jelszó');
const pressSignIn = () => fireEvent.press(screen.getByRole('button', { name: 'Belépés' }));

/** Kitölti a két mezőt, és megnyomja a „Belépés”-t. */
async function signIn(email: string, password: string) {
  await fireEvent.changeText(emailField(), email);
  await fireEvent.changeText(passwordField(), password);
  await pressSignIn();
}

describe('StaffLoginScreen', () => {
  it('üres mezőknél szól, és nem próbál belépni', async () => {
    const services = createFakeServices();
    await renderWithProviders(<StaffLoginScreen />, { services });

    await pressSignIn();
    expect(screen.getByText('Add meg az e-mail-címed.')).toBeTruthy();

    await fireEvent.changeText(emailField(), 'host@aura.test');
    await pressSignIn();
    expect(screen.getByText('Add meg a jelszavad.')).toBeTruthy();

    expect(services.auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it('helyes adatokkal belép (az e-mail-cím elejéről és végéről a szóköz lekerül)', async () => {
    const services = createFakeServices({ staff: [makeStaffAccount()] });
    await renderWithProviders(<StaffLoginScreen />, { services });

    await signIn('  host@aura.test ', 'jelszo-12345');

    await waitFor(() => {
      expect(services.profiles.getProfile).toHaveBeenCalledWith('host-1');
    });
    expect(services.auth.signInWithPassword).toHaveBeenCalledWith('host@aura.test', 'jelszo-12345');
    expect(services.auth.signOut).not.toHaveBeenCalled();
  });

  it('hibás jelszónál érthető üzenet', async () => {
    const services = createFakeServices({ staff: [makeStaffAccount()] });
    await renderWithProviders(<StaffLoginScreen />, { services });

    await signIn('host@aura.test', 'rossz-jelszo');

    expect(await screen.findByText('Hibás e-mail-cím vagy jelszó.')).toBeTruthy();
  });

  it('nem munkatársi fióknál kijelentkezik, és szól', async () => {
    // Pl. az admin létrehozta a fiókot, de a szerepkörét elfelejtette beállítani
    const account = makeStaffAccount({ profile: makeProfile({ id: 'user-9', role: 'anonymous' }) });
    const services = createFakeServices({ staff: [account] });
    await renderWithProviders(<StaffLoginScreen />, { services });

    await signIn('host@aura.test', 'jelszo-12345');

    expect(await screen.findByText(/Ez nem munkatársi fiók/)).toBeTruthy();
    expect(services.auth.signOut).toHaveBeenCalledTimes(1);
  });

  it('hálózati hibánál a közös üzenet jön', async () => {
    const services = createFakeServices({ staff: [makeStaffAccount()] });
    services.auth.signInWithPassword.mockRejectedValueOnce(new AppError('NETWORK', 'offline'));
    await renderWithProviders(<StaffLoginScreen />, { services });

    await signIn('host@aura.test', 'jelszo-12345');

    expect(await screen.findByText(/Nem érjük el a szervert/)).toBeTruthy();
  });

  it('ha a telefonon névvel rendelkező anonim fiók van, figyelmeztet, hogy elvész', async () => {
    const services = createFakeServices({ signedInAs: makeProfile() });
    await renderWithProviders(<StaffLoginScreen />, { services });

    expect(
      await screen.findByText(/most Csendes Bagoly néven, anonim felhasználóként/),
    ).toBeTruthy();
  });

  it('fiók nélkül nincs figyelmeztetés', async () => {
    await renderWithProviders(<StaffLoginScreen />);

    expect(screen.queryByText(/anonim felhasználóként/)).toBeNull();
  });
});
```

### `src/features/staff/ui/TwoFactorCodeForm.tsx`

```tsx
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppError } from '@/core/errors/AppError';
import { createLogger } from '@/core/logger/logger';
import { useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { Button, TextField } from '@/shared/ui';

import { useVerifyTotp } from '../application/staffAuth';
import { normalizeTotpCode, TOTP_CODE_LENGTH } from '../domain/twoFactorCode';

const logger = createLogger('TwoFactorCodeForm');

/** Ami miatt az ellenőrzés nem sikerült. */
type CodeProblem = 'invalidFormat' | 'wrongCode' | 'network' | 'rateLimited' | 'unknown';

function toCodeProblem(error: unknown): CodeProblem {
  if (error instanceof AppError) {
    switch (error.code) {
      case 'VALIDATION':
        return 'wrongCode';
      case 'NETWORK':
        return 'network';
      case 'RATE_LIMITED':
        return 'rateLimited';
    }
  }
  logger.error('A 2FA kód ellenőrzése nem sikerült', { error });
  return 'unknown';
}

export type TwoFactorCodeFormProps = {
  /** A hitelesítő app (faktor) azonosítója, amelyiknek a kódját ellenőrizzük */
  factorId: string;
};

/**
 * A 6 jegyű kód beírása és ellenőrzése. A beállításkor és a belépéskor is ez látszik.
 * Siker után nem kell semmit tenni: a belépés aal2 lesz, és a kapuőr továbbvisz.
 */
export function TwoFactorCodeForm({ factorId }: TwoFactorCodeFormProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const verify = useVerifyTotp();
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState<CodeProblem | null>(null);

  const submit = () => {
    const normalized = normalizeTotpCode(code);
    if (!normalized) {
      setProblem('invalidFormat');
      return;
    }
    setProblem(null);
    verify.mutate(
      { factorId, code: normalized },
      {
        onError: (error) => {
          setProblem(toCodeProblem(error));
          // Hibás kódnál üres mezővel jöhet a következő próbálkozás
          setCode('');
        },
      },
    );
  };

  let errorText: string | undefined;
  if (problem === 'network' || problem === 'rateLimited' || problem === 'unknown') {
    errorText = t(`errors.${problem}`);
  } else if (problem !== null) {
    errorText = t(`staff.twoFactor.errors.${problem}`);
  }

  return (
    <View style={styles.container}>
      <TextField
        label={t('staff.twoFactor.codeLabel')}
        value={code}
        onChangeText={(text) => {
          setCode(text);
          setProblem(null);
        }}
        error={errorText}
        keyboardType="number-pad"
        // A „123 456” alakot is elfogadjuk (6 számjegy + 1 szóköz)
        maxLength={TOTP_CODE_LENGTH + 1}
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        returnKeyType="done"
        onSubmitEditing={submit}
        editable={!verify.isPending}
      />
      <Button
        title={t('staff.twoFactor.verify')}
        size="lg"
        fullWidth
        loading={verify.isPending}
        onPress={submit}
      />
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      gap: theme.spacing.md,
    },
  });
```

### `src/features/staff/ui/TwoFactorSetup.tsx`

```tsx
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { AppError } from '@/core/errors/AppError';
import { useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Button, Card } from '@/shared/ui';

import { useStartTotpEnrollment } from '../application/staffAuth';
import { formatSecretKey } from '../domain/twoFactorCode';
import { TwoFactorCodeForm } from './TwoFactorCodeForm';

/**
 * A hitelesítő app beállítása (az első munkatársi belépéskor):
 * 1. a „Beállítás indítása” kér egy új titkos kulcsot a szervertől;
 * 2. az Aura a hitelesítő appba kerül: egy `otpauth://` linkkel, vagy a kulcs begépelésével;
 * 3. az app első 6 jegyű kódja igazolja, hogy minden rendben van.
 *
 * QR-kód szándékosan nincs: telefonon a hitelesítő app általában ugyanazon a telefonon van,
 * a saját képernyőjét pedig nem tudja beolvasni.
 */
export function TwoFactorSetup() {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const enrollment = useStartTotpEnrollment();
  const [openFailed, setOpenFailed] = useState(false);

  if (!enrollment.data) {
    const failed = enrollment.error;
    return (
      <View style={styles.container}>
        <AppText>{t('staff.twoFactor.setupIntro')}</AppText>
        {failed ? (
          <AppText color="danger" accessibilityRole="alert">
            {failed instanceof AppError && failed.code === 'NETWORK'
              ? t('errors.network')
              : t('errors.unknown')}
          </AppText>
        ) : null}
        <Button
          title={t('staff.twoFactor.start')}
          size="lg"
          fullWidth
          loading={enrollment.isPending}
          onPress={() => enrollment.mutate()}
        />
      </View>
    );
  }

  const { factorId, secret, uri } = enrollment.data;

  const openAuthenticator = async () => {
    setOpenFailed(false);
    try {
      // Az otpauth:// linket a telefonra telepített hitelesítő app nyitja meg
      await Linking.openURL(uri);
    } catch {
      setOpenFailed(true);
    }
  };

  return (
    <View style={styles.container}>
      <AppText variant="bodyStrong">{t('staff.twoFactor.addStep')}</AppText>
      <Button
        title={t('staff.twoFactor.openApp')}
        variant="secondary"
        fullWidth
        onPress={() => void openAuthenticator()}
      />
      {openFailed ? (
        <AppText color="danger" accessibilityRole="alert">
          {t('staff.twoFactor.openAppFailed')}
        </AppText>
      ) : null}
      <AppText color="textSecondary">{t('staff.twoFactor.manualKey')}</AppText>
      <Card>
        {/* Kijelölhető: hosszan nyomva másolható */}
        <AppText variant="bodyStrong" selectable style={styles.secret}>
          {formatSecretKey(secret)}
        </AppText>
      </Card>

      <AppText variant="bodyStrong" style={styles.step}>
        {t('staff.twoFactor.codeStep')}
      </AppText>
      <TwoFactorCodeForm factorId={factorId} />
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      gap: theme.spacing.md,
    },
    secret: {
      // Széthúzott betűk: könnyebb kézzel begépelni
      letterSpacing: 1.5,
      textAlign: 'center',
    },
    step: {
      marginTop: theme.spacing.md,
    },
  });
```

### `src/features/staff/ui/TwoFactorScreen.tsx`

```tsx
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppError } from '@/core/errors/AppError';
import { useTranslation } from '@/shared/i18n';
import { type Theme, useTheme, useThemedStyles } from '@/shared/theme';
import { AppText, Button, Screen } from '@/shared/ui';

import { useSignOut, useVerifiedTotpFactor } from '../application/staffAuth';
import { TwoFactorCodeForm } from './TwoFactorCodeForm';
import { TwoFactorSetup } from './TwoFactorSetup';

/**
 * A munkatárs jelszóval már belépett, de a 2FA még hiányzik (aal1). Ha még nincs hitelesítő
 * appja, a beállítás jön; ha van, a 6 jegyű kódját kérjük. Innen ki is lehet jelentkezni.
 */
export function TwoFactorScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const factor = useVerifiedTotpFactor();
  const signOut = useSignOut();

  let content;
  if (factor.isPending) {
    content = <ActivityIndicator color={theme.colors.accent} style={styles.loading} />;
  } else if (factor.isError) {
    content = (
      <View style={styles.block}>
        <AppText color="danger" accessibilityRole="alert">
          {factor.error instanceof AppError && factor.error.code === 'NETWORK'
            ? t('errors.network')
            : t('errors.unknown')}
        </AppText>
        <Button title={t('startup.retry')} onPress={() => void factor.refetch()} />
      </View>
    );
  } else if (factor.data === null) {
    content = <TwoFactorSetup />;
  } else {
    content = (
      <View style={styles.block}>
        <AppText>{t('staff.twoFactor.verifyIntro')}</AppText>
        <TwoFactorCodeForm factorId={factor.data} />
        <AppText variant="caption" color="textSecondary">
          {t('staff.twoFactor.lostDevice')}
        </AppText>
      </View>
    );
  }

  return (
    <Screen scroll edges={['bottom', 'left', 'right']}>
      {content}
      <Button
        title={t('staff.signOut')}
        variant="ghost"
        loading={signOut.isPending}
        onPress={() => signOut.mutate()}
        style={styles.signOut}
      />
    </Screen>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    block: {
      gap: theme.spacing.md,
    },
    loading: {
      marginVertical: theme.spacing.xl,
    },
    signOut: {
      alignSelf: 'center',
      marginTop: theme.spacing.lg,
    },
  });
```

### `src/features/staff/ui/TwoFactorScreen.test.tsx`

```tsx
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { createFakeServices, FAKE_TOTP_CODE, makeStaffAccount } from '@/test-utils/fakeServices';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { TwoFactorScreen } from './TwoFactorScreen';

const codeField = () => screen.getByLabelText('6 jegyű kód');
const pressVerify = () => fireEvent.press(screen.getByRole('button', { name: 'Ellenőrzés' }));

/** Egy munkatárs, aki jelszóval már belépett (aal1). */
function signedInHost({ twoFactor = false } = {}) {
  const account = makeStaffAccount({ twoFactor });
  return createFakeServices({ signedInAs: account.profile, aal: 'aal1', staff: [account] });
}

describe('TwoFactorScreen', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('első belépéskor: beállítás, a kulccsal és a hitelesítő app linkjével', async () => {
    const services = signedInHost();
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderWithProviders(<TwoFactorScreen />, { services });

    await fireEvent.press(await screen.findByRole('button', { name: 'Beállítás indítása' }));

    // A kulcs négyes csoportokban, kézzel is begépelhető
    expect(await screen.findByText('JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Megnyitás a hitelesítő appban' }));
    expect(openURL).toHaveBeenCalledWith(expect.stringMatching(/^otpauth:\/\/totp\/Aura:/));
  });

  it('ha nincs hitelesítő app, ami megnyitná a linket, a kézi kulcsra irányít', async () => {
    const services = signedInHost();
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('No app'));
    await renderWithProviders(<TwoFactorScreen />, { services });
    await fireEvent.press(await screen.findByRole('button', { name: 'Beállítás indítása' }));

    await fireEvent.press(
      await screen.findByRole('button', { name: 'Megnyitás a hitelesítő appban' }),
    );

    expect(await screen.findByText(/Nem találtunk hitelesítő appot/)).toBeTruthy();
  });

  it('a beállítás végén a helyes kód igazolja az appot', async () => {
    const services = signedInHost();
    await renderWithProviders(<TwoFactorScreen />, { services });
    await fireEvent.press(await screen.findByRole('button', { name: 'Beállítás indítása' }));

    await fireEvent.changeText(await screen.findByLabelText('6 jegyű kód'), FAKE_TOTP_CODE);
    await pressVerify();

    await waitFor(() => {
      expect(services.twoFactor.verify).toHaveBeenCalledWith('factor-host-1', FAKE_TOTP_CODE);
    });
  });

  it('ha már van hitelesítő app: csak a kódot kéri', async () => {
    const services = signedInHost({ twoFactor: true });
    await renderWithProviders(<TwoFactorScreen />, { services });

    expect(await screen.findByText('Írd be a hitelesítő appod 6 jegyű kódját.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Beállítás indítása' })).toBeNull();
    expect(services.twoFactor.startEnrollment).not.toHaveBeenCalled();
  });

  it('a nem 6 számjegyű kódot be sem küldi, a hibás kódnál szól, és üríti a mezőt', async () => {
    const services = signedInHost({ twoFactor: true });
    await renderWithProviders(<TwoFactorScreen />, { services });

    await fireEvent.changeText(await screen.findByLabelText('6 jegyű kód'), '12345');
    await pressVerify();
    expect(screen.getByText('A kód 6 számjegyből áll.')).toBeTruthy();
    expect(services.twoFactor.verify).not.toHaveBeenCalled();

    await fireEvent.changeText(codeField(), '000 000');
    await pressVerify();
    expect(await screen.findByText(/Hibás kód/)).toBeTruthy();
    expect(services.twoFactor.verify).toHaveBeenCalledWith('factor-host-1', '000000');
    expect(codeField()).toHaveDisplayValue('');
  });

  it('innen ki is lehet jelentkezni', async () => {
    const services = signedInHost();
    await renderWithProviders(<TwoFactorScreen />, { services });

    await fireEvent.press(await screen.findByRole('button', { name: 'Kijelentkezés' }));

    expect(services.auth.signOut).toHaveBeenCalledTimes(1);
  });
});
```

### `src/features/staff/ui/StaffHomeScreen.tsx`

```tsx
import { StyleSheet } from 'react-native';

import { useMyProfile } from '@/features/profile/application/profileQueries';
import { isStaffRole } from '@/features/profile/domain/Profile';
import { useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Button, Screen } from '@/shared/ui';

import { useSignOut } from '../application/staffAuth';

export type StaffHomeScreenProps = {
  /** A Beállítások megnyitása */
  onOpenSettings: () => void;
};

/**
 * A munkatársak (host, admin) kezdőképernyője 2FA után. Ideiglenes: a 10–11. feladatban a
 * beszélgetések listája, a 9.-ben az admin dashboard gombja kerül ide.
 *
 * Innen (és a 2FA képernyőről) lehet kijelentkezni. A Beállításokban szándékosan nincs ilyen
 * gomb: onnan kijelentkezve nem lenne „vissza” a kezdőképernyőre.
 */
export function StaffHomeScreen({ onOpenSettings }: StaffHomeScreenProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const { data: profile } = useMyProfile();
  const signOut = useSignOut();

  const name = profile?.displayName;

  return (
    <Screen style={styles.container}>
      <AppText variant="display" color="accent">
        {t('common.appName')}
      </AppText>
      <AppText variant="heading">
        {name ? t('staff.home.greeting', { name }) : t('staff.home.greetingNoName')}
      </AppText>
      {profile && isStaffRole(profile.role) ? (
        <AppText color="textSecondary">
          {t('staff.home.signedInAs', { role: t(`staff.roles.${profile.role}`) })}
        </AppText>
      ) : null}
      <AppText color="textSecondary" align="center">
        {t('staff.home.placeholder')}
      </AppText>

      <Button
        title={t('settings.title')}
        variant="secondary"
        onPress={onOpenSettings}
        style={styles.firstButton}
      />
      <Button
        title={t('staff.signOut')}
        variant="ghost"
        loading={signOut.isPending}
        onPress={() => signOut.mutate()}
        style={styles.button}
      />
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

### `src/features/staff/ui/StaffHomeScreen.test.tsx`

```tsx
import { fireEvent, screen } from '@testing-library/react-native';

import { createFakeServices, makeProfile } from '@/test-utils/fakeServices';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { StaffHomeScreen } from './StaffHomeScreen';

describe('StaffHomeScreen', () => {
  it('a nevén köszönti a munkatársat, és mutatja a szerepkörét', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ id: 'admin-1', role: 'admin', displayName: 'Hajnal' }),
      aal: 'aal2',
    });
    await renderWithProviders(<StaffHomeScreen onOpenSettings={jest.fn()} />, { services });

    expect(await screen.findByText('Szia, Hajnal!')).toBeTruthy();
    expect(screen.getByText('Munkatársként vagy bejelentkezve (admin).')).toBeTruthy();
  });

  it('a Beállítások gomb megnyitja a beállításokat, a Kijelentkezés kiléptet', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ id: 'host-1', role: 'host', displayName: null }),
      aal: 'aal2',
    });
    const onOpenSettings = jest.fn();
    await renderWithProviders(<StaffHomeScreen onOpenSettings={onOpenSettings} />, { services });

    // Név nélkül is köszön
    expect(await screen.findByText('Szia!')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Beállítások' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Kijelentkezés' }));

    expect(onOpenSettings).toHaveBeenCalledTimes(1);
    expect(services.auth.signOut).toHaveBeenCalledTimes(1);
  });
});
```

### `src/features/navigation/application/useAppGate.ts`

```ts
import { useEffect } from 'react';

import { useServices } from '@/core/di/ServiceProvider';
import { useSession } from '@/features/auth/application/SessionProvider';
import { useMyProfile } from '@/features/profile/application/profileQueries';
import { isStaffRole } from '@/features/profile/domain/Profile';

/**
 * Mit mutasson az app?
 * - `loading`: még nem tudjuk (induláskor ilyenkor a splash látszik);
 * - `error`: nem érjük el a szervert; a `retry` újrapróbálja;
 * - `onboarding`: nincs fiók, vagy még nincs neve;
 * - `ready`: anonim felhasználó, névvel: jöhet maga az app;
 * - `twoFactor`: munkatárs (host, admin), aki jelszóval belépett, de a 2FA még hiányzik;
 * - `staff`: munkatárs 2FA-val: jöhet a munkatársi felület.
 */
export type AppGate =
  | { status: 'loading' }
  | { status: 'error'; retry: () => Promise<unknown> }
  | { status: 'onboarding' }
  | { status: 'ready' }
  | { status: 'twoFactor' }
  | { status: 'staff' };

/**
 * A „kapuőr”: a munkamenet és a profil alapján eldönti, mit mutasson az app.
 * A navigáció (AppNavigator) ez alapján engedi vagy tiltja az egyes képernyőket.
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
        // Munkatárs: csak 2FA-val (aal2) léphet tovább. Nevet az admin ad neki, nem az onboarding.
        if (isStaffRole(profile.data.role)) {
          return session.aal === 'aal2' ? { status: 'staff' } : { status: 'twoFactor' };
        }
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

### `src/features/navigation/application/useAppGate.test.tsx`

```tsx
import { act, waitFor } from '@testing-library/react-native';

import { AppError } from '@/core/errors/AppError';
import { useMyProfile } from '@/features/profile/application/profileQueries';
import type { Profile } from '@/features/profile/domain/Profile';
import {
  createFakeServices,
  FAKE_TOTP_CODE,
  makeProfile,
  makeStaffAccount,
} from '@/test-utils/fakeServices';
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

  it('munkatárs jelszóval, de még 2FA nélkül: twoFactor', async () => {
    const services = createFakeServices({ signedInAs: makeProfile({ role: 'host' }), aal: 'aal1' });

    const { result } = await renderHookWithProviders(() => useAppGate(), { services });

    await waitFor(() => {
      expect(result.current.status).toBe('twoFactor');
    });
  });

  it('munkatárs 2FA-val: staff, név nélkül is (nem kerül az onboardingra)', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ role: 'admin', displayName: null }),
      aal: 'aal2',
    });

    const { result } = await renderHookWithProviders(() => useAppGate(), { services });

    await waitFor(() => {
      expect(result.current.status).toBe('staff');
    });
  });

  it('a helyes 2FA kód után azonnal staff', async () => {
    const services = createFakeServices({ staff: [makeStaffAccount()] });
    const { result } = await renderHookWithProviders(() => useAppGate(), { services });
    await act(() => services.auth.signInWithPassword('host@aura.test', 'jelszo-12345'));
    await waitFor(() => {
      expect(result.current.status).toBe('twoFactor');
    });

    await act(() => services.twoFactor.verify('factor-host-1', FAKE_TOTP_CODE));

    expect(result.current.status).toBe('staff');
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

### `src/features/navigation/ui/AppNavigator.tsx`

```tsx
import { type Href, SplashScreen, Stack } from 'expo-router';
import { useEffect } from 'react';

import { StartupErrorScreen } from '@/features/onboarding/ui/StartupErrorScreen';
import { useTheme } from '@/shared/theme';

import { type AppGate, useAppGate } from '../application/useAppGate';

/**
 * Az app „kezdőképernyője” a kapuőr állapota szerint. Ha egy képernyő elérhetetlenné válik
 * (pl. belépés vagy kilépés után), vagy valaki egy tiltott képernyőt nyitna meg, ide kerül.
 */
export function homeOf(status: AppGate['status']): Href {
  switch (status) {
    case 'ready':
      return '/';
    case 'twoFactor':
      return '/staff/two-factor';
    case 'staff':
      return '/staff';
    default:
      // loading, onboarding (az error állapotban nincs navigáció, csak a hibaképernyő)
      return '/onboarding';
  }
}

/**
 * A navigáció. A „kapuőr” (useAppGate) alapján dönti el, ki mely képernyőket érheti el:
 * - név nélkül csak az onboardingot (és a Beállításokat);
 * - az anonim felhasználó névvel az app anonim részét;
 * - a munkatárs (host, admin) 2FA előtt csak a 2FA képernyőt, utána a munkatársi részt.
 *
 * Minden `Stack.Protected` a `redirectTo`-val az aktuális kezdőképernyőre visz. Enélkül az
 * Expo Router néha a Beállításokra lépne (azt mindenki elérheti).
 *
 * ⚠️ Ez csak a felületet rendezi. A valódi védelmet a szerver adja (RLS, 2FA a tokenben).
 */
export function AppNavigator() {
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

  const isAnonymousReady = gate.status === 'ready';
  const isStaff = gate.status === 'twoFactor' || gate.status === 'staff';
  const home = homeOf(gate.status);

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
      {/* Anonim, még fiók vagy név nélkül (és induláskor, amíg töltünk) */}
      <Stack.Protected guard={!isAnonymousReady && !isStaff} redirectTo={home}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>

      {/* Anonim, névvel */}
      <Stack.Protected guard={isAnonymousReady} redirectTo={home}>
        <Stack.Screen name="index" />
      </Stack.Protected>

      {/* Munkatárs: jelszóval belépett, a 2FA még hiányzik */}
      <Stack.Protected guard={gate.status === 'twoFactor'} redirectTo={home}>
        <Stack.Screen name="staff/two-factor" />
      </Stack.Protected>

      {/* Munkatárs, 2FA-val */}
      <Stack.Protected guard={gate.status === 'staff'} redirectTo={home}>
        <Stack.Screen name="staff/index" />
      </Stack.Protected>

      {/* Mindenki, aki már bent van (anonim névvel, vagy munkatárs 2FA-val) */}
      <Stack.Protected guard={isAnonymousReady || gate.status === 'staff'} redirectTo={home}>
        <Stack.Screen name="settings/display-name" />
        <Stack.Screen name="design-system" />
      </Stack.Protected>

      {/* A rejtett belépés: csak aki még nem munkatárs */}
      <Stack.Protected guard={!isStaff} redirectTo={home}>
        <Stack.Screen name="staff/login" />
      </Stack.Protected>

      {/* Mindig: a nyelv és a téma már az onboarding előtt is állítható */}
      <Stack.Screen name="settings/index" />
    </Stack>
  );
}
```

### `src/features/navigation/ui/AppNavigator.test.tsx`

```tsx
import { act, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter, screen, testRouter } from 'expo-router/testing-library';
import { Text } from 'react-native';

import {
  createFakeServices,
  FAKE_TOTP_CODE,
  type FakeServices,
  makeProfile,
  makeStaffAccount,
} from '@/test-utils/fakeServices';
import { createTestProviders } from '@/test-utils/renderWithProviders';

import { AppNavigator } from './AppNavigator';

/** Egy „képernyő”, ami csak a nevét írja ki: itt a navigációt teszteljük, nem a képernyőket. */
const page = (name: string) =>
  function Page() {
    return <Text>{`képernyő: ${name}`}</Text>;
  };

/** Az app útvonalai (ugyanazok a nevek, mint a src/app mappában) az AppNavigatorral. */
const routes = {
  _layout: AppNavigator,
  index: page('kezdőképernyő'),
  onboarding: page('onboarding'),
  'design-system': page('design system'),
  'settings/index': page('beállítások'),
  'settings/display-name': page('névváltoztatás'),
  'staff/login': page('munkatárs belépés'),
  'staff/two-factor': page('2FA'),
  'staff/index': page('munkatársi kezdőképernyő'),
};

/** Elindítja az „appot” a megadott címmel és szolgáltatásokkal. */
function startApp(services: FakeServices, initialUrl = '/') {
  return renderRouter(routes, { initialUrl, wrapper: createTestProviders({ services }) });
}

/** Megvárja, hogy az app a megadott képernyőn legyen. */
async function expectScreen(pathname: string, name: string) {
  await waitFor(() => {
    expect(screen).toHavePathname(pathname);
  });
  expect(screen.getByText(`képernyő: ${name}`)).toBeTruthy();
}

describe('AppNavigator', () => {
  it('fiók nélkül az onboarding jön', async () => {
    await startApp(createFakeServices());

    await expectScreen('/onboarding', 'onboarding');
  });

  it('névvel rendelkező anonim felhasználó: a kezdőképernyő', async () => {
    await startApp(createFakeServices({ signedInAs: makeProfile() }));

    await expectScreen('/', 'kezdőképernyő');
  });

  it('munkatárs 2FA nélkül: csak a 2FA képernyő érhető el', async () => {
    const services = createFakeServices({ signedInAs: makeProfile({ role: 'host' }), aal: 'aal1' });
    await startApp(services, '/staff');

    await expectScreen('/staff/two-factor', '2FA');
  });

  it('munkatárs 2FA-val: a munkatársi kezdőképernyő, az anonim képernyők nem nyílnak meg', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ role: 'admin' }),
      aal: 'aal2',
    });
    await startApp(services);
    await expectScreen('/staff', 'munkatársi kezdőképernyő');

    // Egy tiltott képernyő (pl. mélylinkből) a saját kezdőképernyőre visz vissza
    await act(() => router.push('/onboarding'));

    await expectScreen('/staff', 'munkatársi kezdőképernyő');
  });

  it('anonim felhasználó nem nyithatja meg a munkatársi képernyőt', async () => {
    await startApp(createFakeServices({ signedInAs: makeProfile() }), '/staff');

    await expectScreen('/', 'kezdőképernyő');
  });

  it('a teljes út: rejtett belépés → 2FA → munkatársi kezdőképernyő → kijelentkezés', async () => {
    const services = createFakeServices({ signedInAs: makeProfile(), staff: [makeStaffAccount()] });
    await startApp(services);
    await expectScreen('/', 'kezdőképernyő');

    // Beállítások, majd a verziószám koppintásai után a belépés a Beállítások helyére kerül
    await act(() => router.push('/settings'));
    await act(() => router.replace('/staff/login'));
    await expectScreen('/staff/login', 'munkatárs belépés');

    // Jelszóval belépett: a 2FA jön, és nincs „vissza” az anonim felületre
    await act(() => services.auth.signInWithPassword('host@aura.test', 'jelszo-12345'));
    await expectScreen('/staff/two-factor', '2FA');
    expect(testRouter.canGoBack()).toBe(false);

    // Helyes kód: a munkatársi kezdőképernyő
    await act(() => services.twoFactor.verify('factor-host-1', FAKE_TOTP_CODE));
    await expectScreen('/staff', 'munkatársi kezdőképernyő');

    // Kijelentkezés: a telefon újra „üres”, az onboarding jön
    await act(() => services.auth.signOut());
    await expectScreen('/onboarding', 'onboarding');
  });
});
```

### `src/app/_layout.tsx`

A 6. lépés végleges változata (a navigáció átköltözött az `AppNavigator`-ba):

```tsx
import { SplashScreen } from 'expo-router';

import { env } from '@/core/config/env';
import { ServiceProvider, type Services } from '@/core/di/ServiceProvider';
import { createLogger } from '@/core/logger/logger';
import { QueryProvider } from '@/core/query/QueryProvider';
import { SessionProvider } from '@/features/auth/application/SessionProvider';
import { createSupabaseAuthService } from '@/features/auth/data/supabaseAuthService';
import { createSupabaseTwoFactorService } from '@/features/auth/data/supabaseTwoFactorService';
import { AppNavigator } from '@/features/navigation/ui/AppNavigator';
import { createSupabaseProfileRepository } from '@/features/profile/data/supabaseProfileRepository';
import { supabase } from '@/infrastructure/supabase/client';
import { logSupabaseDiagnostics } from '@/infrastructure/supabase/devDiagnostics';
import { I18nProvider } from '@/shared/i18n';
import { ThemeProvider } from '@/shared/theme';

const logger = createLogger('RootLayout');

logger.info('Az alkalmazás elindult', { appEnv: env.EXPO_PUBLIC_APP_ENV });

// Az indítóképernyő (splash) addig marad, amíg ki nem derül, mit kell mutatni (lásd AppNavigator).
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
  twoFactor: createSupabaseTwoFactorService(supabase),
  profiles: createSupabaseProfileRepository(supabase),
};

/**
 * Gyökér elrendezés – minden képernyő ebbe ágyazódik.
 * Itt vannak a globális providerek: nyelv, téma, adatlekérés, szolgáltatások, munkamenet.
 * A navigáció (ki mit láthat) az AppNavigatorban van.
 */
export default function RootLayout() {
  return (
    <I18nProvider>
      <ThemeProvider>
        <QueryProvider>
          <ServiceProvider services={services}>
            <SessionProvider>
              <AppNavigator />
            </SessionProvider>
          </ServiceProvider>
        </QueryProvider>
      </ThemeProvider>
    </I18nProvider>
  );
}
```

### `src/features/settings/domain/tapCounter.ts`

```ts
/** A rejtett staff belépéshez ennyiszer kell a verziószámra koppintani... */
export const SECRET_TAP_COUNT = 7;
/** ...és két koppintás között legfeljebb ennyi idő (ms) telhet el. */
export const SECRET_TAP_MAX_GAP_MS = 1000;

export type TapCounterOptions = {
  /** Hány gyors koppintás kell */
  taps: number;
  /** Ennél hosszabb szünet után elölről kezdődik a számolás (ms) */
  maxGapMs: number;
  /** A pontos idő (ms). Tesztben kicserélhető */
  now?: () => number;
};

/**
 * Gyors koppintásokat számol (mint az Android „fejlesztői beállításai”). Egy kis szünet
 * után elölről kezdi, így véletlenül nem nyílik meg semmi.
 */
export function createTapCounter({ taps, maxGapMs, now = Date.now }: TapCounterOptions) {
  let count = 0;
  let lastTapAt = Number.NEGATIVE_INFINITY;

  return {
    /** Egy koppintás. Igazat ad, ha ezzel lett meg a szükséges szám (utána elölről kezdi). */
    tap(): boolean {
      const time = now();
      count = time - lastTapAt <= maxGapMs ? count + 1 : 1;
      lastTapAt = time;
      if (count < taps) {
        return false;
      }
      count = 0;
      lastTapAt = Number.NEGATIVE_INFINITY;
      return true;
    },
  };
}
```

### `src/features/settings/domain/tapCounter.test.ts`

```ts
import { createTapCounter } from './tapCounter';

/** Egy számláló „kézi órával”: a teszt maga lépteti az időt. */
function counterWithClock() {
  let time = 0;
  const counter = createTapCounter({ taps: 7, maxGapMs: 1000, now: () => time });
  return {
    /** Koppintás `gapMs` ezredmásodperccel az előző után. */
    tapAfter(gapMs: number) {
      time += gapMs;
      return counter.tap();
    },
  };
}

describe('createTapCounter', () => {
  it('a hetedik gyors koppintásra jelez, előtte nem', () => {
    const { tapAfter } = counterWithClock();

    const results = Array.from({ length: 7 }, () => tapAfter(300));

    expect(results).toEqual([false, false, false, false, false, false, true]);
  });

  it('egy hosszabb szünet után elölről kezdi a számolást', () => {
    const { tapAfter } = counterWithClock();
    for (let i = 0; i < 6; i++) {
      tapAfter(300);
    }

    // Szünet: ez már az új sorozat első koppintása
    expect(tapAfter(1500)).toBe(false);
    const rest = Array.from({ length: 6 }, () => tapAfter(300));

    expect(rest).toEqual([false, false, false, false, false, true]);
  });

  it('jelzés után újra hét koppintás kell', () => {
    const { tapAfter } = counterWithClock();
    for (let i = 0; i < 7; i++) {
      tapAfter(300);
    }

    expect(tapAfter(300)).toBe(false);
  });
});
```

### `src/features/settings/ui/SettingsScreen.tsx`

```tsx
import { type ReactNode, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { getVersionLabel } from '@/core/config/appInfo';
import { useMyProfile } from '@/features/profile/application/profileQueries';
import { isStaffRole } from '@/features/profile/domain/Profile';
import { useLanguageStore, useTranslation } from '@/shared/i18n';
import { THEME_MODES, type Theme, useThemedStyles, useThemeStore } from '@/shared/theme';
import { AccentPicker, AppText, Card, LanguagePicker, Screen, SegmentedControl } from '@/shared/ui';

import { createTapCounter, SECRET_TAP_COUNT, SECRET_TAP_MAX_GAP_MS } from '../domain/tapCounter';

export type SettingsScreenProps = {
  /** A névváltoztatás megnyitása (Profil → Felhasználónév) */
  onEditDisplayName: () => void;
  /** A rejtett staff belépés megnyitása (7 gyors koppintás a verziószámra) */
  onSecretUnlock?: () => void;
};

/**
 * Beállítások: profil, megjelenés (téma, akcentus szín), nyelv és névjegy.
 * A megjelenés és a nyelv azonnal látszik, és a telefonra mentődik (lásd themeStore, languageStore).
 * A Profil csoport csak akkor látszik, ha már van fiók és név (az onboarding előtt nincs).
 */
export function SettingsScreen({ onEditDisplayName, onSecretUnlock }: SettingsScreenProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const { data: profile } = useMyProfile();
  // A számláló egyszer jön létre, és az újrarajzolások között is megmarad
  const [secretTaps] = useState(() =>
    createTapCounter({ taps: SECRET_TAP_COUNT, maxGapMs: SECRET_TAP_MAX_GAP_MS }),
  );
  // A már bejelentkezett munkatársnak nincs mit megnyitnia
  const isStaff = profile ? isStaffRole(profile.role) : false;

  const onVersionPress = () => {
    if (!isStaff && secretTaps.tap()) {
      onSecretUnlock?.();
    }
  };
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
        {/* Rejtett staff belépés: 7 gyors koppintás. Szándékosan nincs „gomb” szerepe és
            visszajelzése: az anonim felhasználó ne vegye észre. (A valódi védelem a jelszó
            és a 2FA, ez csak kényelmi rejtés.) */}
        <Pressable accessible onPress={onVersionPress} style={styles.infoRow}>
          <AppText>{t('settings.version')}</AppText>
          <AppText color="textSecondary">{getVersionLabel()}</AppText>
        </Pressable>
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

  it('7 gyors koppintás a verziószámra megnyitja a rejtett belépést', async () => {
    const onSecretUnlock = jest.fn();
    await renderWithProviders(
      <SettingsScreen onEditDisplayName={jest.fn()} onSecretUnlock={onSecretUnlock} />,
    );
    const version = screen.getByText('1.2.3 · development');

    for (let i = 0; i < 6; i++) {
      await fireEvent.press(version);
    }
    expect(onSecretUnlock).not.toHaveBeenCalled();

    await fireEvent.press(version);
    expect(onSecretUnlock).toHaveBeenCalledTimes(1);
  });

  it('bejelentkezett munkatársnál a koppintás nem nyit semmit', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ id: 'host-1', role: 'host', displayName: 'Napsugár' }),
      aal: 'aal2',
    });
    const onSecretUnlock = jest.fn();
    await renderWithProviders(
      <SettingsScreen onEditDisplayName={jest.fn()} onSecretUnlock={onSecretUnlock} />,
      { services },
    );
    // Megvárjuk a profilt (addig a képernyő még nem tudja, hogy munkatárs)
    await screen.findByText('Napsugár');

    for (let i = 0; i < 7; i++) {
      await fireEvent.press(screen.getByText('1.2.3 · development'));
    }

    expect(onSecretUnlock).not.toHaveBeenCalled();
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
      <SettingsScreen
        onEditDisplayName={() => router.push('/settings/display-name')}
        // A belépés a Beállítások HELYÉRE kerül (replace): belépés után így nem marad mögötte
        onSecretUnlock={() => router.replace('/staff/login')}
      />
    </>
  );
}
```

### `src/app/staff/login.tsx`

```tsx
import { Stack } from 'expo-router';

import { StaffLoginScreen } from '@/features/staff/ui/StaffLoginScreen';
import { useTranslation } from '@/shared/i18n';

/**
 * Útvonal: aura://staff/login
 * Rejtett munkatársi belépés (Beállítások → 7 koppintás a verziószámra). Sikeres belépés
 * után a kapuőr magától a 2FA képernyőre visz.
 */
export default function StaffLoginRoute() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: t('staff.login.title') }} />
      <StaffLoginScreen />
    </>
  );
}
```

### `src/app/staff/two-factor.tsx`

```tsx
import { Stack } from 'expo-router';

import { TwoFactorScreen } from '@/features/staff/ui/TwoFactorScreen';
import { useTranslation } from '@/shared/i18n';

/**
 * Útvonal: aura://staff/two-factor
 * A munkatárs jelszóval már bent van, de a 2FA még hiányzik: beállítás vagy a kód kérése.
 */
export default function TwoFactorRoute() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: t('staff.twoFactor.title') }} />
      <TwoFactorScreen />
    </>
  );
}
```

### `src/app/staff/index.tsx`

```tsx
import { useRouter } from 'expo-router';

import { StaffHomeScreen } from '@/features/staff/ui/StaffHomeScreen';

/**
 * Útvonal: aura://staff
 * A munkatársak kezdőképernyője (csak 2FA után érhető el, lásd AppNavigator).
 */
export default function StaffHomeRoute() {
  const router = useRouter();
  return <StaffHomeScreen onOpenSettings={() => router.push('/settings')} />;
}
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
egymásra (pl. `staff → profile → auth`, visszafelé soha). A `navigation` mindenkire építhet,
rá viszont senki.

| Feature           | Tartalom                                                                               | Feladat    |
| ----------------- | -------------------------------------------------------------------------------------- | ---------- |
| `design-showcase` | Fejlesztői nézet az alap komponensekről                                                | 2.         |
| `settings`        | Beállítások képernyő, a rejtett belépés (7 koppintás a verziószámra)                   | 4., 7., 8. |
| `auth`            | Bejelentkezés, munkamenet (`SessionProvider`, `useSession`), 2FA (`TwoFactorService`)  | 7., 8.     |
| `profile`         | Profil, felhasználónév, véletlen álnév, névváltoztatás                                 | 7.         |
| `onboarding`      | Első indítás: névválasztás, hibaképernyő                                               | 7.         |
| `staff`           | Munkatársi belépés, a 2FA beállítása és kódja, munkatársi kezdőképernyő, kijelentkezés | 8.         |
| `navigation`      | Ki mit láthat: a „kapuőr” (`useAppGate`) és a navigáció (`AppNavigator`)               | 7., 8.     |
```

### `supabase/README.md`

```markdown
# supabase

A backend „forráskódja”: az adatbázis szerkezete és a jogosultsági tesztek.

- `config.jsonc` – a helyi Supabase beállításai – 5. feladat (anonim belépés: 7., 2FA, jelszószabály, regisztrációs hook: 8. feladat)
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

## Fiókok

- **Magától csak anonim fiók jöhet létre.** Minden más regisztrációt a
  `public.hook_before_user_created` Auth hook elutasít (8. feladat). A `config.jsonc`-ban az
  `enable_signup` ezért marad `true`: kikapcsolva az anonim belépést is letiltaná.
- **Munkatársi (staff) fiók:** Studio / Dashboard → Authentication → Users → **Add user** →
  **Create new user** (Auto Confirm), majd a szerepkör SQL-lel:
  `update public.profiles set role = 'host', display_name = '…' where id = '…';`
  A **Send invitation** nem működik: azt a hook elutasítja.
- **Elveszett hitelesítő app:** a felhasználó 2FA-faktora törölhető, és a következő belépéskor
  újra beállíthatja: `delete from auth.mfa_factors where user_id = '…';`

## Ellenőrzőlista új táblához

1. `alter table … enable row level security;`
2. `revoke all on table … from anon, authenticated, service_role;` – a tábla „nulláról” indul.
3. Célzott `grant`, csak az `authenticated` szerepkörnek, és csak amit az app tényleg használ.
   Íráshoz oszlopszintű `grant update (oszlop, …)`.
4. RLS szabály (policy) minden engedélyezett műveletre. Admin-művelethez:
   `(select private.is_admin()) and (select private.has_aal2())`. Host-művelethez is kell a
   `(select private.has_aal2())` (a 2FA minden munkatársnak kötelező).
5. Ha az admin írhatja: naplózó trigger (`private.write_audit_log()`).
6. Új függvény: mindig `set search_path = ''`, és `grant execute … to authenticated`
   (alapból senki nem futtathatja). `security definer` csak akkor, ha muszáj.
7. pgTAP teszt: mit lát és mit nem az anonim, a host és az admin (2FA-val és nélküle).
8. `npx supabase db reset`, `npx supabase test db`, `npm run db:types`.
```

---

## 6. Ellenőrzés / Definition of Done

Akkor vagy kész, ha **minden** pont teljesül:

- [ ] `npm run validate`: végig zöld, **`Test Suites: 38 passed`**, **`Tests: 235 passed`**.
- [ ] `npx supabase test db`: **`Files=5, Tests=56`**, **`Result: PASS`**.
- [ ] A helyi regisztrációs próba (3. lépés) **403**-at ad (`signup_not_allowed`), az onboarding „Kezdjük” gombja viszont működik.
- [ ] A Beállításokban a verziószámra hét gyors koppintás megnyitja a „Munkatárs belépés”-t; anonim fiókkal bent a figyelmeztetés is látszik.
- [ ] Az admin első belépésekor a 2FA beállítása jön, a helyes kód után a munkatársi kezdőképernyő („admin”), és a Studióban ott a `verified` TOTP faktor.
- [ ] Újratöltés (`r`) után egyből a munkatársi kezdőképernyő jön; kijelentkezés és újabb belépés után már csak a kódot kéri, és a hibás kódra hibaüzenet jön.
- [ ] A host is be tud lépni (saját 2FA-val), és a kezdőképernyőn „host” látszik.
- [ ] A Pull Requesten **mindkét** CI-ellenőrzés zöld: `validate` és `database`.
- [ ] Az ág be van olvasztva a `main`-be, és helyben törölve van.
- [ ] A felhős `aura-dev` projektben: a migráció fent van (`migration list --remote`), a **Before User Created** hook be van állítva, a TOTP be van kapcsolva, és a jelszó legalább 12 karakter.

---

## 7. Commit üzenetek összefoglalója

```text
docs: add task 08 staff auth and record staff auth decisions
feat: allow only anonymous accounts to sign up by themselves
chore: enable totp, strong staff passwords and the signup hook locally
feat: add staff password sign-in and two-factor services
feat: add staff sign-in, two-factor and staff home screens
feat: route by role and open the hidden staff sign-in from settings
docs: describe staff, navigation and the signup hook
Merge pull request #8 from .../feature/auth-staff     ← a GitHub készíti
```

---

## 8. Gyakori hibák és megoldásuk

| Tünet                                                                                                                    | Ok                                                                                                                         | Megoldás                                                                                                                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A Studióban a **Create user**: _„Password should be at least 12 characters”_ vagy _„… at least one character of each …”_ | Az új jelszószabály (3. lépés) a Studióra is érvényes                                                                      | Legalább 12 karakter, benne betű és szám (pl. `Aura-admin-2026`)                                                                                                                                                                                                 |
| A Studióban a **Send invitation**: _„signup_not_allowed”_                                                                | A meghívót is elutasítja a regisztrációs hook                                                                              | A **Create new user**-t használd (Auto Confirm)                                                                                                                                                                                                                  |
| „Kezdjük” után: _„Valami hiba történt”_, a terminálban 500-as hiba a regisztrációnál                                     | A `config.jsonc` már a hookra mutat, de a függvény még nincs az adatbázisban (pl. a migráció előtt indult újra a Supabase) | `npx supabase db reset`, majd `npx supabase test db`: a `04_signup_hook` legyen zöld                                                                                                                                                                             |
| Belépés után: _„Ez nem munkatársi fiók. …”_                                                                              | A fióknak nincs beállítva a szerepköre (`anonymous`)                                                                       | Futtasd a 7. b) pont `update` utasítását, majd lépj be újra                                                                                                                                                                                                      |
| A 2FA képernyőn: _„Valami hiba történt”_, a terminálban _„A kétlépcsős azonosítás (TOTP) ki van kapcsolva …”_            | A `config.jsonc` módosítása után nem indult újra a Supabase                                                                | `npm run supabase:stop`, majd `npm run supabase:start`. Nézd meg, hogy a `"totp"` alatt mindkét érték `true`                                                                                                                                                     |
| _„Hibás kód”_, pedig a hitelesítő app kódját írtad be                                                                    | A telefon órája pontatlan, vagy a kód közben lejárt                                                                        | A telefonon kapcsold be az automatikus dátumot és időt. Várd meg a következő kódot, és azt írd be gyorsan                                                                                                                                                        |
| _„Nem találtunk hitelesítő appot …”_                                                                                     | Nincs telepítve hitelesítő app, vagy az app nem kezeli az `otpauth://` linket                                              | Add hozzá kézzel: a hitelesítő appban fiók hozzáadása → kulcs megadása (_Enter a setup key_), a képernyőn látható kulccsal, időalapú típussal                                                                                                                    |
| Elveszett vagy új telefon: az admin nem tud belépni (nincs meg a hitelesítő app)                                         | A 2FA faktor a régi telefonon maradt                                                                                       | A Studio (a felhőben a Dashboard) **SQL Editorában**: `delete from auth.mfa_factors where user_id = (select id from auth.users where email = 'admin@aura.test');` A következő belépéskor újra beállíthatod. Hostnál a 9. feladattól az admin teszi meg az appból |
| A hét koppintásra nem nyílik meg semmi                                                                                   | Túl lassan koppintottál (legfeljebb 1 mp lehet két koppintás között), vagy már munkatársként vagy bent                     | Koppints gyorsabban. Munkatársként nincs mit megnyitni                                                                                                                                                                                                           |
| `typecheck` (vagy `git push`): _„Argument of type '"/staff/login"' is not assignable …”_                                 | A `.expo/types/router.d.ts` még nem ismeri az új útvonalakat                                                               | Indítsd el egyszer az `npx expo start`-ot, várd meg a QR-kódot, állítsd le (Ctrl+C), és futtasd újra a `typecheck`-et                                                                                                                                            |
| `git mv`: _„destination directory does not exist”_                                                                       | Nincs még meg a `navigation` mappa                                                                                         | Futtasd előbb a `New-Item -ItemType Directory …` sort (6. lépés)                                                                                                                                                                                                 |
| Teszt: _„useServices(): hiányzik a ServiceProvider”_                                                                     | A komponenst a sima `render`-rel rajzoltad ki                                                                              | Komponensnél `renderWithProviders`, hooknál `renderHookWithProviders`, navigációnál `renderRouter` a `createTestProviders`-szel                                                                                                                                  |
| `npm run supabase:start`: _„ImagePrepullError … postgrest … not found”_                                                  | Egy `--remote` parancs a felhős projekt verzióját a `supabase/.temp/rest-version` fájlba írta                              | Töröld a `supabase/.temp/rest-version` fájlt, és indítsd újra. A `.temp` mappa nincs a gitben, a CI-t nem érinti                                                                                                                                                 |
| A felhőben a belépés: _„Valami hiba történt”_                                                                            | A Dashboardon létrehozott fiók nincs megerősítve (a felhőben kötelező)                                                     | Hozd létre újra az **Auto Confirm User** bepipálásával                                                                                                                                                                                                           |

---

## 9. Mit tanultál?

- Hogyan működik a **kétlépcsős azonosítás** (TOTP): titkos kulcs, 30 másodpercenként új kód, és miért nem kell hozzá SMS.
- Mit jelent az **`aal1` / `aal2`** a belépőjegyben, és hogyan dönt ez alapján a szerver (RLS) és az app (kapuőr).
- Mire jó egy **Auth hook**, és miért nem lehetett egyszerűen kikapcsolni a regisztrációt (egy élő teszt derítette ki).
- Hogyan véd a **szerepkör szerinti navigáció**, mire jó a **`redirectTo`**, és hogyan lehet a navigációt **teszttel** végigjátszani (`renderRouter`).
- Miért kell **kiüríteni a gyorsítótárat**, ha más lép be, és miért még az új képernyő kirajzolása **előtt**.
- Hogyan olvasható ki egy **JWT** tartalma, és miért elég, hogy az aláírást az app nem ellenőrzi.
- Hogyan költöztetünk át egy fájlt a gitben (`git mv`), hogy a története megmaradjon.
- Hogyan lehet egy tesztről belátni, hogy **tényleg** véd: ha a védett kódot elrontjuk, a tesztnek el kell buknia.

---

## ➡️ Következő feladat előnézete: 9. `feature/admin-dashboard`

Jön az **admin dashboard**, a munkatársi felületen belül (`src/app/staff/admin/`), csak az adminnak, csak 2FA után:

- **váz és regiszter:** a feature-ök maguk veszik fel a saját szekciójukat (Registry minta);
- **Áttekintés:** összesített számok (hány host, hány anonim felhasználó). Üzenettartalmat soha nem mutat;
- **Hostok:** új host létrehozása (az első **Edge Function**, mert ehhez a titkos kulcs kell: `admin.createUser`), a 2FA visszaállítása, letiltás és újraaktiválás;
- **Alkalmazás-beállítások:** pl. karbantartási mód (az `app_settings` tábla, 6. feladat);
- **Napló:** ki, mit, mikor módosított (`audit_log`).

Ez nagyobb falat: lehet, hogy két részre bontjuk.

> Szólj, ha végeztél (vagy elakadtál), és jöhet a 9. feladat!
