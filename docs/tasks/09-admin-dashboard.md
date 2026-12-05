# 9. feladat – Admin dashboard: váz, áttekintés, beállítások, napló (`feature/admin-dashboard`)

|                       |                                |
| --------------------- | ------------------------------ |
| **Git ág**            | `feature/admin-dashboard`      |
| **Előző feladat**     | 8. `feature/auth-staff` ✅     |
| **Következő feladat** | 9b. `feature/admin-hosts`      |
| **Becsült idő**       | 6–8 óra (két részletben is jó) |
| **Nehézség**          | ⭐⭐⭐☆☆                       |

---

## 1. Cél és miért

Az admin eddig mindent csak az adatbázisban, SQL-lel tudott beállítani. Most megkapja a saját felületét: az **admin dashboardot**, a munkatársi részen belül. Csak az admin nyithatja meg, és csak 2FA után.

A feladat végére:

- ✅ **admin dashboard** a munkatársi kezdőképernyőről: a szekciók listája. A szekciókat a feature-ök adják (Registry minta), így a dashboard a későbbi feladatokkal magától bővül;
- ✅ **Áttekintés:** hány aktív és letiltott host, és hány anonim felhasználó van (ebből hánynak van neve, és hányan jöttek az elmúlt 7 napban). Csak összesített számok: üzenetet és személyes adatot soha nem mutat;
- ✅ **Alkalmazás-beállítások:** a **karbantartási mód** kapcsolója. Bekapcsolva az anonim felhasználók egy „Karbantartás” képernyőt látnak, a munkatársak nem. Ha vége, az app magától visszaáll;
- ✅ **Napló:** ki, mit, mikor módosított, olvashatóan (pl. _„Karbantartási mód: nem → igen”_). Görgetéskor magától tölti a régebbi bejegyzéseket;
- ✅ a szerveren: két új **admin-függvény**, amelyek csak az adminnak válaszolnak, 2FA-val. A hostnak, az anonim felhasználónak és a 2FA nélküli adminnak: `forbidden`;
- ✅ a navigációban az egész admin dashboardot **egyetlen** védelem zárja le, mélylinkkel (deep link) sem lehet megkerülni;
- ✅ **53 új automatikus teszt** az appban (összesen 288) és **11 új adatbázis-teszt** (összesen 67).

**Miért most?** A későbbi feladatok (médiakorlátok, csoportok, adomány, hívások, moderáció) mind ide teszik a saját beállításaikat. Ha a váz és a napló már megvan, mindegyiknek csak a saját szekcióját kell megírnia. A hostok kezelése (9b. feladat) is erre a vázra épül.

> 💬 **A meghozott döntések** (az [ARCHITECTURE.md](../ARCHITECTURE.md)-be is bekerültek). Ezeket én javaslom: ha valamelyiket másképp szeretnéd, szólj, mielőtt nekikezdesz.
>
> - **A 9. feladat két részre oszlik.** Ez a rész a váz, az Áttekintés, az Alkalmazás-beállítások és a Napló. A **Hostok** szekció (új host létrehozása, 2FA visszaállítása, letiltás) a **9b. feladat** lesz: ahhoz kell az első Edge Function, ami új eszközt (Deno), titkos kulcsot és külön feltöltést hoz. Így egyszerre csak egy újdonsággal kell megbirkóznod. Az összevetés a [3. fejezetben](#három-döntés-és-a-lehetőségek) van.
> - **A foglalt nevek kezelése a 16. feladatba kerül**, a nevek szerveroldali szigorítása mellé. Ugyanaz a téma, és a 16 beépített foglalt név addig elég.
> - **A karbantartás csak az anonim felhasználókat zárja ki.** Az admin így nem zárhatja ki saját magát, és a hostok is dolgozhatnak.
> - **Az admin-függvények a hívó jogaival futnak** (nem `SECURITY DEFINER`-rel), és mindegyik az elején ellenőrzi, hogy admin hívja-e. Így egy hibás függvény sem lát többet, mint amit az RLS az adminnak amúgy is megenged.

---

## 2. Előfeltételek

- A **8. feladat kész**, be van olvasztva a `main`-be, és a felhős `aura-dev` projektben is megvan (a 8. feladat 10. lépése).
- `npm run validate` a `main` ágon zöld: **`Test Suites: 38 passed`**, **`Tests: 235 passed`**.
- A **Docker Desktop** fut, és a helyi Supabase elindul: `npm run supabase:start`.
- A helyi adatbázisban megvan a 8. feladatban létrehozott **`admin@aura.test`** (beállított 2FA-val) és **`host@aura.test`**, a telefonodon pedig a hitelesítő app az „Aura” fiókokkal. Ha közben `db reset` volt, hozd létre újra őket a 8. feladat 7. b) pontja szerint, és töröld a régi „Aura” fiókokat a hitelesítő appból (a 2FA-t az első belépéskor újra beállítod).
- A telefonodon az **Expo Go**, ugyanazon a Wi-Fi-n, mint a géped.

Új npm csomag **nincs**.

> 💡 **Két részletben is megcsinálhatod.** Az 1–5. lépés az „alap”: az adatbázis, a szolgáltatások és a képernyők, csupa teszttel ellenőrizve. A 6–10. lépés a navigáció, a kipróbálás a telefonon, a beolvasztás és a felhő. Az 5. lépés végén (commit után) nyugodtan abbahagyhatod.

---

## 3. Háttértudás (röviden)

| Fogalom                                  | Magyarázat                                                                                                                                                                                                      |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Registry (nyilvántartás) minta**       | Minden szekció egy kis leírás (`DashboardSection`): azonosító, ikon, név, egy mondatnyi leírás és a cím (útvonal), ahová visz. A dashboard csak a kapott listát mutatja: új szekcióhoz a kódja nem változik     |
| **Beágyazott navigáció**                 | A `src/app/staff/admin/` mappának saját `_layout.tsx`-e van, ezért a fő navigációban egyetlen „képernyőnek” számít. Ha ezt az egyet levédjük, a mappa minden képernyője védett, a később hozzáadottak is        |
| **Admin-függvény (RPC)**                 | Szerveroldali függvény, amit az app név szerint hív (`supabase.rpc('admin_overview')`). Az elején a `private.require_admin()` ellenőrzi, hogy aktív admin hívja-e, 2FA-val. Ha nem: `forbidden` hiba (HTTP 403) |
| **A hívó jogaival** (_security invoker_) | Egy függvény alapból a hívó jogaival fut, ezért az RLS rá is érvényes. A `SECURITY DEFINER` ennek az ellentéte: a létrehozója jogaival fut, és megkerüli az RLS-t. Itt nincs rá szükség                         |
| **Karbantartási mód**                    | Egy kapcsoló az `app_settings` táblában (a 6. feladat óta megvan, eddig semmi nem használta). Bekapcsolva az anonim felhasználók a „Karbantartás” képernyőt látják                                              |
| **Kurzoros lapozás**                     | A napló oldalanként jön (30 bejegyzés). A következő oldalt az előző oldal utolsó bejegyzésétől kérjük („az ennél régebbiek jöjjenek”), nem sorszám szerint. Ha közben új bejegyzés érkezik, nem csúszik el      |
| **„Végtelen” lista**                     | A TanStack Query `useInfiniteQuery`-je: a már betöltött oldalakat együtt tartja, és a `fetchNextPage()` hozza a következőt. A lista végéhez érve a képernyő ezt hívja                                           |
| **Megerősítő ablak** (`Alert`)           | A telefon saját felugró ablaka gombokkal. A karbantartási mód bekapcsolása előtt rákérdezünk, mert az anonim felhasználók azonnal kizáródnak                                                                    |

### Hogyan áll össze?

**Ki mit lát?** A kapuőr (`useAppGate`) döntési fája két ponton bővül: az anonim felhasználónál a karbantartással, a munkatársi kezdőképernyőről pedig az admin a dashboardra léphet:

```mermaid
flowchart TD
  P{"Bejelentkezve.<br/>A profil szerepköre?"} -- anonim --> M{"Be van kapcsolva<br/>a karbantartás?"}
  M -- igen --> K["„Karbantartás”<br/>képernyő"]
  M -- nem --> N{"Van neve?"}
  N -- nincs --> O["Onboarding"]
  N -- van --> H["Kezdőképernyő"]
  P -- "host vagy admin" --> A{"A belépés:<br/>aal2?"}
  A -- "aal1" --> T["2FA képernyő"]
  A -- "aal2" --> SH["Munkatársi<br/>kezdőképernyő"]
  SH -- "csak az admin" --> D["Admin dashboard<br/>(staff/admin)"]
```

**A dashboard felépítése.** A szekciókat a feature-ök írják le, a lista egy helyen áll össze, és az egész mappát egy védelem zárja le:

```mermaid
flowchart LR
  subgraph F["A feature-ök szekciói"]
    OV["admin:<br/>overviewSection"]
    AS["app-settings:<br/>appSettingsSection"]
    AL["admin:<br/>auditLogSection"]
  end
  OV --> L["src/app/staff/admin/index.tsx<br/>SECTIONS lista"]
  AS --> L
  AL --> L
  L --> DS["AdminDashboardScreen<br/>(csak a listát mutatja)"]
  G["AppNavigator:<br/>EGY védelem<br/>(csak admin, 2FA)"] --> FO["staff/admin mappa<br/>(_layout.tsx és<br/>minden képernyője)"]
```

**A karbantartás útja.** Az admin bekapcsolja, a szerver naplózza, az anonim felhasználó appja a következő lekéréskor átvált, és karbantartás alatt félpercenként megnézi, véget ért-e:

```mermaid
sequenceDiagram
  autonumber
  actor AD as Admin
  participant A1 as Az admin appja
  participant DB as Postgres
  participant A2 as Egy anonim felhasználó appja
  AD->>A1: Karbantartási mód: be (megerősítés)
  A1->>DB: update app_settings (admin, 2FA-val)
  DB->>DB: trigger: bejegyzés a naplóba (ki, régi → új)
  A2->>DB: a beállítások lekérése (induláskor vagy előtérbe hozáskor)
  DB-->>A2: maintenance_mode = true
  A2->>A2: kapuőr: „Karbantartás” képernyő
  loop félpercenként
    A2->>DB: véget ért?
  end
  AD->>A1: Karbantartási mód: ki
  A1->>DB: update app_settings
  A2->>DB: véget ért?
  DB-->>A2: maintenance_mode = false
  A2->>A2: kapuőr: vissza az appba
```

### Három döntés (és a lehetőségek)

**Hogyan bontsuk fel a 9. feladatot?**

| Lehetőség                                                                      | Előny                                                                                                                                                               | Hátrány                                                                                                                                                     |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A) Egyben, ahogy az ütemterv írta                                              | Egy ág, egy beolvasztás                                                                                                                                             | Nagyjából kétszer akkora, mint a 8. feladat, és az első Edge Function (Deno, titkos kulcs, feltöltés) a navigáció és az adatbázis változásai közé keveredik |
| **B) Két rész: váz, Áttekintés, Beállítások és Napló, utána a Hostok (9b) ✅** | Ez a rész csak ismert eszközöket használ. A 9b-ben egyetlen újdonságra, az Edge Functionre figyelhetsz, és a Napló már ott lesz, hogy ellenőrizd a host-műveleteket | A hostokat még egy feladatig a Studióban hozod létre, ahogy eddig                                                                                           |
| C) Előbb a Hostok, utána a többi                                               | A legkockázatosabb rész készül el előbb                                                                                                                             | Egyszerre jönne a váz, a beágyazott navigáció és az Edge Function, és a host-műveletek naplója még nem látszana az appban                                   |

**Honnan jöjjenek az admin adatai?**

| Lehetőség                                                                | Előny                                                                                         | Hátrány                                                                                                                                               |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| A) Az app közvetlenül olvassa a táblákat (az RLS az adminnak megengedi)  | Nincs új függvény                                                                             | Az Áttekintéshez 5 külön kérés kell, a naplóhoz a módosítók nevei külön. A később jövő számokat (pl. az üzenetek számát) az admin így nem is láthatná |
| **B) Admin-függvény a hívó jogaival, kifejezett admin-ellenőrzéssel ✅** | Egy kérés, a szerver számol. Az RLS is véd, és aki nem admin, érthető hibát kap (`forbidden`) | Két kis SQL függvény és egy teszt                                                                                                                     |
| C) `SECURITY DEFINER` függvény                                           | Bármit láthat                                                                                 | Megkerüli az RLS-t: egy elfelejtett ellenőrzés adatszivárgás. Csak akkor kell, ha a hívó amúgy nem láthatná az adatot (pl. a 9b-ben az e-mail-címek)  |

**Kit zárjon ki a karbantartás?**

| Lehetőség                               | Előny                                                                  | Hátrány                                                                                                   |
| --------------------------------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| A) Mindenkit                            | Egyszerű                                                               | Az admin saját magát is kizárná, és csak SQL-ből tudná kikapcsolni                                        |
| **B) Csak az anonim felhasználókat ✅** | Az admin és a hostok dolgozhatnak, és az admin bármikor kikapcsolhatja | A hostok karbantartás alatt is írhatnak (szándékosan)                                                     |
| C) A szerver is tiltson (RLS)           | Módosított appal sem lehetne semmit csinálni                           | Minden szabályba bele kellene írni. Ha egyszer valódi adatmentés miatt kellene, az egy külön feladat lesz |

### Kilenc tudnivaló, ami nem magától értetődő

1. **Most `db push`, nem `db reset`.** Az `npx supabase db push` (a `--remote` nélkül a helyi adatbázisra hat) csak az új migrációt futtatja le, így a 8. feladat fiókjai és a 2FA-juk megmaradnak. A `db reset` mindent törölne.
2. **A Studióban az admin-függvény `forbidden`-t ad.** Az SQL-szerkesztő nem bejelentkezett adminként fut (nincs belépőjegye), ezért a `select * from public.admin_overview();` hibát dob. Ez a helyes működés: a 7. lépésben ki is próbálod.
3. **Az adatbázis-teszt ideiglenesen „eltünteti” a profilokat.** Az `05_admin_dashboard` teszt a pontos számokhoz a saját tranzakcióján belül törli a nem-teszt profilokat. A végén a `rollback` mindent visszaállít: a helyi adataid nem vesznek el.
4. **A karbantartás bekapcsolását a futó appok nem azonnal veszik észre**, csak amikor legközelebb lekérik a beállításokat: induláskor, vagy előtérbe hozáskor (ha legalább egy perce nem kérték le). A **kikapcsolást** viszont legfeljebb fél percen belül, mert karbantartás alatt az app félpercenként megnézi.
5. **Kijelentkezve nem látszik a karbantartás.** A beállításokat csak bejelentkezett felhasználó olvashatja (a 6. feladat óta így van, a `00_security_baseline` teszt őrzi). Aki még az onboardingon van, a „Kezdjük” után kapja meg a „Karbantartás” képernyőt.
6. **Ha a beállítások nem tölthetők be, az app nem akad el.** A karbantartás kényelmi funkció, nem védelem (az adatokat az RLS védi). Ilyenkor az app úgy megy tovább, mintha nem lenne karbantartás.
7. **A naplóban a módosító mostani neve látszik.** Ha SQL-lel (pl. a Studióban) módosítottál, nincs módosító: _„az adatbázisból (pl. Studio)”_. A 8. feladatban SQL-lel kiosztott szerepkörök ezért így szerepelnek.
8. **Az időpontok a telefon időzónájában látszanak**, a felület nyelvén. A szerver UTC-ben tárol.
9. **Új dashboard-szekció három lépés:** egy `DashboardSection` leírás a saját feature-ben, egy képernyő a `src/app/staff/admin/` mappában, és egy sor a `SECTIONS` listában. A védelemmel nem kell foglalkozni: a mappát az `AppNavigator` egyben védi (a `features/README.md` is leírja).

---

## 4. Lépésről lépésre

> 💡 Minden parancsot a **VS Code termináljában** futtass, az `Aura` mappában. A fájlok teljes tartalma az [5. fejezetben](#5-fájlok-részletezése) van. Mindig **másold be az egészet**, ne gépeld újra. A módosított fájloknál is a teljes új tartalmat másold be (az egész régit cseréld le).

### 1. lépés – Új ág és a feladatleírás

```powershell
git switch main
git pull
git switch -c feature/admin-dashboard
git add docs
git commit -m "docs: add task 09 admin dashboard and record dashboard decisions"
```

Az első commit ezt a feladatleírást és az `ARCHITECTURE.md` változásait menti: a 9. feladat felosztása (9 és 9b: az ütemterv 9., 9b. és 16. sora, és a hivatkozások a 9b-re), az admin dashboard döntésének kiegészítése és egy új döntés (karbantartási mód), a navigáció védelmének kiegészítése, a Registry minta leírása, a biztonsági fejezet 3. pontja (admin-függvények), a dashboard fejezete (saját navigáció, a szekciók feladatai, a foglalt nevek a 16. feladatban), két új kockázat, és négy új szó a szójegyzékben.

### 2. lépés – Admin-függvények az adatbázisban

1. Hozz létre egy új, üres migrációt:

   ```powershell
   npx supabase migration new admin_dashboard
   ```

   A parancs kiírja az új fájl nevét: `supabase/migrations/<időbélyeg>_admin_dashboard.sql`. Nyisd meg, és másold bele a [tartalmát](#supabasemigrations_admin_dashboardsql).

2. Hozd létre a tesztet: `supabase/tests/database/05_admin_dashboard.test.sql`.
3. Futtasd le az új migrációt a helyi adatbázison (a meglévő adatok megmaradnak), majd a teszteket:

   ```powershell
   npx supabase db push
   npx supabase test db
   ```

   Az első kiírja: _„Applying migration …\_admin_dashboard.sql…”_ (ha rákérdez, `[Y/n]`, nyomj Entert). A második végén: **`Files=6, Tests=67`** és **`Result: PASS`**.

4. Frissítsd az app adatbázis-típusait:

   ```powershell
   npm run db:types
   ```

   A `database.types.ts`-ben a `Functions` alatt két új bejegyzés jelenik meg: `admin_audit_log` és `admin_overview`. A kiírt „unformatted” figyelmeztetéssel nem kell foglalkozni.

```powershell
git add supabase/migrations supabase/tests src/infrastructure/supabase/database.types.ts
git commit -m "feat: add admin overview and audit log functions"
```

> **Mi történt?** Három új függvény került az adatbázisba. A `private.require_admin()` az ellenőrzés: ha a hívó nem aktív admin, vagy nincs 2FA-ja, `forbidden` hibát dob. Az `admin_overview()` összeszámolja a hostokat és az anonim felhasználókat, az `admin_audit_log()` pedig a naplót adja oldalanként, a módosító nevével. Mindkettő a `require_admin()`-nal kezdődik, és a hívó jogaival fut. A teszt ellenőrzi, hogy a 2FA nélküli admin, a host és az anonim felhasználó is `forbidden`-t kap, és hogy a letiltott admin már nem admin.

### 3. lépés – Szövegek és közös építőelemek

Hozd létre, illetve cseréld le:

- a három fordítási fájlt (az összes új szöveg most kerül be): `src/shared/i18n/locales/hu.ts`, `en.ts`, `de.ts`
- `src/shared/i18n/format.ts` és `format.test.ts` (új: dátum és szám a felület nyelvén)
- `src/shared/i18n/errorMessage.ts` és `errorMessage.test.ts` (új: általános hibaüzenet)
- `src/shared/i18n/index.ts`
- `src/shared/ui/SwitchRow.tsx` és `SwitchRow.test.tsx` (új: be/ki kapcsoló felirattal)
- `src/shared/ui/LoadState.tsx` és `LoadState.test.tsx` (új: töltés vagy hiba „Újrapróbálás” gombbal)
- `src/shared/ui/index.ts`

```powershell
npm run typecheck
npm test
```

A `typecheck` hiba nélkül fut le. Teszt: **`Test Suites: 42 passed`**, **`Tests: 248 passed`**.

```powershell
git add src
git commit -m "feat: add switch row, load state and locale-aware formatting"
```

### 4. lépés – Az admin és a beállítások szolgáltatásai

Hozd létre, illetve cseréld le:

- `src/features/admin/domain/AdminRepository.ts` (új: az Áttekintés és a napló fogalmai)
- `src/features/admin/domain/auditEntry.ts` és `auditEntry.test.ts` (új: mi változott egy bejegyzésben)
- `src/features/admin/data/supabaseAdminRepository.ts` és `supabaseAdminRepository.test.ts` (új)
- `src/features/admin/application/adminQueries.ts` és `adminQueries.test.tsx` (új)
- `src/features/app-settings/domain/AppSettings.ts` (új)
- `src/features/app-settings/data/supabaseAppSettingsRepository.ts` és `supabaseAppSettingsRepository.test.ts` (új)
- `src/features/app-settings/application/appSettingsQueries.ts` (új)
- `src/test-utils/fakeServices.ts`
- `src/app/_layout.tsx` (két új szolgáltatás a kompozíciós gyökérben)

```powershell
npm run typecheck
npm test
```

A `typecheck` hiba nélkül fut le. Teszt: **`Test Suites: 46 passed`**, **`Tests: 266 passed`**.

```powershell
git add src
git commit -m "feat: add admin and app settings services"
```

> **Mi történt?** Két új szolgáltatás került a `Services`-be: az `admin` (Áttekintés, napló) és az `appSettings` (a beállítások olvasása és módosítása). A tesztek „ál” változata (`fakeServices.ts`) a szerverhez hasonlóan viselkedik: csak a 2FA-val belépett adminnak válaszol, és a beállítások módosításakor naplóbejegyzést is ír, ahogy a valódi adatbázis triggere. Az `adminQueries.test.tsx` a lapozást ellenőrzi: 45 bejegyzésből előbb 30 jön, majd a maradék 15, és utána nincs több oldal.

### 5. lépés – A dashboard képernyői

Hozd létre:

- `src/features/admin/ui/DashboardSection.ts` (egy szekció leírásának „alakja”)
- `src/features/admin/ui/AdminDashboardScreen.tsx` és `AdminDashboardScreen.test.tsx`
- `src/features/admin/ui/OverviewScreen.tsx` és `OverviewScreen.test.tsx`
- `src/features/admin/ui/AuditLogScreen.tsx` és `AuditLogScreen.test.tsx`
- `src/features/app-settings/ui/AppSettingsScreen.tsx` és `AppSettingsScreen.test.tsx`
- `src/features/app-settings/ui/MaintenanceScreen.tsx` és `MaintenanceScreen.test.tsx`

```powershell
npm run typecheck
npm test
```

Elvárt: **`Test Suites: 51 passed`**, **`Tests: 280 passed`**.

```powershell
git add src
git commit -m "feat: add dashboard, overview, app settings, audit log and maintenance screens"
```

> A telefonon ebből még semmi nem látszik: a képernyőkhöz még nincs útvonal. Az a következő lépésben jön.

> ☕ **Jó megállóhely.** Az „alap” kész és tesztelt. Innen a navigáció és a kipróbálás jön.

### 6. lépés – Navigáció: admin dashboard és karbantartás

1. Hozd létre az admin dashboard útvonalainak mappáját:

   ```powershell
   New-Item -ItemType Directory -Force src/app/staff/admin
   ```

2. Hozd létre, illetve cseréld le:
   - `src/features/navigation/application/useAppGate.ts` és `useAppGate.test.tsx` (új állapot: `maintenance`, a munkatársnál a szerepkör is)
   - `src/features/navigation/ui/stackScreenOptions.ts` (új: a navigáció közös beállításai)
   - `src/features/navigation/ui/AdminNavigator.tsx` (új: az admin dashboard saját navigációja)
   - `src/features/navigation/ui/AppNavigator.tsx` és `AppNavigator.test.tsx`
   - `src/features/admin/ui/adminSections.ts` és `src/features/app-settings/ui/appSettingsSection.ts` (új: a szekciók leírásai)
   - `src/features/staff/ui/StaffHomeScreen.tsx` és `StaffHomeScreen.test.tsx` (új gomb: „Admin dashboard”)
   - `src/app/maintenance.tsx` (új útvonal)
   - `src/app/staff/index.tsx`
   - `src/app/staff/admin/_layout.tsx`, `index.tsx`, `overview.tsx`, `settings.tsx` és `audit-log.tsx` (öt új útvonal)

3. Új útvonalak vannak, ezért frissítsd a típusos útvonalakat: indítsd el az `npx expo start`-ot, várd meg a QR-kódot, majd állítsd le (**Ctrl+C**). (Előtte a `typecheck` nyolc hibát jelezne: _„'"/staff/admin"' is not assignable …”_.) Utána:

   ```powershell
   npm run typecheck
   npm test
   ```

   A `typecheck` hiba nélkül fut le. Teszt: **`Test Suites: 51 passed`**, **`Tests: 288 passed`**.

```powershell
git add src
git commit -m "feat: open the admin dashboard and show maintenance to anonymous users"
```

> **Mi történt?** A kapuőr most az app beállításait is figyeli: ha be van kapcsolva a karbantartás, az anonim felhasználó a „Karbantartás” képernyőt kapja, a munkatárs nem. A munkatársi állapot (`staff`) a szerepkört is tudja, így az `AppNavigator` a teljes `staff/admin` mappát egyetlen védelemmel nyitja meg az adminnak. Az `AppNavigator.test.tsx` ellenőrzi, hogy a host mélylinkkel sem jut be a dashboardra, az admin viszont igen, és hogy karbantartás alatt a Beállítások továbbra is elérhetők. A `useAppGate.test.tsx` „eltelt fél percet” játszik le (Jest álórával), és megnézi, hogy a karbantartás végén az app magától visszaáll.

### 7. lépés – Kipróbálás a telefonon

A helyi Supabase fusson (`npm run supabase:status`).

**a) A Studióban a függvény nem válaszol** (`http://127.0.0.1:54323`, **SQL Editor**):

```sql
select * from public.admin_overview();
```

Elvárt: `ERROR: forbidden`. Az SQL-szerkesztő nem bejelentkezett adminként fut, ezért a függvény neki sem ad adatot. 🎉 Ugyanitt nézd meg, mit kell majd látnod az appban:

```sql
select role, is_active, count(*) from public.profiles group by role, is_active order by role;
```

**b) Az admin dashboard.** Indítsd el az appot (`npx expo start`), és nyisd meg az Expo Góban. Ha a 8. feladat végén adminként maradtál bent, egyből a munkatársi kezdőképernyő jön. Ha nem, lépj be a rejtett belépéssel (Beállítások → Névjegy → 7 gyors koppintás a **Verzió** sorra) az `admin@aura.test` adataival, és írd be a hitelesítő app kódját. A kezdőképernyőn most egy új gomb van: **Admin dashboard**. Nyomd meg: három szekció jön (**Áttekintés**, **Alkalmazás-beállítások**, **Napló**), fölül a fejlécben egy „vissza” nyíllal.

**c) Áttekintés.** A **Hostok** alatt: _Aktív_ **1** (a `host@aura.test`), _Letiltott_ **0**. Az **Anonim felhasználók** alatt a te helyi számaid: ugyanazok, mint az a) pont második lekérdezésében. Alul a megjegyzés: csak összesített számok.

**d) Napló.** Lépj vissza, és nyisd meg a **Naplót**. A 8. feladat szerepkör-kiosztásai ott vannak, pl. **„Profil: Teszt Admin”**, alatta _„Szerepkör: anonim → admin”_ és _„Név: – → Teszt Admin”_, legalul az időpont és _„az adatbázisból (pl. Studio)”_.

**e) A karbantartás bekapcsolása.** Lépj vissza, és nyisd meg az **Alkalmazás-beállításokat**. Kapcsold be a **Karbantartási mód** kapcsolóját: a telefon rákérdez (_„Bekapcsolod a karbantartási módot?”_). Nyomd meg: **Bekapcsolás**. A kapcsoló bekapcsolva marad, alatta: _„Utoljára módosítva: …”_ a mostani időponttal. Nyisd meg újra a **Naplót**: a legfelső bejegyzés _„Alkalmazás-beállítások”_, _„Karbantartási mód: nem → igen”_, és a te neved (**Teszt Admin**). A munkatársi felület közben végig elérhető maradt.

**f) Az anonim felhasználó szemével.** Menj vissza a munkatársi kezdőképernyőre, és nyomd meg: **Kijelentkezés**. Az onboarding jön (kijelentkezve nem látszik a karbantartás). Nyomd meg: **Kezdjük**. Az app létrehozza az anonim fiókot, és egyből a **„Karbantartás”** képernyő jön. A **Beállítások** gomb működik (a nyelv és a téma karbantartás alatt is állítható).

**g) A karbantartás vége.** Hagyd nyitva az appot a „Karbantartás” képernyőn, és a Studióban kapcsold ki a karbantartást SQL-lel:

```sql
update public.app_settings set maintenance_mode = false;
```

Legfeljebb fél perc múlva az app magától visszaáll, és a kezdőképernyő jön, az új anonim néven. (Ha nem akarsz várni: **Újrapróbálás**.)

**h) A host és a napló.** Nyisd meg a rejtett belépést (Beállítások → 7 koppintás). A figyelmeztetés jelzi, hogy az anonim fiók elvész: ez rendben van. Lépj be a `host@aura.test` adataival és a kóddal: a kezdőképernyőn **nincs** „Admin dashboard” gomb. Jelentkezz ki, lépj be adminként, és nyisd meg a **Naplót**: a legfelső bejegyzés a g) pont kikapcsolása (_„Karbantartási mód: igen → nem”_), módosító nélkül (_„az adatbázisból (pl. Studio)”_), mert SQL-ből történt.

### 8. lépés – A mappák leírása

Cseréld le:

- `src/features/README.md`
- `src/shared/README.md`
- `supabase/README.md`

```powershell
git add src/features/README.md src/shared/README.md supabase/README.md
git commit -m "docs: describe admin, app settings and admin functions"
```

### 9. lépés – Végső ellenőrzés és beolvasztás

```powershell
npm run validate
```

Elvárt: típusellenőrzés, lint és formázás hiba nélkül, a végén **`Test Suites: 51 passed, 51 total`** és **`Tests: 288 passed, 288 total`**.

```powershell
git push -u origin feature/admin-dashboard
```

A GitHubon nyiss Pull Requestet (**Compare & pull request**), várd meg, hogy **mindkét** ellenőrzés zöld legyen (`validate` és `database`; az utóbbi már a 67 adatbázis-tesztet futtatja), majd **Merge pull request**. Utána helyben:

```powershell
git switch main
git pull
git branch -d feature/admin-dashboard
```

### 10. lépés – A felhős projekt

Most is van **új migráció**. A `config.jsonc` nem változott, így a Dashboardon nincs teendő.

```powershell
npx supabase db push --remote --dry-run
npx supabase db push --remote
npx supabase migration list --remote
```

Az első csak megmutatja, mi menne fel (egy fájl: `…_admin_dashboard.sql`), a második feltölti, a harmadik kiírja: mind az öt migráció ott van a felhőben is.

> ⚠️ Egy `--remote` parancs után a helyi `npm run supabase:start` egyszer hibára futhat (_„ImagePrepullError … postgrest …”_). Ilyenkor töröld a `supabase/.temp/rest-version` fájlt, és indítsd újra (lásd a [Gyakori hibákat](#8-gyakori-hibák-és-megoldásuk)).

> 🧪 **Nem kötelező: próba a felhővel.** Ha a 8. feladatban a felhőben is létrehoztál admint, a `.env.local`-ban válts a felhős értékekre (a fájlban leírtak szerint), indítsd az appot `npx expo start --clear`-rel, lépj be adminként, és nyisd meg az admin dashboardot. A végén állítsd vissza a `.env.local`-t a helyi értékekre, és indítsd újra a Metrót `--clear`-rel.

---

## 5. Fájlok részletezése

### A projekt szerkezete a feladat végén

```text
src/
├── app/
│   ├── _layout.tsx                  ← két új szolgáltatás (módosult)
│   ├── maintenance.tsx              ← ÚJ: „Karbantartás” képernyő
│   └── staff/
│       ├── index.tsx                ← az „Admin dashboard” gomb célja (módosult)
│       └── admin/                   ← ÚJ: az admin dashboard (saját navigáció)
│           ├── _layout.tsx          ← az admin navigációja
│           ├── index.tsx            ← a szekciók listája (SECTIONS)
│           ├── overview.tsx         ← Áttekintés
│           ├── settings.tsx         ← Alkalmazás-beállítások
│           └── audit-log.tsx        ← Napló
├── features/
│   ├── admin/                       ← ÚJ: admin dashboard
│   │   ├── domain/                  ← AdminRepository, auditEntry (+ teszt)
│   │   ├── data/                    ← supabaseAdminRepository (+ teszt)
│   │   ├── application/             ← adminQueries (+ teszt)
│   │   └── ui/                      ← DashboardSection, adminSections, AdminDashboardScreen,
│   │                                   OverviewScreen, AuditLogScreen (+ tesztek)
│   ├── app-settings/                ← ÚJ: az app beállításai, karbantartás
│   │   ├── domain/AppSettings.ts
│   │   ├── data/                    ← supabaseAppSettingsRepository (+ teszt)
│   │   ├── application/appSettingsQueries.ts
│   │   └── ui/                      ← appSettingsSection, AppSettingsScreen,
│   │                                   MaintenanceScreen (+ tesztek)
│   ├── navigation/
│   │   ├── application/useAppGate.ts (+ teszt) ← karbantartás, a munkatárs szerepköre
│   │   └── ui/                      ← AppNavigator (+ teszt) módosult, ÚJ: AdminNavigator,
│   │                                   stackScreenOptions
│   └── staff/ui/StaffHomeScreen.tsx (+ teszt) ← „Admin dashboard” gomb (módosult)
├── infrastructure/supabase/database.types.ts ← két új függvény
├── shared/
│   ├── i18n/                        ← új szövegek, ÚJ: format, errorMessage (+ tesztek)
│   └── ui/                          ← ÚJ: SwitchRow, LoadState (+ tesztek)
└── test-utils/fakeServices.ts       ← admin és beállítások, napló (módosult)
supabase/
├── migrations/…_admin_dashboard.sql ← ÚJ
└── tests/database/05_admin_dashboard.test.sql ← ÚJ
```

### `supabase/migrations/…_admin_dashboard.sql`

A 2. lépésben létrehozott üres migráció tartalma:

```sql
-- =============================================================================
-- Admin dashboard: áttekintés és napló (9. feladat)
--
-- Két új szerveroldali függvény (RPC) az admin dashboardhoz. Egyik sem
-- SECURITY DEFINER: a HÍVÓ jogaival futnak, ezért az RLS szabályok rájuk is
-- érvényesek (csak azt látják, amit a hívó is láthat). Az elején ráadásul
-- kifejezetten ellenőrzik, hogy a hívó admin-e, 2FA-val. Ha nem, érthető hibát
-- adnak ('forbidden'), nem csendben üres eredményt.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Admin-ellenőrzés: aktív admin, kétlépcsős azonosítással (aal2) belépve.
-- Ha nem, 'forbidden' hiba (az app HTTP 403-at kap). A 9b. feladat
-- host-kezelő függvényei is ezzel kezdenek.
-- -----------------------------------------------------------------------------
create function private.require_admin()
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if not ((select private.is_admin()) and (select private.has_aal2())) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end;
$$;

grant execute on function private.require_admin() to authenticated;


-- -----------------------------------------------------------------------------
-- Áttekintés: összesített számok. Személyes adatot és üzenettartalmat nem ad.
--
-- Az app így hívja: supabase.rpc('admin_overview').single()
-- A későbbi feladatok új számokkal bővítik (pl. 27.: hívásperc). Mivel így a
-- visszaadott oszlopok változnak, előbb `drop function`, utána `create function`.
-- -----------------------------------------------------------------------------
create function public.admin_overview()
returns table (
  active_hosts integer,
  inactive_hosts integer,
  anonymous_users integer,
  named_anonymous_users integer,
  new_anonymous_users_7d integer
)
language plpgsql
stable
set search_path = ''
as $$
begin
  perform private.require_admin();

  -- Az admin (2FA-val) az RLS szerint minden profilt lát, így itt mindenki beleszámít
  return query
    select
      (count(*) filter (where p.role = 'host' and p.is_active))::integer,
      (count(*) filter (where p.role = 'host' and not p.is_active))::integer,
      (count(*) filter (where p.role = 'anonymous'))::integer,
      (count(*) filter (where p.role = 'anonymous' and p.display_name is not null))::integer,
      (count(*) filter (
        where p.role = 'anonymous' and p.created_at > now() - interval '7 days'
      ))::integer
    from public.profiles p;
end;
$$;

comment on function public.admin_overview() is
  'Admin dashboard: összesített számok (csak admin, 2FA-val)';


-- -----------------------------------------------------------------------------
-- Napló, lapozva: a legújabb bejegyzések elöl, a módosító nevével együtt.
--
-- Lapozás „kurzorral”: az első oldalhoz nem kell paraméter, a következőhöz az
-- előző oldal utolsó (legrégebbi) bejegyzésének azonosítója kell (before_id).
-- Egy oldal legfeljebb 100 bejegyzés.
--
-- Az app így hívja: supabase.rpc('admin_audit_log', { before_id, page_size })
-- -----------------------------------------------------------------------------
create function public.admin_audit_log(before_id bigint default null, page_size integer default 30)
returns table (
  id bigint,
  created_at timestamptz,
  actor_id uuid,
  actor_name text,
  table_name text,
  record_id text,
  action text,
  old_data jsonb,
  new_data jsonb
)
language plpgsql
stable
set search_path = ''
as $$
begin
  perform private.require_admin();

  -- Minden oszlopnév előtt ott a tábla rövid neve (a., p.): a függvény kimeneti
  -- oszlopai (id, created_at, …) ugyanilyen nevű változók, és összekeverednének.
  return query
    select
      a.id,
      a.created_at,
      a.actor_id,
      p.display_name::text,
      a.table_name,
      a.record_id,
      a.action,
      a.old_data,
      a.new_data
    from public.audit_log a
    left join public.profiles p on p.id = a.actor_id
    where before_id is null or a.id < before_id
    order by a.id desc
    limit least(greatest(coalesce(page_size, 30), 1), 100);
end;
$$;

comment on function public.admin_audit_log(bigint, integer) is
  'Admin dashboard: a napló lapozva, a legújabb elöl (csak admin, 2FA-val)';


-- -----------------------------------------------------------------------------
-- Jogosultságok: csak bejelentkezett felhasználó hívhatja (a függvény maga
-- ellenőrzi, hogy admin-e). A bejelentkezés nélküli "anon" nem.
-- -----------------------------------------------------------------------------
revoke execute on function public.admin_overview() from public, anon;
revoke execute on function public.admin_audit_log(bigint, integer) from public, anon;
grant execute on function public.admin_overview() to authenticated;
grant execute on function public.admin_audit_log(bigint, integer) to authenticated;
```

### `supabase/tests/database/05_admin_dashboard.test.sql`

```sql
-- =============================================================================
-- Admin dashboard: az áttekintés és a napló függvényei
-- =============================================================================
begin;

select plan(11);

-- -----------------------------------------------------------------------------
-- Előkészítés
-- -----------------------------------------------------------------------------

-- A pontos számokhoz a teszt idejére csak a tesztfelhasználók profiljai maradnak.
-- A helyi adataid nem vesznek el: a végén a rollback mindent visszaállít.
delete from public.profiles where id::text not like '00000000-0000-0000-0000-%';

insert into auth.users (id, is_anonymous) values
  ('00000000-0000-0000-0000-000000000001', true),  -- Anna (anonim, névvel, új)
  ('00000000-0000-0000-0000-000000000002', true),  -- Béla (anonim, név nélkül, régi)
  ('00000000-0000-0000-0000-000000000003', false), -- Hanna (host)
  ('00000000-0000-0000-0000-000000000004', false), -- Henrik (letiltott host)
  ('00000000-0000-0000-0000-000000000005', false); -- Ádám (admin)

update public.profiles set display_name = 'Csendes Bagoly'
where id = '00000000-0000-0000-0000-000000000001';

update public.profiles set created_at = now() - interval '10 days'
where id = '00000000-0000-0000-0000-000000000002';

update public.profiles set role = 'host', display_name = 'Hanna'
where id = '00000000-0000-0000-0000-000000000003';

update public.profiles set role = 'host', is_active = false
where id = '00000000-0000-0000-0000-000000000004';

update public.profiles set role = 'admin', display_name = 'Teszt Admin'
where id = '00000000-0000-0000-0000-000000000005';

-- -----------------------------------------------------------------------------
-- Áttekintés
-- -----------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal2"}';

select results_eq(
  $$ select * from public.admin_overview() $$,
  -- aktív host, letiltott host, anonim, ebből névvel, ebből az elmúlt 7 napban
  $$ values (1, 1, 2, 1, 1) $$,
  'Az admin 2FA-val megkapja az összesített számokat'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal1"}';

select throws_ok(
  $$ select * from public.admin_overview() $$,
  '42501',
  'forbidden',
  'Az admin 2FA nélkül nem kapja meg'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}';

select throws_ok(
  $$ select * from public.admin_overview() $$,
  '42501',
  'forbidden',
  'A host (2FA-val sem) nem kapja meg'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}';

select throws_ok(
  $$ select * from public.admin_overview() $$,
  '42501',
  'forbidden',
  'Az anonim felhasználó nem kapja meg'
);

-- -----------------------------------------------------------------------------
-- Napló
-- -----------------------------------------------------------------------------

-- Ádám (admin, 2FA-val) bekapcsolja a karbantartási módot: ez bekerül a naplóba
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal2"}';
update public.app_settings set maintenance_mode = true;

select results_eq(
  $$
    select table_name, actor_id, actor_name,
           old_data ->> 'maintenance_mode', new_data ->> 'maintenance_mode'
    from public.admin_audit_log(page_size => 1)
  $$,
  $$ values ('app_settings', '00000000-0000-0000-0000-000000000005'::uuid, 'Teszt Admin', 'false', 'true') $$,
  'A legújabb bejegyzés van elöl, a módosító nevével'
);

select results_eq(
  $$
    select actor_id, actor_name, new_data ->> 'role'
    from public.admin_audit_log(page_size => 100)
    where record_id = '00000000-0000-0000-0000-000000000003'
  $$,
  $$ values (null::uuid, null::text, 'host') $$,
  'Az SQL-ből (pl. a Studióból) történt módosításnak nincs módosítója'
);

select results_eq(
  $$
    select id
    from public.admin_audit_log(before_id => (select max(id) from public.audit_log), page_size => 2)
  $$,
  $$ select id from public.audit_log order by id desc offset 1 limit 2 $$,
  'A következő oldal a kurzor (before_id) előtti bejegyzésekkel folytatódik'
);

select is(
  (select count(*)::int from public.admin_audit_log(page_size => 0)),
  1,
  'Egy oldal legalább 1 bejegyzés'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}';

select throws_ok(
  $$ select * from public.admin_audit_log() $$,
  '42501',
  'forbidden',
  'A host nem olvashatja a naplót'
);

-- -----------------------------------------------------------------------------
-- A letiltott admin már nem admin
-- -----------------------------------------------------------------------------
reset role;
update public.profiles set is_active = false where id = '00000000-0000-0000-0000-000000000005';

set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal2"}';

select throws_ok(
  $$ select * from public.admin_overview() $$,
  '42501',
  'forbidden',
  'A letiltott admin (2FA-val sem) nem kapja meg'
);

-- -----------------------------------------------------------------------------
-- Egy oldal legfeljebb 100 bejegyzés (ehhez 120 próbabejegyzés kell)
-- -----------------------------------------------------------------------------
reset role;
update public.profiles set is_active = true where id = '00000000-0000-0000-0000-000000000005';
insert into public.audit_log (table_name, action)
select 'teszt', 'UPDATE' from generate_series(1, 120);

set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal2"}';

select is(
  (select count(*)::int from public.admin_audit_log(page_size => 1000)),
  100,
  'Egy oldal legfeljebb 100 bejegyzés, akkor is, ha többet kérnek'
);

select * from finish();

rollback;
```

### `src/shared/i18n/locales/hu.ts`

Új: `common.retry`, `cancel`, `yes`, `no`, `errors.forbidden`, a `maintenance`, az `admin` és az `appSettings` csoport, `staff.roles.anonymous` és `staff.home.openDashboard`.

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
    retry: 'Újrapróbálás',
    cancel: 'Mégse',
    yes: 'igen',
    no: 'nem',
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
    forbidden: 'Ehhez nincs jogosultságod.',
  },
  maintenance: {
    title: 'Karbantartás',
    message:
      'Az Aurán épp karbantartás folyik, hamarosan visszajövünk. A fiókod és a beszélgetéseid biztonságban vannak.',
    autoCheck: 'Az app félpercenként magától is megnézi, véget ért-e.',
  },
  startup: {
    title: 'Nincs kapcsolat',
    message:
      'Most nem érjük el a szervert. A fiókod biztonságban van, csak a kapcsolat hiányzik. Ellenőrizd az internetet, és próbáld újra.',
    retry: 'Újrapróbálás',
  },
  staff: {
    roles: {
      anonymous: 'anonim',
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
      openDashboard: 'Admin dashboard',
    },
  },
  admin: {
    dashboard: {
      title: 'Admin dashboard',
      intro: 'Itt állíthatod be az appot. Minden módosításod bekerül a naplóba.',
    },
    overview: {
      title: 'Áttekintés',
      description: 'Hány host és anonim felhasználó van',
      privacy: 'Csak összesített számok. Üzenetet és személyes adatot ez a nézet soha nem mutat.',
      hosts: 'Hostok',
      active: 'Aktív',
      inactive: 'Letiltott',
      anonymous: 'Anonim felhasználók',
      total: 'Összesen',
      named: 'Névvel',
      newLast7Days: 'Új (7 nap)',
    },
    auditLog: {
      title: 'Napló',
      description: 'Ki, mit, mikor módosított',
      empty: 'Még nincs bejegyzés a naplóban.',
      end: 'Nincs több bejegyzés.',
      unknownActor: 'az adatbázisból (pl. Studio)',
      created: 'új',
      deleted: 'törölve',
      tables: {
        profiles: 'Profil',
        appSettings: 'Alkalmazás-beállítások',
      },
      fields: {
        role: 'Szerepkör',
        isActive: 'Aktív',
        displayName: 'Név',
        maintenanceMode: 'Karbantartási mód',
      },
    },
  },
  appSettings: {
    title: 'Alkalmazás-beállítások',
    description: 'Karbantartási mód',
    maintenance: {
      label: 'Karbantartási mód',
      description:
        'Bekapcsolva az anonim felhasználók a „Karbantartás” képernyőt látják. A munkatársak (te is) tovább használhatják az appot.',
      confirmTitle: 'Bekapcsolod a karbantartási módot?',
      confirmMessage: 'Amíg ki nem kapcsolod, az anonim felhasználók nem használhatják az appot.',
      confirm: 'Bekapcsolás',
    },
    updatedAt: 'Utoljára módosítva: {{date}}',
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
    retry: 'Try again',
    cancel: 'Cancel',
    yes: 'yes',
    no: 'no',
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
    forbidden: "You don't have permission to do this.",
  },
  maintenance: {
    title: 'Maintenance',
    message:
      "Aura is under maintenance right now. We'll be back soon. Your account and your conversations are safe.",
    autoCheck: 'The app also checks by itself every 30 seconds whether it is over.',
  },
  startup: {
    title: 'No connection',
    message:
      "We can't reach the server right now. Your account is safe, only the connection is missing. Check your internet and try again.",
    retry: 'Try again',
  },
  staff: {
    roles: {
      anonymous: 'anonymous',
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
      openDashboard: 'Admin dashboard',
    },
  },
  admin: {
    dashboard: {
      title: 'Admin dashboard',
      intro: 'Configure the app here. Every change you make is recorded in the log.',
    },
    overview: {
      title: 'Overview',
      description: 'How many hosts and anonymous users there are',
      privacy: 'Totals only. This view never shows messages or personal data.',
      hosts: 'Hosts',
      active: 'Active',
      inactive: 'Disabled',
      anonymous: 'Anonymous users',
      total: 'Total',
      named: 'With a name',
      newLast7Days: 'New (7 days)',
    },
    auditLog: {
      title: 'Log',
      description: 'Who changed what, and when',
      empty: 'The log has no entries yet.',
      end: 'No more entries.',
      unknownActor: 'from the database (e.g. Studio)',
      created: 'new',
      deleted: 'deleted',
      tables: {
        profiles: 'Profile',
        appSettings: 'App settings',
      },
      fields: {
        role: 'Role',
        isActive: 'Active',
        displayName: 'Name',
        maintenanceMode: 'Maintenance mode',
      },
    },
  },
  appSettings: {
    title: 'App settings',
    description: 'Maintenance mode',
    maintenance: {
      label: 'Maintenance mode',
      description:
        'When on, anonymous users see the “Maintenance” screen. Staff (you too) can keep using the app.',
      confirmTitle: 'Turn on maintenance mode?',
      confirmMessage: 'Anonymous users cannot use the app until you turn it off.',
      confirm: 'Turn on',
    },
    updatedAt: 'Last changed: {{date}}',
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
    retry: 'Erneut versuchen',
    cancel: 'Abbrechen',
    yes: 'ja',
    no: 'nein',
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
    forbidden: 'Dazu hast du keine Berechtigung.',
  },
  maintenance: {
    title: 'Wartung',
    message:
      'Aura wird gerade gewartet, wir sind bald zurück. Dein Konto und deine Gespräche sind sicher.',
    autoCheck: 'Die App prüft auch selbst alle 30 Sekunden, ob die Wartung vorbei ist.',
  },
  startup: {
    title: 'Keine Verbindung',
    message:
      'Wir erreichen den Server gerade nicht. Dein Konto ist sicher, es fehlt nur die Verbindung. Prüfe dein Internet und versuch es noch einmal.',
    retry: 'Erneut versuchen',
  },
  staff: {
    roles: {
      anonymous: 'anonym',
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
      openDashboard: 'Admin-Dashboard',
    },
  },
  admin: {
    dashboard: {
      title: 'Admin-Dashboard',
      intro: 'Hier stellst du die App ein. Jede Änderung wird im Protokoll festgehalten.',
    },
    overview: {
      title: 'Übersicht',
      description: 'Wie viele Hosts und anonyme Nutzer es gibt',
      privacy: 'Nur Gesamtzahlen. Diese Ansicht zeigt nie Nachrichten oder persönliche Daten.',
      hosts: 'Hosts',
      active: 'Aktiv',
      inactive: 'Gesperrt',
      anonymous: 'Anonyme Nutzer',
      total: 'Gesamt',
      named: 'Mit Namen',
      newLast7Days: 'Neu (7 Tage)',
    },
    auditLog: {
      title: 'Protokoll',
      description: 'Wer hat wann was geändert',
      empty: 'Das Protokoll hat noch keine Einträge.',
      end: 'Keine weiteren Einträge.',
      unknownActor: 'aus der Datenbank (z. B. Studio)',
      created: 'neu',
      deleted: 'gelöscht',
      tables: {
        profiles: 'Profil',
        appSettings: 'App-Einstellungen',
      },
      fields: {
        role: 'Rolle',
        isActive: 'Aktiv',
        displayName: 'Name',
        maintenanceMode: 'Wartungsmodus',
      },
    },
  },
  appSettings: {
    title: 'App-Einstellungen',
    description: 'Wartungsmodus',
    maintenance: {
      label: 'Wartungsmodus',
      description:
        'Wenn er an ist, sehen anonyme Nutzer den Bildschirm „Wartung“. Mitarbeitende (auch du) können die App weiter nutzen.',
      confirmTitle: 'Wartungsmodus einschalten?',
      confirmMessage: 'Bis du ihn ausschaltest, können anonyme Nutzer die App nicht verwenden.',
      confirm: 'Einschalten',
    },
    updatedAt: 'Zuletzt geändert: {{date}}',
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

### `src/shared/i18n/format.ts`

```ts
import type { Language } from './languages';

/**
 * Dátum és idő a felület nyelvén, röviden: „2026. dec. 5. 14:30” (magyar),
 * „Dec 5, 2026, 2:30 PM” (angol), „5. Dez. 2026, 14:30” (német).
 *
 * @param value ISO formátumú időpont, ahogy a szervertől jön (pl. `2026-12-05T14:30:00Z`)
 * @param timeZone időzóna. Alapból a telefoné; a tesztek rögzítik, hogy mindenhol ugyanaz legyen
 */
export function formatDateTime(value: string, language: Language, timeZone?: string): string {
  return new Intl.DateTimeFormat(language, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
  }).format(new Date(value));
}

/** Egész szám a felület nyelvén, ezres tagolással: „12 345” (magyar), „12,345” (angol). */
export function formatNumber(value: number, language: Language): string {
  return new Intl.NumberFormat(language).format(value);
}
```

### `src/shared/i18n/format.test.ts`

```ts
import { formatDateTime, formatNumber } from './format';

describe('formatDateTime', () => {
  // Rögzített időzóna: így a teszt minden gépen (és a CI-ban is) ugyanazt adja
  it.each([
    ['hu', '2026. dec. 5. 14:30'],
    ['en', 'Dec 5, 2026, 2:30 PM'],
    ['de', '5. Dez. 2026, 14:30'],
  ] as const)('%s: a nyelv szokása szerint írja ki', (language, expected) => {
    expect(formatDateTime('2026-12-05T14:30:00Z', language, 'UTC')).toBe(expected);
  });
});

describe('formatNumber', () => {
  it('a nyelv szerint tagolja az ezreseket', () => {
    expect(formatNumber(12345, 'en')).toBe('12,345');
    expect(formatNumber(12345, 'de')).toBe('12.345');
  });
});
```

### `src/shared/i18n/errorMessage.ts`

```ts
import type { TFunction } from 'i18next';

import { AppError } from '@/core/errors/AppError';

/**
 * Egy elkapott hiba általános, a felhasználónak szóló üzenetként: nincs kapcsolat, túl sok
 * kérés, nincs jogosultság, vagy „valami hiba történt”.
 *
 * Az egy-egy képernyőre jellemző hibákat (pl. „ez a név foglalt”) a képernyő maga kezeli,
 * ez csak a „maradékra” való.
 */
export function errorMessage(t: TFunction, error: unknown): string {
  if (error instanceof AppError) {
    switch (error.code) {
      case 'NETWORK':
        return t('errors.network');
      case 'RATE_LIMITED':
        return t('errors.rateLimited');
      case 'FORBIDDEN':
        return t('errors.forbidden');
    }
  }
  return t('errors.unknown');
}
```

### `src/shared/i18n/errorMessage.test.ts`

```ts
import { AppError } from '@/core/errors/AppError';

import { errorMessage } from './errorMessage';
import { i18n } from './i18n';

const t = i18n.getFixedT('hu');

describe('errorMessage', () => {
  it.each([
    ['NETWORK', 'Nem érjük el a szervert. Ellenőrizd az internetkapcsolatot, és próbáld újra.'],
    ['RATE_LIMITED', 'Túl sok próbálkozás. Várj egy kicsit, és próbáld újra.'],
    ['FORBIDDEN', 'Ehhez nincs jogosultságod.'],
    ['UNKNOWN', 'Valami hiba történt. Próbáld újra.'],
  ] as const)('%s kódú hiba: a hozzá illő üzenet', (code, expected) => {
    expect(errorMessage(t, new AppError(code, 'teszt'))).toBe(expected);
  });

  it('bármilyen más hiba: „Valami hiba történt”', () => {
    expect(errorMessage(t, new Error('ismeretlen'))).toBe('Valami hiba történt. Próbáld újra.');
  });
});
```

### `src/shared/i18n/index.ts`

```ts
// A többnyelvűség nyilvános felülete – kívülről mindig innen importálj:
// import { useTranslation } from '@/shared/i18n';
export type { TFunction } from 'i18next';
export { useTranslation } from 'react-i18next';

export { errorMessage } from './errorMessage';
export { formatDateTime, formatNumber } from './format';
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

### `src/shared/ui/SwitchRow.tsx`

```tsx
import { StyleSheet, Switch, View } from 'react-native';

import { type Theme, useTheme, useThemedStyles } from '@/shared/theme';

import { AppText } from './AppText';

export type SwitchRowProps = {
  /** A beállítás neve (a képernyőolvasó is ezt olvassa fel) */
  label: string;
  /** Halványabb magyarázat a név alatt (nem kötelező) */
  description?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  /** Pl. mentés közben: a kapcsoló nem állítható */
  disabled?: boolean;
};

/**
 * Egy be/ki kapcsolható beállítás: balra a neve (és a magyarázata), jobbra a kapcsoló.
 * A kapcsoló színei a témából jönnek, így sötét témában és minden akcentus színnel jól látszik.
 */
export function SwitchRow({ label, description, value, onValueChange, disabled }: SwitchRowProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.row}>
      <View style={styles.texts}>
        <AppText>{label}</AppText>
        {description ? (
          <AppText variant="caption" color="textSecondary">
            {description}
          </AppText>
        ) : null}
      </View>
      <Switch
        accessibilityLabel={label}
        accessibilityHint={description}
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{ false: colors.borderStrong, true: colors.accent }}
        thumbColor={value ? colors.onAccent : colors.surface}
        ios_backgroundColor={colors.borderStrong}
      />
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    row: {
      minHeight: theme.minTouchSize,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
    },
    texts: {
      flex: 1,
      gap: theme.spacing.xxs,
    },
  });
```

### `src/shared/ui/SwitchRow.test.tsx`

```tsx
import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { SwitchRow } from './SwitchRow';

describe('SwitchRow', () => {
  it('a kapcsoló a nevével érhető el, és jelzi az állapotát', async () => {
    await renderWithProviders(
      <SwitchRow label="Értesítések" description="Új üzenetnél" value onValueChange={jest.fn()} />,
    );

    expect(screen.getByRole('switch', { name: 'Értesítések' })).toBeChecked();
    expect(screen.getByText('Új üzenetnél')).toBeTruthy();
  });

  it('átkapcsoláskor az új értéket adja tovább', async () => {
    const onValueChange = jest.fn();
    await renderWithProviders(
      <SwitchRow label="Értesítések" value={false} onValueChange={onValueChange} />,
    );

    await fireEvent(screen.getByRole('switch', { name: 'Értesítések' }), 'valueChange', true);

    expect(onValueChange).toHaveBeenCalledWith(true);
  });
});
```

### `src/shared/ui/LoadState.tsx`

```tsx
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { errorMessage, useTranslation } from '@/shared/i18n';
import { type Theme, useTheme, useThemedStyles } from '@/shared/theme';

import { AppText } from './AppText';
import { Button } from './Button';

export type LoadStateProps = {
  /** A lekérdezés hibája. Ha nincs, a töltésjelző látszik */
  error?: unknown;
  /** Újrapróbálás (pl. a lekérdezés `refetch`-e) */
  onRetry: () => unknown;
  /** Épp újrapróbál: a gombon töltésjelző pörög */
  retrying?: boolean;
};

/**
 * Amíg egy képernyő adata nincs meg: töltésjelző, vagy hiba esetén érthető üzenet és egy
 * „Újrapróbálás” gomb. Így minden képernyő ugyanúgy jelzi a töltést és a hibát.
 */
export function LoadState({ error, onRetry, retrying = false }: LoadStateProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  if (!error) {
    return (
      <View style={styles.container}>
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppText color="textSecondary" align="center" accessibilityRole="alert">
        {errorMessage(t, error)}
      </AppText>
      <Button
        title={t('common.retry')}
        variant="secondary"
        loading={retrying}
        onPress={() => void onRetry()}
        style={styles.button}
      />
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.md,
      padding: theme.spacing.lg,
    },
    button: {
      alignSelf: 'center',
    },
  });
```

### `src/shared/ui/LoadState.test.tsx`

```tsx
import { fireEvent, screen } from '@testing-library/react-native';

import { AppError } from '@/core/errors/AppError';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { LoadState } from './LoadState';

describe('LoadState', () => {
  it('hiba nélkül töltésjelzőt mutat, gombot nem', async () => {
    await renderWithProviders(<LoadState onRetry={jest.fn()} />);

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('hibánál érthető üzenet és „Újrapróbálás” gomb', async () => {
    const onRetry = jest.fn();
    await renderWithProviders(
      <LoadState error={new AppError('NETWORK', 'Nincs internet')} onRetry={onRetry} />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Nem érjük el a szervert. Ellenőrizd az internetkapcsolatot, és próbáld újra.',
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Újrapróbálás' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
```

### `src/shared/ui/index.ts`

```ts
// Az alap UI komponensek – kívülről mindig innen importálj: import { Button } from '@/shared/ui';
export { AccentPicker, type AccentPickerProps } from './AccentPicker';
export { AppText, type AppTextProps, type TextColor } from './AppText';
export { Avatar, type AvatarProps, type AvatarSize } from './Avatar';
export { Button, type ButtonProps, type ButtonSize, type ButtonVariant } from './Button';
export { Card, type CardProps } from './Card';
export { LanguagePicker, type LanguagePickerProps } from './LanguagePicker';
export { LoadState, type LoadStateProps } from './LoadState';
export { RadioList, type RadioListProps, type RadioOption } from './RadioList';
export { Screen, type ScreenProps } from './Screen';
export {
  SegmentedControl,
  type SegmentedControlProps,
  type SegmentedOption,
} from './SegmentedControl';
export { SwitchRow, type SwitchRowProps } from './SwitchRow';
export { TextField, type TextFieldProps } from './TextField';
```

### `src/features/admin/domain/AdminRepository.ts`

```ts
/**
 * Az admin dashboard „Áttekintés” számai. Csak összesítések: személyes adat és üzenet
 * nincs bennük.
 */
export type AdminOverview = {
  activeHosts: number;
  inactiveHosts: number;
  /** Az összes anonim felhasználó */
  anonymousUsers: number;
  /** Ebből azok, akik már nevet is választottak (befejezték az onboardingot) */
  namedAnonymousUsers: number;
  /** Ebből az elmúlt 7 napban regisztráltak */
  newAnonymousUsers7d: number;
};

/** Milyen módosítás történt (a Postgres nevei). */
export type AuditAction = 'INSERT' | 'UPDATE' | 'DELETE';

/** Egy naplóbejegyzés: ki, mit, mikor módosított (régi → új érték). */
export type AuditEntry = {
  id: number;
  /** Mikor (ISO formátumú időpont) */
  createdAt: string;
  /** Ki módosított. `null`, ha nem felhasználó (pl. a Studio SQL-szerkesztője) */
  actorId: string | null;
  /** A módosító mostani neve, ha van */
  actorName: string | null;
  /** Melyik táblában (pl. `profiles`, `app_settings`) */
  table: string;
  /** A módosított sor azonosítója */
  recordId: string | null;
  action: AuditAction;
  /** A sor a módosítás előtt (új sornál `null`) */
  oldData: Record<string, unknown> | null;
  /** A sor a módosítás után (törlésnél `null`) */
  newData: Record<string, unknown> | null;
};

/** Ennyi bejegyzés jön egyszerre a naplóból (egy „oldal”). */
export const AUDIT_LOG_PAGE_SIZE = 30;

/**
 * Az admin dashboard adatai. Csak adminnak, 2FA után: mást a szerver elutasít
 * (`AppError('FORBIDDEN')`). A megvalósítás a data rétegben van.
 */
export interface AdminRepository {
  getOverview(): Promise<AdminOverview>;
  /**
   * Egy oldal a naplóból, a legújabb bejegyzés elöl.
   * @param beforeId az előző oldal utolsó (legrégebbi) bejegyzésének azonosítója; az első oldalnál nincs
   */
  getAuditLog(beforeId?: number): Promise<AuditEntry[]>;
}

// Az AdminRepository felvétele az app szolgáltatásai közé (lásd core/di/ServiceProvider.tsx)
declare module '@/core/di/ServiceProvider' {
  interface Services {
    admin: AdminRepository;
  }
}
```

### `src/features/admin/domain/auditEntry.ts`

```ts
import type { AuditEntry } from './AdminRepository';

/** Egy mező változása a naplóban. `undefined`: a mező előtte vagy utána nem létezett. */
export type AuditChange = {
  field: string;
  from: unknown;
  to: unknown;
};

/**
 * Ezek a mezők nem érdekesek a naplóban: az azonosító külön látszik, az időbélyegek pedig
 * minden módosításkor maguktól változnak.
 */
const IGNORED_FIELDS = new Set(['id', 'created_at', 'updated_at']);

/** Az egysoros táblák (pl. az `app_settings`): a sor azonosítója itt semmit nem mond. */
const SINGLE_ROW_TABLES = new Set(['app_settings']);

/**
 * Mely mezők változtak, és mire? Módosításnál csak a ténylegesen változott mezők, új sornál
 * (INSERT) minden mező „új”, törlésnél (DELETE) minden mező „régi” érték.
 */
export function auditChanges(entry: Pick<AuditEntry, 'oldData' | 'newData'>): AuditChange[] {
  const before = entry.oldData ?? {};
  const after = entry.newData ?? {};
  const fields = [...new Set([...Object.keys(before), ...Object.keys(after)])];

  return fields
    .filter((field) => !IGNORED_FIELDS.has(field))
    .filter((field) => JSON.stringify(before[field]) !== JSON.stringify(after[field]))
    .map((field) => ({ field, from: before[field], to: after[field] }));
}

/**
 * Kiről vagy miről szól a bejegyzés? Profilnál a felhasználó neve (ha nincs neve, az
 * azonosítója eleje), más táblánál a sor azonosítója, az egysoros tábláknál semmi.
 */
export function auditSubject(entry: AuditEntry): string | null {
  if (entry.table === 'profiles') {
    const name = entry.newData?.display_name ?? entry.oldData?.display_name;
    if (typeof name === 'string') {
      return name;
    }
    return entry.recordId ? entry.recordId.slice(0, 8) : null;
  }
  if (SINGLE_ROW_TABLES.has(entry.table)) {
    return null;
  }
  return entry.recordId;
}
```

### `src/features/admin/domain/auditEntry.test.ts`

```ts
import type { AuditEntry } from './AdminRepository';
import { auditChanges, auditSubject } from './auditEntry';

/** Egy naplóbejegyzés: alapból egy host kinevezése (anonim → host). */
function makeEntry(overrides: Partial<AuditEntry> = {}): AuditEntry {
  return {
    id: 1,
    createdAt: '2026-12-05T14:30:00Z',
    actorId: null,
    actorName: null,
    table: 'profiles',
    recordId: 'a1b2c3d4-0000-0000-0000-000000000000',
    action: 'UPDATE',
    oldData: { id: 'a1b2c3d4', role: 'anonymous', display_name: 'Napsugár', updated_at: '1' },
    newData: { id: 'a1b2c3d4', role: 'host', display_name: 'Napsugár', updated_at: '2' },
    ...overrides,
  };
}

describe('auditChanges', () => {
  it('módosításnál csak a változott mezőket adja (az időbélyeg nem számít)', () => {
    expect(auditChanges(makeEntry())).toEqual([{ field: 'role', from: 'anonymous', to: 'host' }]);
  });

  it('új sornál minden mező új érték, az azonosító nélkül', () => {
    const entry = makeEntry({
      action: 'INSERT',
      oldData: null,
      newData: { id: 7, name: 'moderátor', created_at: '1' },
    });

    expect(auditChanges(entry)).toEqual([{ field: 'name', from: undefined, to: 'moderátor' }]);
  });

  it('törlésnél minden mező régi érték', () => {
    const entry = makeEntry({ action: 'DELETE', oldData: { name: 'moderátor' }, newData: null });

    expect(auditChanges(entry)).toEqual([{ field: 'name', from: 'moderátor', to: undefined }]);
  });

  it('az összetett értékeket tartalom szerint hasonlítja össze', () => {
    const entry = makeEntry({ oldData: { limits: { max: 5 } }, newData: { limits: { max: 5 } } });

    expect(auditChanges(entry)).toEqual([]);
  });
});

describe('auditSubject', () => {
  it('profilnál a felhasználó neve', () => {
    expect(auditSubject(makeEntry())).toBe('Napsugár');
  });

  it('név nélküli profilnál az azonosító eleje', () => {
    const entry = makeEntry({ oldData: { role: 'anonymous' }, newData: { role: 'host' } });

    expect(auditSubject(entry)).toBe('a1b2c3d4');
  });

  it('az egysoros beállítás-táblánál nincs külön alany', () => {
    expect(auditSubject(makeEntry({ table: 'app_settings', recordId: 'true' }))).toBeNull();
  });

  it('más táblánál a sor azonosítója', () => {
    expect(auditSubject(makeEntry({ table: 'reserved_names', recordId: 'moderátor' }))).toBe(
      'moderátor',
    );
  });
});
```

### `src/features/admin/data/supabaseAdminRepository.ts`

```ts
import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database, Json } from '@/infrastructure/supabase/database.types';
import { fromPostgrestError } from '@/infrastructure/supabase/errors';

import {
  AUDIT_LOG_PAGE_SIZE,
  type AdminRepository,
  type AuditAction,
  type AuditEntry,
} from '../domain/AdminRepository';

/** Az `admin_audit_log` függvény egy sora, ahogy a szervertől jön. */
type AuditLogRow = Database['public']['Functions']['admin_audit_log']['Returns'][number];

/** A napló „régi” és „új” értéke JSON. Nekünk csak az objektum (egy tábla sora) kell. */
function toRecord(value: Json): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null;
}

/**
 * Egy naplósor az app fogalmaira fordítva. A generált típus szerint minden mező kötelező,
 * de a módosító (és a neve) lehet üres, ezért ott `?? null` áll.
 */
function toAuditEntry(row: AuditLogRow): AuditEntry {
  return {
    id: row.id,
    createdAt: row.created_at,
    actorId: row.actor_id ?? null,
    actorName: row.actor_name ?? null,
    table: row.table_name,
    recordId: row.record_id ?? null,
    // Az adatbázis szabálya (check) csak ezt a hármat engedi
    action: row.action as AuditAction,
    oldData: toRecord(row.old_data),
    newData: toRecord(row.new_data),
  };
}

/**
 * Az AdminRepository megvalósítása Supabase-zel. Mindkét adatot egy-egy szerveroldali
 * függvény (RPC) adja, és mindkettő maga ellenőrzi, hogy admin hívja-e, 2FA-val.
 * Ha nem, a szerver 403-mal válaszol: ebből `AppError('FORBIDDEN')` lesz.
 */
export function createSupabaseAdminRepository(supabase: SupabaseClient<Database>): AdminRepository {
  return {
    async getOverview() {
      const { data, error, status } = await supabase.rpc('admin_overview').single();
      if (error) {
        throw fromPostgrestError(error, status);
      }
      return {
        activeHosts: data.active_hosts,
        inactiveHosts: data.inactive_hosts,
        anonymousUsers: data.anonymous_users,
        namedAnonymousUsers: data.named_anonymous_users,
        newAnonymousUsers7d: data.new_anonymous_users_7d,
      };
    },

    async getAuditLog(beforeId) {
      const { data, error, status } = await supabase.rpc('admin_audit_log', {
        // Az első oldalnál `undefined`: ilyenkor el sem küldjük
        before_id: beforeId,
        page_size: AUDIT_LOG_PAGE_SIZE,
      });
      if (error) {
        throw fromPostgrestError(error, status);
      }
      return data.map(toAuditEntry);
    },
  };
}
```

### `src/features/admin/data/supabaseAdminRepository.test.ts`

```ts
import type { SupabaseClient } from '@supabase/supabase-js';

import { AppError } from '@/core/errors/AppError';
import type { Database } from '@/infrastructure/supabase/database.types';

import { createSupabaseAdminRepository } from './supabaseAdminRepository';

/** A Supabase válaszának alakja: adat VAGY hiba, és az állapotkód. */
type FakeResponse = {
  data: unknown;
  error: { message: string; code: string } | null;
  status: number;
};

/**
 * Egy „ál” Supabase kliens, ami mindig a megadott választ adja. A valódi szervert nem
 * hívjuk: itt csak azt teszteljük, hogyan alakítja át a repository a válaszokat.
 * (Hogy a szerver tényleg csak az adminnak válaszol, azt a pgTAP teszt ellenőrzi.)
 */
function fakeSupabase(response: FakeResponse) {
  // Az `rpc(...)` eredményére a `.single()` is hívható, és meg is „várható” (await)
  const rpcResult = Object.assign(Promise.resolve(response), {
    single: async () => response,
  });
  const client = { rpc: jest.fn(() => rpcResult) };
  return {
    client,
    repository: createSupabaseAdminRepository(client as unknown as SupabaseClient<Database>),
  };
}

describe('supabaseAdminRepository', () => {
  it('getOverview: az adatbázis oszlopait az app fogalmaira fordítja', async () => {
    const { client, repository } = fakeSupabase({
      data: {
        active_hosts: 3,
        inactive_hosts: 1,
        anonymous_users: 120,
        named_anonymous_users: 98,
        new_anonymous_users_7d: 12,
      },
      error: null,
      status: 200,
    });

    await expect(repository.getOverview()).resolves.toEqual({
      activeHosts: 3,
      inactiveHosts: 1,
      anonymousUsers: 120,
      namedAnonymousUsers: 98,
      newAnonymousUsers7d: 12,
    });
    expect(client.rpc).toHaveBeenCalledWith('admin_overview');
  });

  it('getOverview: ha nem admin hívja (403), FORBIDDEN kódú AppError', async () => {
    const { repository } = fakeSupabase({
      data: null,
      error: { message: 'forbidden', code: '42501' },
      status: 403,
    });

    const error = await repository.getOverview().catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ code: 'FORBIDDEN' });
  });

  it('getAuditLog: a sorokat naplóbejegyzésekké alakítja', async () => {
    const { repository } = fakeSupabase({
      data: [
        {
          id: 42,
          created_at: '2026-12-05T14:30:00+00:00',
          actor_id: null,
          actor_name: null,
          table_name: 'app_settings',
          record_id: 'true',
          action: 'UPDATE',
          old_data: { maintenance_mode: false },
          new_data: { maintenance_mode: true },
        },
      ],
      error: null,
      status: 200,
    });

    await expect(repository.getAuditLog()).resolves.toEqual([
      {
        id: 42,
        createdAt: '2026-12-05T14:30:00+00:00',
        actorId: null,
        actorName: null,
        table: 'app_settings',
        recordId: 'true',
        action: 'UPDATE',
        oldData: { maintenance_mode: false },
        newData: { maintenance_mode: true },
      },
    ]);
  });

  it('getAuditLog: a kurzort (before_id) és az oldal méretét is elküldi', async () => {
    const { client, repository } = fakeSupabase({ data: [], error: null, status: 200 });

    await repository.getAuditLog(42);

    expect(client.rpc).toHaveBeenCalledWith('admin_audit_log', { before_id: 42, page_size: 30 });
  });
});
```

### `src/features/admin/application/adminQueries.ts`

```ts
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { useServices } from '@/core/di/ServiceProvider';

import { AUDIT_LOG_PAGE_SIZE } from '../domain/AdminRepository';

/** Az admin dashboard lekérdezéseinek kulcsai a gyorsítótárban. */
export const adminKeys = {
  all: ['admin'] as const,
  overview: () => ['admin', 'overview'] as const,
  auditLog: () => ['admin', 'auditLog'] as const,
};

/**
 * Az „Áttekintés” számai. A `staleTime: 0` miatt a képernyő minden megnyitásakor frissül
 * (közben a legutóbbi számok látszanak): az admin mindig a friss állapotot lássa.
 */
export function useAdminOverview() {
  const { admin } = useServices();
  return useQuery({
    queryKey: adminKeys.overview(),
    queryFn: () => admin.getOverview(),
    staleTime: 0,
  });
}

/**
 * A napló, oldalanként („végtelen” lista). Az első oldal a legújabb bejegyzésekkel jön,
 * a `fetchNextPage()` a következő (régebbi) oldalt tölti be, amíg a `hasNextPage` igaz.
 *
 * A következő oldal kurzora az előző oldal utolsó bejegyzésének azonosítója. Ha egy oldal
 * nem telt meg, a naplónak vége.
 */
export function useAuditLog() {
  const { admin } = useServices();
  return useInfiniteQuery({
    queryKey: adminKeys.auditLog(),
    queryFn: ({ pageParam }) => admin.getAuditLog(pageParam),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (lastPage) =>
      lastPage.length < AUDIT_LOG_PAGE_SIZE ? undefined : lastPage.at(-1)?.id,
    staleTime: 0,
  });
}
```

### `src/features/admin/application/adminQueries.test.tsx`

```tsx
import { act, waitFor } from '@testing-library/react-native';

import { createFakeServices, makeAuditEntry, makeProfile } from '@/test-utils/fakeServices';
import { renderHookWithProviders } from '@/test-utils/renderWithProviders';

import { useAuditLog } from './adminQueries';

/** Egy admin 2FA-val, és a napló a megadott számú bejegyzéssel (1-től `count`-ig). */
function adminWithLog(count: number) {
  return createFakeServices({
    signedInAs: makeProfile({ id: 'admin-1', role: 'admin', displayName: 'Hajnal' }),
    aal: 'aal2',
    auditLog: Array.from({ length: count }, (_, index) => makeAuditEntry({ id: index + 1 })),
  });
}

describe('useAuditLog', () => {
  it('oldalanként tölt: a következő oldal az előző utolsó bejegyzése előtt folytatódik', async () => {
    const services = adminWithLog(45);
    const { result } = await renderHookWithProviders(() => useAuditLog(), { services });
    await waitFor(() => {
      expect(result.current.data?.pages).toHaveLength(1);
    });
    // Az első oldal: a legújabb 30 bejegyzés (45 … 16)
    expect(result.current.data?.pages[0]?.[0]?.id).toBe(45);
    expect(result.current.hasNextPage).toBe(true);

    await act(() => result.current.fetchNextPage());

    // A második oldal a 15-östől folytatódik, és mivel nem telt meg, a naplónak vége
    await waitFor(() => {
      expect(result.current.data?.pages).toHaveLength(2);
    });
    expect(services.admin.getAuditLog).toHaveBeenLastCalledWith(16);
    expect(result.current.data?.pages[1]?.map((entry) => entry.id)).toEqual(
      Array.from({ length: 15 }, (_, index) => 15 - index),
    );
    expect(result.current.hasNextPage).toBe(false);
  });

  it('ha az első oldal sem telik meg, nincs következő oldal', async () => {
    const { result } = await renderHookWithProviders(() => useAuditLog(), {
      services: adminWithLog(3),
    });

    await waitFor(() => {
      expect(result.current.data?.pages[0]).toHaveLength(3);
    });
    expect(result.current.hasNextPage).toBe(false);
  });
});
```

### `src/features/app-settings/domain/AppSettings.ts`

```ts
/**
 * Az admin által állítható, az egész appra érvényes beállítások (az adatbázisban: az egysoros
 * `app_settings` tábla). A későbbi feladatok új mezőkkel bővítik (pl. hívások, adomány).
 */
export type AppSettings = {
  /** Karbantartási mód: bekapcsolva az anonim felhasználók a „Karbantartás” képernyőt látják */
  maintenanceMode: boolean;
  /** Mikor módosították utoljára (ISO formátumú időpont) */
  updatedAt: string;
};

/** Egy módosítás: csak a megadott mezők változnak. */
export type AppSettingsChange = Partial<Pick<AppSettings, 'maintenanceMode'>>;

/** Az app beállításainak elérése. A megvalósítás a data rétegben van. */
export interface AppSettingsRepository {
  /** A beállítások. Bármelyik bejelentkezett felhasználó olvashatja */
  get(): Promise<AppSettings>;
  /**
   * Módosítás, a mentett beállításokkal tér vissza. Csak az admin teheti meg, 2FA-val:
   * másnál `AppError('FORBIDDEN')`. Minden módosítás bekerül a naplóba (az adatbázis teszi).
   */
  update(change: AppSettingsChange): Promise<AppSettings>;
}

// Az AppSettingsRepository felvétele az app szolgáltatásai közé (lásd core/di/ServiceProvider.tsx)
declare module '@/core/di/ServiceProvider' {
  interface Services {
    appSettings: AppSettingsRepository;
  }
}
```

### `src/features/app-settings/data/supabaseAppSettingsRepository.ts`

```ts
import type { SupabaseClient } from '@supabase/supabase-js';

import { AppError } from '@/core/errors/AppError';
import type { Database } from '@/infrastructure/supabase/database.types';
import { fromPostgrestError } from '@/infrastructure/supabase/errors';

import type { AppSettings, AppSettingsRepository } from '../domain/AppSettings';

/** Az `app_settings` tábla oszlopai, amelyekre az appnak szüksége van. */
const COLUMNS = 'maintenance_mode, updated_at';

type AppSettingsRow = { maintenance_mode: boolean; updated_at: string };
type AppSettingsUpdate = Database['public']['Tables']['app_settings']['Update'];

function toAppSettings(row: AppSettingsRow): AppSettings {
  return { maintenanceMode: row.maintenance_mode, updatedAt: row.updated_at };
}

/**
 * Az AppSettingsRepository megvalósítása Supabase-zel. Az `app_settings` táblában egyetlen
 * sor van (az azonosítója `true`).
 */
export function createSupabaseAppSettingsRepository(
  supabase: SupabaseClient<Database>,
): AppSettingsRepository {
  return {
    async get() {
      const { data, error, status } = await supabase.from('app_settings').select(COLUMNS).single();
      if (error) {
        throw fromPostgrestError(error, status);
      }
      return toAppSettings(data);
    },

    async update(change) {
      // Csak a megadott mezőket küldjük el (a többit nem írjuk felül)
      const patch: AppSettingsUpdate = {};
      if (change.maintenanceMode !== undefined) {
        patch.maintenance_mode = change.maintenanceMode;
      }

      const { data, error, status } = await supabase
        .from('app_settings')
        .update(patch)
        .eq('id', true)
        .select(COLUMNS)
        .maybeSingle();
      if (error) {
        throw fromPostgrestError(error, status);
      }
      // Ha nem admin (vagy nincs 2FA), az RLS miatt egy sor sem változik: hibát nem kapunk,
      // csak üres választ. Ezt itt fordítjuk „nincs jogosultság” hibára.
      if (!data) {
        throw new AppError('FORBIDDEN', 'not_admin');
      }
      return toAppSettings(data);
    },
  };
}
```

### `src/features/app-settings/data/supabaseAppSettingsRepository.test.ts`

```ts
import type { SupabaseClient } from '@supabase/supabase-js';

import { AppError } from '@/core/errors/AppError';
import type { Database } from '@/infrastructure/supabase/database.types';

import { createSupabaseAppSettingsRepository } from './supabaseAppSettingsRepository';

/** A Supabase válaszának alakja: adat VAGY hiba, és az állapotkód. */
type FakeResponse = {
  data: unknown;
  error: { message: string; code: string } | null;
  status: number;
};

/**
 * Egy „ál” Supabase kliens, ami mindig a megadott választ adja, és megjegyzi, mit küldött
 * az app (`update`, `eq`). A valódi szervert nem hívjuk.
 */
function fakeSupabase(response: FakeResponse) {
  const query = {
    select: jest.fn(),
    update: jest.fn(),
    eq: jest.fn(),
    single: async () => response,
    maybeSingle: async () => response,
  };
  // A láncolható metódusok (select, update, eq) magát a lekérdezést adják vissza
  query.select.mockReturnValue(query);
  query.update.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  const client = { from: jest.fn(() => query) };
  return {
    query,
    repository: createSupabaseAppSettingsRepository(client as unknown as SupabaseClient<Database>),
  };
}

const ROW = { maintenance_mode: true, updated_at: '2026-12-05T14:30:00+00:00' };

describe('supabaseAppSettingsRepository', () => {
  it('get: az adatbázis oszlopait az app fogalmaira fordítja', async () => {
    const { repository } = fakeSupabase({ data: ROW, error: null, status: 200 });

    await expect(repository.get()).resolves.toEqual({
      maintenanceMode: true,
      updatedAt: '2026-12-05T14:30:00+00:00',
    });
  });

  it('get: hálózati hibánál NETWORK kódú AppError', async () => {
    const { repository } = fakeSupabase({
      data: null,
      error: { message: 'TypeError: Network request failed', code: '' },
      status: 0,
    });

    const error = await repository.get().catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ code: 'NETWORK' });
  });

  it('update: csak a megadott mezőt küldi el, az egyetlen sorra', async () => {
    const { query, repository } = fakeSupabase({ data: ROW, error: null, status: 200 });

    await expect(repository.update({ maintenanceMode: true })).resolves.toEqual({
      maintenanceMode: true,
      updatedAt: '2026-12-05T14:30:00+00:00',
    });
    expect(query.update).toHaveBeenCalledWith({ maintenance_mode: true });
    expect(query.eq).toHaveBeenCalledWith('id', true);
  });

  it('update: ha egy sor sem változott (nem admin), FORBIDDEN kódú AppError', async () => {
    const { repository } = fakeSupabase({ data: null, error: null, status: 200 });

    const error = await repository
      .update({ maintenanceMode: true })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ code: 'FORBIDDEN' });
  });
});
```

### `src/features/app-settings/application/appSettingsQueries.ts`

```ts
import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useServices } from '@/core/di/ServiceProvider';
import { useSession } from '@/features/auth/application/SessionProvider';

import type { AppSettingsChange } from '../domain/AppSettings';

/** Karbantartás alatt ilyen gyakran nézi meg az app, véget ért-e (ezredmásodperc). */
export const MAINTENANCE_CHECK_INTERVAL_MS = 30_000;

/** A beállítások kulcsa a gyorsítótárban. Egy sor van, ezért egy kulcs is elég. */
export const appSettingsKeys = {
  current: ['appSettings'] as const,
};

/**
 * Az app beállításai (pl. a karbantartási mód). Csak bejelentkezve kérdezi le: az adatbázis
 * csak a bejelentkezett felhasználónak engedi olvasni.
 *
 * Hibánál nem próbálja újra magától (mint a profil): induláskor a kapuőr ettől is függ.
 * Karbantartás alatt félpercenként újra lekéri, így a karbantartás végén az app magától
 * visszaáll.
 */
export function useAppSettings() {
  const { appSettings } = useServices();
  const { session } = useSession();
  const signedIn = session.status === 'signedIn';

  return useQuery({
    queryKey: appSettingsKeys.current,
    queryFn: signedIn ? () => appSettings.get() : skipToken,
    retry: false,
    refetchInterval: (query) =>
      query.state.data?.maintenanceMode ? MAINTENANCE_CHECK_INTERVAL_MS : false,
  });
}

/**
 * A beállítások módosítása (csak admin, 2FA-val). Siker után a gyorsítótárba a szerver
 * válasza kerül, így mindenhol azonnal az új érték látszik.
 */
export function useUpdateAppSettings() {
  const { appSettings } = useServices();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (change: AppSettingsChange) => appSettings.update(change),
    onSuccess: (settings) => {
      queryClient.setQueryData(appSettingsKeys.current, settings);
    },
  });
}
```

### `src/test-utils/fakeServices.ts`

Új: az `admin` és az `appSettings` „ál” szolgáltatás, a `maintenanceMode` és az `auditLog` beállítás, és a `makeAuditEntry()` segéd.

```ts
import type { Services } from '@/core/di/ServiceProvider';
import { AppError } from '@/core/errors/AppError';
import {
  AUDIT_LOG_PAGE_SIZE,
  type AdminOverview,
  type AuditEntry,
} from '@/features/admin/domain/AdminRepository';
import type { AppSettings, AppSettingsChange } from '@/features/app-settings/domain/AppSettings';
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

/** Egy naplóbejegyzés a tesztekhez. Alapból: valaki SQL-ből hosttá tett egy felhasználót. */
export function makeAuditEntry(overrides: Partial<AuditEntry> = {}): AuditEntry {
  return {
    id: 1,
    createdAt: '2026-12-05T14:30:00Z',
    actorId: null,
    actorName: null,
    table: 'profiles',
    recordId: 'host-1',
    action: 'UPDATE',
    oldData: { id: 'host-1', role: 'anonymous', display_name: 'Napsugár' },
    newData: { id: 'host-1', role: 'host', display_name: 'Napsugár' },
    ...overrides,
  };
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
  /** Be van-e kapcsolva a karbantartási mód (alapból nincs) */
  maintenanceMode?: boolean;
  /** A napló bejegyzései induláskor (alapból üres) */
  auditLog?: AuditEntry[];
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
  maintenanceMode = false,
  auditLog = [],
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
  let settings: AppSettings = { maintenanceMode, updatedAt: '2026-12-05T12:00:00Z' };
  // A napló, a legújabb bejegyzés elöl (mint a szerveren)
  const auditEntries = [...auditLog].sort((a, b) => b.id - a.id);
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

  /** Csak az admin, 2FA-val (mint a szerveren a private.require_admin), különben hiba. */
  function requireAdmin(): SessionUser {
    const user = requireUser();
    if (profiles.get(user.id)?.role !== 'admin' || user.aal !== 'aal2') {
      throw new AppError('FORBIDDEN', 'forbidden');
    }
    return user;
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

  const admin = {
    getOverview: jest.fn(async (): Promise<AdminOverview> => {
      requireAdmin();
      const all = [...profiles.values()];
      const anonymous = all.filter((profile) => profile.role === 'anonymous');
      return {
        activeHosts: all.filter((profile) => profile.role === 'host').length,
        inactiveHosts: 0,
        anonymousUsers: anonymous.length,
        namedAnonymousUsers: anonymous.filter((profile) => profile.displayName).length,
        newAnonymousUsers7d: anonymous.length,
      };
    }),
    getAuditLog: jest.fn(async (beforeId?: number) => {
      requireAdmin();
      return auditEntries
        .filter((entry) => beforeId === undefined || entry.id < beforeId)
        .slice(0, AUDIT_LOG_PAGE_SIZE);
    }),
  };

  const appSettings = {
    get: jest.fn(async () => {
      requireUser();
      return settings;
    }),
    update: jest.fn(async (change: AppSettingsChange) => {
      const user = requireAdmin();
      const before = settings;
      settings = { ...settings, ...change, updatedAt: new Date().toISOString() };
      // A valódi szerveren ezt a naplózó trigger csinálja (6. feladat)
      auditEntries.unshift(
        makeAuditEntry({
          id: (auditEntries[0]?.id ?? 0) + 1,
          createdAt: settings.updatedAt,
          actorId: user.id,
          actorName: profiles.get(user.id)?.displayName ?? null,
          table: 'app_settings',
          recordId: 'true',
          oldData: { id: true, maintenance_mode: before.maintenanceMode },
          newData: { id: true, maintenance_mode: settings.maintenanceMode },
        }),
      );
      return settings;
    }),
  };

  return {
    auth,
    twoFactor,
    profiles: profileRepository,
    admin,
    appSettings,
  } satisfies Services;
}

export type FakeServices = ReturnType<typeof createFakeServices>;
```

### `src/app/_layout.tsx`

Új: két import és két sor a `services` objektumban (`admin`, `appSettings`).

```tsx
import { SplashScreen } from 'expo-router';

import { env } from '@/core/config/env';
import { ServiceProvider, type Services } from '@/core/di/ServiceProvider';
import { createLogger } from '@/core/logger/logger';
import { QueryProvider } from '@/core/query/QueryProvider';
import { createSupabaseAdminRepository } from '@/features/admin/data/supabaseAdminRepository';
import { createSupabaseAppSettingsRepository } from '@/features/app-settings/data/supabaseAppSettingsRepository';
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
  admin: createSupabaseAdminRepository(supabase),
  appSettings: createSupabaseAppSettingsRepository(supabase),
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

### `src/features/admin/ui/DashboardSection.ts`

```ts
import type { Href } from 'expo-router';

import type { TFunction } from '@/shared/i18n';

/**
 * Egy szekció az admin dashboardon (Registry minta).
 *
 * Minden feature a SAJÁT szekcióját írja le így (pl. `appSettingsSection`), a dashboard
 * pedig csak a kapott listát mutatja. Új szekcióhoz így a dashboard kódja nem változik:
 * kell egy leírás, egy útvonal a `src/app/staff/admin/` mappában, és egy sor a listában
 * (`src/app/staff/admin/index.tsx`).
 */
export type DashboardSection = {
  /** Egyedi azonosító (a lista kulcsa) */
  id: string;
  /** Az útvonal, ahová a szekció visz */
  href: Href;
  /** Egy emoji a szekció neve előtt */
  icon: string;
  /** A szekció neve, a felület nyelvén. A `t` a fordító függvény */
  title: (t: TFunction) => string;
  /** Egy rövid mondat arról, mi van a szekcióban */
  description: (t: TFunction) => string;
};
```

### `src/features/admin/ui/AdminDashboardScreen.tsx`

```tsx
import { Pressable, StyleSheet, View } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Card, Screen } from '@/shared/ui';

import type { DashboardSection } from './DashboardSection';

export type AdminDashboardScreenProps = {
  /** A dashboard szekciói, ebben a sorrendben (lásd DashboardSection.ts) */
  sections: readonly DashboardSection[];
  /** Egy szekció megnyitása */
  onOpenSection: (section: DashboardSection) => void;
};

/**
 * Az admin dashboard kezdőképernyője: a szekciók listája. Hogy milyen szekciók vannak, azt
 * nem ez a képernyő tudja, hanem a kapott lista (Registry minta).
 *
 * Csak az admin nyithatja meg, 2FA után (lásd AppNavigator). A valódi védelem a szerveren
 * van: minden admin-adatot csak admin kaphat meg, 2FA-val.
 */
export function AdminDashboardScreen({ sections, onOpenSection }: AdminDashboardScreenProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);

  return (
    // Fölül nem kell biztonsági sáv: a fejléc (a „vissza” nyíllal) már helyet hagy
    <Screen scroll edges={['bottom', 'left', 'right']}>
      <AppText color="textSecondary">{t('admin.dashboard.intro')}</AppText>

      {sections.map((section) => {
        const title = section.title(t);
        const description = section.description(t);
        return (
          <Pressable
            key={section.id}
            accessibilityRole="button"
            accessibilityLabel={title}
            accessibilityHint={description}
            onPress={() => onOpenSection(section)}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <Card style={styles.row}>
              <AppText variant="title">{section.icon}</AppText>
              <View style={styles.texts}>
                <AppText variant="bodyStrong">{title}</AppText>
                <AppText variant="caption" color="textSecondary">
                  {description}
                </AppText>
              </View>
              <AppText variant="heading" color="textMuted">
                ›
              </AppText>
            </Card>
          </Pressable>
        );
      })}
    </Screen>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
    },
    texts: {
      flex: 1,
      gap: theme.spacing.xxs,
    },
    pressed: {
      opacity: 0.6,
    },
  });
```

### `src/features/admin/ui/AdminDashboardScreen.test.tsx`

```tsx
import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { AdminDashboardScreen } from './AdminDashboardScreen';
import type { DashboardSection } from './DashboardSection';

/** Egy kitalált szekció: a dashboard bármilyen kapott szekciót megjelenít. */
function makeSection(id: string, title: string): DashboardSection {
  return {
    id,
    href: '/',
    icon: '🧪',
    title: () => title,
    description: () => `${title} leírása`,
  };
}

const first = makeSection('first', 'Első szekció');
const second = makeSection('second', 'Második szekció');
const third = makeSection('third', 'Harmadik szekció');

describe('AdminDashboardScreen', () => {
  it('a kapott szekciókat mutatja, a kapott sorrendben', async () => {
    await renderWithProviders(
      <AdminDashboardScreen sections={[second, first, third]} onOpenSection={jest.fn()} />,
    );

    const names = screen.getAllByRole('button').map((button) => button.props.accessibilityLabel);
    expect(names).toEqual(['Második szekció', 'Első szekció', 'Harmadik szekció']);
    expect(screen.getByText('Második szekció leírása')).toBeTruthy();
  });

  it('egy szekció megnyomása azt a szekciót nyitja meg', async () => {
    const onOpenSection = jest.fn();
    await renderWithProviders(
      <AdminDashboardScreen sections={[first, second]} onOpenSection={onOpenSection} />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Második szekció' }));

    expect(onOpenSection).toHaveBeenCalledWith(second);
  });
});
```

### `src/features/admin/ui/OverviewScreen.tsx`

```tsx
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { formatNumber, useLanguage, useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Card, LoadState, Screen } from '@/shared/ui';

import { useAdminOverview } from '../application/adminQueries';

/**
 * Az admin dashboard „Áttekintés” szekciója: hány host és anonim felhasználó van.
 * Csak összesített számokat mutat: üzenetet és személyes adatot soha.
 */
export function OverviewScreen() {
  const { t } = useTranslation();
  const language = useLanguage();
  const styles = useThemedStyles(createStyles);
  const overview = useAdminOverview();

  if (!overview.data) {
    return (
      <Screen edges={['bottom', 'left', 'right']}>
        <LoadState
          error={overview.error}
          onRetry={overview.refetch}
          retrying={overview.isFetching}
        />
      </Screen>
    );
  }

  const stats = overview.data;
  const number = (value: number) => formatNumber(value, language);

  return (
    <Screen scroll edges={['bottom', 'left', 'right']}>
      <StatGroup title={t('admin.overview.hosts')}>
        <StatTile label={t('admin.overview.active')} value={number(stats.activeHosts)} />
        <StatTile label={t('admin.overview.inactive')} value={number(stats.inactiveHosts)} />
      </StatGroup>

      <StatGroup title={t('admin.overview.anonymous')}>
        <StatTile label={t('admin.overview.total')} value={number(stats.anonymousUsers)} />
        <StatTile label={t('admin.overview.named')} value={number(stats.namedAnonymousUsers)} />
        <StatTile
          label={t('admin.overview.newLast7Days')}
          value={number(stats.newAnonymousUsers7d)}
        />
      </StatGroup>

      <AppText variant="caption" color="textSecondary" align="center" style={styles.privacy}>
        {t('admin.overview.privacy')}
      </AppText>
    </Screen>
  );
}

type StatGroupProps = { title: string; children: ReactNode };

/** Összetartozó számok egy címsor alatt, egymás mellett (ha nem férnek el, új sorban). */
function StatGroup({ title, children }: StatGroupProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.group}>
      <AppText variant="label" color="textSecondary" accessibilityRole="header">
        {title}
      </AppText>
      <View style={styles.tiles}>{children}</View>
    </View>
  );
}

type StatTileProps = { label: string; value: string };

/** Egy szám és a felirata. A képernyőolvasó egyben olvassa fel: „Aktív: 3”. */
function StatTile({ label, value }: StatTileProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <Card style={styles.tile} accessible accessibilityLabel={`${label}: ${value}`}>
      <AppText variant="title">{value}</AppText>
      <AppText variant="caption" color="textSecondary">
        {label}
      </AppText>
    </Card>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    group: {
      gap: theme.spacing.sm,
    },
    tiles: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
    },
    tile: {
      // Egyforma szélesség, de legalább ennyi: nagy betűméretnél a csempék új sorba kerülnek
      flexGrow: 1,
      flexBasis: 96,
      gap: theme.spacing.xxs,
    },
    privacy: {
      marginTop: theme.spacing.sm,
    },
  });
```

### `src/features/admin/ui/OverviewScreen.test.tsx`

```tsx
import { fireEvent, screen } from '@testing-library/react-native';

import { AppError } from '@/core/errors/AppError';
import { createFakeServices, makeProfile } from '@/test-utils/fakeServices';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { OverviewScreen } from './OverviewScreen';

/** Egy admin 2FA-val, és néhány felhasználó a „szerveren”. */
function adminServices() {
  return createFakeServices({
    signedInAs: makeProfile({ id: 'admin-1', role: 'admin', displayName: 'Hajnal' }),
    aal: 'aal2',
    otherProfiles: [
      makeProfile({ id: 'host-1', role: 'host', displayName: 'Napsugár' }),
      makeProfile({ id: 'anon-1', displayName: 'Csendes Bagoly' }),
      makeProfile({ id: 'anon-2', displayName: 'Vidám Mókus' }),
      makeProfile({ id: 'anon-3', displayName: null }),
    ],
  });
}

describe('OverviewScreen', () => {
  it('megmutatja az összesített számokat', async () => {
    await renderWithProviders(<OverviewScreen />, { services: adminServices() });

    expect(await screen.findByLabelText('Aktív: 1')).toBeTruthy();
    expect(screen.getByLabelText('Letiltott: 0')).toBeTruthy();
    expect(screen.getByLabelText('Összesen: 3')).toBeTruthy();
    expect(screen.getByLabelText('Névvel: 2')).toBeTruthy();
    expect(screen.getByText('Hostok')).toBeTruthy();
    expect(screen.getByText('Anonim felhasználók')).toBeTruthy();
  });

  it('a nagy számokat a nyelv szerint tagolja', async () => {
    const services = adminServices();
    services.admin.getOverview.mockResolvedValueOnce({
      activeHosts: 4,
      inactiveHosts: 1,
      anonymousUsers: 12345,
      namedAnonymousUsers: 9876,
      newAnonymousUsers7d: 321,
    });

    await renderWithProviders(<OverviewScreen />, { services, language: 'en' });

    expect(await screen.findByLabelText('Total: 12,345')).toBeTruthy();
  });

  it('hibánál hibaüzenet, újrapróbálás után a számok', async () => {
    const services = adminServices();
    services.admin.getOverview.mockRejectedValueOnce(new AppError('NETWORK', 'Nincs internet'));
    await renderWithProviders(<OverviewScreen />, { services });

    await fireEvent.press(await screen.findByRole('button', { name: 'Újrapróbálás' }));

    expect(await screen.findByLabelText('Aktív: 1')).toBeTruthy();
  });
});
```

### `src/features/admin/ui/AuditLogScreen.tsx`

```tsx
import type { ReactElement } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';

import type { UserRole } from '@/features/profile/domain/Profile';
import {
  errorMessage,
  formatDateTime,
  type TFunction,
  useLanguage,
  useTranslation,
} from '@/shared/i18n';
import { type Theme, useTheme, useThemedStyles } from '@/shared/theme';
import { AppText, Button, Card, LoadState, Screen } from '@/shared/ui';

import { useAuditLog } from '../application/adminQueries';
import type { AuditEntry } from '../domain/AdminRepository';
import { auditChanges, auditSubject } from '../domain/auditEntry';

/**
 * Az admin dashboard „Napló” szekciója: ki, mit, mikor módosított, a legújabb elöl.
 * Görgetéskor magától tölti a régebbi bejegyzéseket, lehúzásra frissül.
 */
export function AuditLogScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const log = useAuditLog();

  if (!log.data) {
    return (
      <Screen edges={['bottom', 'left', 'right']}>
        <LoadState error={log.error} onRetry={log.refetch} retrying={log.isFetching} />
      </Screen>
    );
  }

  const entries = log.data.pages.flat();

  const loadMore = () => {
    if (log.hasNextPage && !log.isFetchingNextPage && !log.isFetchNextPageError) {
      void log.fetchNextPage();
    }
  };

  // A lista alja: töltésjelző, hiba „Újrapróbálás” gombbal, vagy „Nincs több bejegyzés”
  let footer: ReactElement | undefined;
  if (log.isFetchingNextPage) {
    footer = <ActivityIndicator color={colors.accent} />;
  } else if (log.isFetchNextPageError) {
    footer = (
      <View style={styles.footer}>
        <AppText color="textSecondary" align="center" accessibilityRole="alert">
          {errorMessage(t, log.error)}
        </AppText>
        <Button
          title={t('common.retry')}
          variant="secondary"
          onPress={() => void log.fetchNextPage()}
          style={styles.retry}
        />
      </View>
    );
  } else if (!log.hasNextPage && entries.length > 0) {
    footer = (
      <AppText variant="caption" color="textSecondary" align="center">
        {t('admin.auditLog.end')}
      </AppText>
    );
  }

  return (
    <Screen padded={false} edges={['bottom', 'left', 'right']}>
      <FlatList
        testID="audit-log"
        // A képernyőolvasó listaként jelzi
        accessibilityRole="list"
        style={styles.list}
        contentContainerStyle={styles.content}
        data={entries}
        keyExtractor={(entry) => String(entry.id)}
        renderItem={({ item }) => <AuditEntryCard entry={item} />}
        ItemSeparatorComponent={Separator}
        // Ha a lista vége közel van (fél képernyőnyire), jöhet a következő oldal
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        // Lehúzásra frissül
        refreshing={log.isRefetching}
        onRefresh={() => void log.refetch()}
        ListEmptyComponent={
          <AppText color="textSecondary" align="center">
            {t('admin.auditLog.empty')}
          </AppText>
        }
        ListFooterComponent={footer}
        ListFooterComponentStyle={styles.footerSpace}
      />
    </Screen>
  );
}

/** Egy naplóbejegyzés: mi változott (régi → új), mikor és ki módosította. */
function AuditEntryCard({ entry }: { entry: AuditEntry }) {
  const { t } = useTranslation();
  const language = useLanguage();

  const subject = auditSubject(entry);
  const title = subject ? `${tableLabel(t, entry.table)}: ${subject}` : tableLabel(t, entry.table);
  const action = actionLabel(t, entry);
  const actor =
    entry.actorName ??
    (entry.actorId ? entry.actorId.slice(0, 8) : t('admin.auditLog.unknownActor'));

  return (
    <Card>
      <AppText variant="bodyStrong">{action ? `${title} (${action})` : title}</AppText>
      {auditChanges(entry).map((change) => (
        <AppText key={change.field}>
          {`${fieldLabel(t, change.field)}: ${formatValue(t, change.field, change.from)} → ${formatValue(t, change.field, change.to)}`}
        </AppText>
      ))}
      <AppText variant="caption" color="textSecondary">
        {`${formatDateTime(entry.createdAt, language)} · ${actor}`}
      </AppText>
    </Card>
  );
}

function Separator() {
  const styles = useThemedStyles(createStyles);
  return <View style={styles.separator} />;
}

/** A tábla neve a felület nyelvén. Az ismeretlen (új) tábla a saját nevével jelenik meg. */
function tableLabel(t: TFunction, table: string): string {
  switch (table) {
    case 'profiles':
      return t('admin.auditLog.tables.profiles');
    case 'app_settings':
      return t('admin.auditLog.tables.appSettings');
    default:
      return table;
  }
}

/**
 * Egy mező (oszlop) neve a felület nyelvén. Ha egy későbbi feladat új, naplózott mezőt hoz,
 * ide is felveheti (különben az oszlop neve látszik, pl. `calls_enabled`).
 */
function fieldLabel(t: TFunction, field: string): string {
  switch (field) {
    case 'role':
      return t('admin.auditLog.fields.role');
    case 'is_active':
      return t('admin.auditLog.fields.isActive');
    case 'display_name':
      return t('admin.auditLog.fields.displayName');
    case 'maintenance_mode':
      return t('admin.auditLog.fields.maintenanceMode');
    default:
      return field;
  }
}

/** Új sornál „új”, törlésnél „törölve”; módosításnál nincs külön jelzés. */
function actionLabel(t: TFunction, entry: AuditEntry): string | null {
  switch (entry.action) {
    case 'INSERT':
      return t('admin.auditLog.created');
    case 'DELETE':
      return t('admin.auditLog.deleted');
    default:
      return null;
  }
}

const USER_ROLES: readonly unknown[] = ['anonymous', 'host', 'admin'] satisfies UserRole[];

/** Egy érték olvashatóan: igen/nem, a szerepkör neve, vagy maga az érték. Üres: „–”. */
function formatValue(t: TFunction, field: string, value: unknown): string {
  if (value === undefined || value === null) {
    return '–';
  }
  if (typeof value === 'boolean') {
    return value ? t('common.yes') : t('common.no');
  }
  if (field === 'role' && USER_ROLES.includes(value)) {
    return t(`staff.roles.${value as UserRole}`);
  }
  if (typeof value === 'string' || typeof value === 'number') {
    return String(value);
  }
  return JSON.stringify(value);
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    list: {
      flex: 1,
    },
    content: {
      padding: theme.spacing.lg,
    },
    separator: {
      height: theme.spacing.md,
    },
    footerSpace: {
      marginTop: theme.spacing.lg,
    },
    footer: {
      gap: theme.spacing.sm,
    },
    retry: {
      alignSelf: 'center',
    },
  });
```

### `src/features/admin/ui/AuditLogScreen.test.tsx`

```tsx
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import type { AuditEntry } from '@/features/admin/domain/AdminRepository';
import { createFakeServices, makeAuditEntry, makeProfile } from '@/test-utils/fakeServices';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { AuditLogScreen } from './AuditLogScreen';

/** Egy admin 2FA-val, és a megadott napló. */
function adminServices(auditLog: AuditEntry[]) {
  return createFakeServices({
    signedInAs: makeProfile({ id: 'admin-1', role: 'admin', displayName: 'Hajnal' }),
    aal: 'aal2',
    auditLog,
  });
}

describe('AuditLogScreen', () => {
  it('olvashatóan írja le, mi változott, és ki módosította', async () => {
    const services = adminServices([
      // Valaki SQL-ből hosttá tette Napsugarat
      makeAuditEntry({ id: 1 }),
      // Az admin bekapcsolta a karbantartási módot
      makeAuditEntry({
        id: 2,
        actorId: 'admin-1',
        actorName: 'Hajnal',
        table: 'app_settings',
        recordId: 'true',
        oldData: { id: true, maintenance_mode: false, updated_at: '1' },
        newData: { id: true, maintenance_mode: true, updated_at: '2' },
      }),
    ]);

    await renderWithProviders(<AuditLogScreen />, { services });

    expect(await screen.findByText('Profil: Napsugár')).toBeTruthy();
    expect(screen.getByText('Szerepkör: anonim → host')).toBeTruthy();
    expect(screen.getByText(/az adatbázisból \(pl\. Studio\)$/)).toBeTruthy();

    expect(screen.getByText('Alkalmazás-beállítások')).toBeTruthy();
    expect(screen.getByText('Karbantartási mód: nem → igen')).toBeTruthy();
    expect(screen.getByText(/ · Hajnal$/)).toBeTruthy();
  });

  it('üres naplónál ezt is megírja', async () => {
    await renderWithProviders(<AuditLogScreen />, { services: adminServices([]) });

    expect(await screen.findByText('Még nincs bejegyzés a naplóban.')).toBeTruthy();
  });

  it('a lista végén betölti a régebbi bejegyzéseket', async () => {
    const services = adminServices(
      Array.from({ length: 35 }, (_, index) =>
        makeAuditEntry({
          id: index + 1,
          recordId: `user-${index + 1}`,
          oldData: { role: 'anonymous', display_name: `Felhasználó ${index + 1}` },
          newData: { role: 'host', display_name: `Felhasználó ${index + 1}` },
        }),
      ),
    );
    await renderWithProviders(<AuditLogScreen />, { services });
    await screen.findByText('Profil: Felhasználó 35');

    // A görgetés végét „játsszuk el”: a lista szól, hogy közel a vége
    await fireEvent(screen.getByTestId('audit-log'), 'endReached');

    await waitFor(() => {
      expect(services.admin.getAuditLog).toHaveBeenLastCalledWith(6);
    });
    expect(await screen.findByText('Nincs több bejegyzés.')).toBeTruthy();
  });
});
```

### `src/features/app-settings/ui/AppSettingsScreen.tsx`

```tsx
import { Alert } from 'react-native';

import { errorMessage, formatDateTime, useLanguage, useTranslation } from '@/shared/i18n';
import { AppText, Card, LoadState, Screen, SwitchRow } from '@/shared/ui';

import { useAppSettings, useUpdateAppSettings } from '../application/appSettingsQueries';

/**
 * Az admin dashboard „Alkalmazás-beállítások” szekciója. Most még csak a karbantartási mód
 * van itt; a későbbi feladatok ide veszik fel a saját beállításaikat.
 *
 * Minden módosítás azonnal mentődik, és a szerver a naplóba is beírja.
 */
export function AppSettingsScreen() {
  const { t } = useTranslation();
  const language = useLanguage();
  const settings = useAppSettings();
  const update = useUpdateAppSettings();

  if (!settings.data) {
    return (
      <Screen edges={['bottom', 'left', 'right']}>
        <LoadState
          error={settings.error}
          onRetry={settings.refetch}
          retrying={settings.isFetching}
        />
      </Screen>
    );
  }

  // Mentés közben már az új állás látszik; ha a mentés nem sikerül, visszaáll
  const maintenanceMode =
    (update.isPending ? update.variables.maintenanceMode : undefined) ??
    settings.data.maintenanceMode;

  const setMaintenanceMode = (on: boolean) => {
    const save = () => update.mutate({ maintenanceMode: on });
    if (!on) {
      save();
      return;
    }
    // Bekapcsolás előtt rákérdezünk: az anonim felhasználók azonnal kizáródnak
    Alert.alert(
      t('appSettings.maintenance.confirmTitle'),
      t('appSettings.maintenance.confirmMessage'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('appSettings.maintenance.confirm'), style: 'destructive', onPress: save },
      ],
    );
  };

  return (
    // Fölül nem kell biztonsági sáv: a fejléc (a „vissza” nyíllal) már helyet hagy
    <Screen scroll edges={['bottom', 'left', 'right']}>
      <Card>
        <SwitchRow
          label={t('appSettings.maintenance.label')}
          description={t('appSettings.maintenance.description')}
          value={maintenanceMode}
          onValueChange={setMaintenanceMode}
          disabled={update.isPending}
        />
      </Card>

      {update.isError ? (
        <AppText color="danger" accessibilityRole="alert">
          {errorMessage(t, update.error)}
        </AppText>
      ) : null}

      <AppText variant="caption" color="textSecondary">
        {t('appSettings.updatedAt', {
          date: formatDateTime(settings.data.updatedAt, language),
        })}
      </AppText>
    </Screen>
  );
}
```

### `src/features/app-settings/ui/AppSettingsScreen.test.tsx`

```tsx
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';

import { AppError } from '@/core/errors/AppError';
import { createFakeServices, makeProfile } from '@/test-utils/fakeServices';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { AppSettingsScreen } from './AppSettingsScreen';

/** Egy admin 2FA-val. */
function adminServices(maintenanceMode = false) {
  return createFakeServices({
    signedInAs: makeProfile({ id: 'admin-1', role: 'admin', displayName: 'Hajnal' }),
    aal: 'aal2',
    maintenanceMode,
  });
}

/** A megerősítő ablak (Alert) egyik gombjának megnyomása. A „Mégse” csak bezárja az ablakot. */
async function pressAlertButton(text: string) {
  const buttons = jest.mocked(Alert.alert).mock.lastCall?.[2] as AlertButton[] | undefined;
  const button = buttons?.find((item) => item.text === text);
  if (!button) {
    throw new Error(`Nincs ilyen gomb a megerősítő ablakban: ${text}`);
  }
  await act(async () => {
    button.onPress?.();
  });
}

const maintenanceSwitch = () => screen.getByRole('switch', { name: 'Karbantartási mód' });

describe('AppSettingsScreen', () => {
  beforeEach(() => {
    // A valódi Alert a tesztben nem jelenne meg: csak azt figyeljük, mivel hívták
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('bekapcsolás előtt rákérdez, és csak a megerősítés után ment', async () => {
    const services = adminServices();
    await renderWithProviders(<AppSettingsScreen />, { services });
    await screen.findByRole('switch', { name: 'Karbantartási mód' });

    await fireEvent(maintenanceSwitch(), 'valueChange', true);

    expect(Alert.alert).toHaveBeenCalledWith(
      'Bekapcsolod a karbantartási módot?',
      expect.any(String),
      expect.any(Array),
    );
    expect(services.appSettings.update).not.toHaveBeenCalled();

    await pressAlertButton('Bekapcsolás');

    expect(services.appSettings.update).toHaveBeenCalledWith({ maintenanceMode: true });
    await waitFor(() => {
      expect(maintenanceSwitch()).toBeChecked();
    });
  });

  it('ha a megerősítést elveti, nem ment semmit', async () => {
    const services = adminServices();
    await renderWithProviders(<AppSettingsScreen />, { services });
    await screen.findByRole('switch', { name: 'Karbantartási mód' });

    await fireEvent(maintenanceSwitch(), 'valueChange', true);
    await pressAlertButton('Mégse');

    expect(services.appSettings.update).not.toHaveBeenCalled();
    expect(maintenanceSwitch()).not.toBeChecked();
  });

  it('kikapcsolás: rákérdezés nélkül ment', async () => {
    const services = adminServices(true);
    await renderWithProviders(<AppSettingsScreen />, { services });
    await screen.findByRole('switch', { name: 'Karbantartási mód' });

    await fireEvent(maintenanceSwitch(), 'valueChange', false);

    expect(Alert.alert).not.toHaveBeenCalled();
    expect(services.appSettings.update).toHaveBeenCalledWith({ maintenanceMode: false });
    await waitFor(() => {
      expect(maintenanceSwitch()).not.toBeChecked();
    });
  });

  it('ha a mentés nem sikerül, hibaüzenet jön, és a kapcsoló visszaáll', async () => {
    const services = adminServices(true);
    services.appSettings.update.mockRejectedValueOnce(new AppError('NETWORK', 'Nincs internet'));
    await renderWithProviders(<AppSettingsScreen />, { services });
    await screen.findByRole('switch', { name: 'Karbantartási mód' });

    await fireEvent(maintenanceSwitch(), 'valueChange', false);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Nem érjük el a szervert. Ellenőrizd az internetkapcsolatot, és próbáld újra.',
    );
    expect(maintenanceSwitch()).toBeChecked();
  });
});
```

### `src/features/app-settings/ui/MaintenanceScreen.tsx`

```tsx
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Button, Screen } from '@/shared/ui';

import { useAppSettings } from '../application/appSettingsQueries';

export type MaintenanceScreenProps = {
  /** A Beállítások megnyitása (a nyelv és a téma karbantartás alatt is állítható) */
  onOpenSettings: () => void;
};

/**
 * Karbantartás alatt az anonim felhasználók ezt látják (a munkatársak nem). Ha az admin
 * kikapcsolja a karbantartási módot, az app magától visszaáll: félpercenként megnézi
 * (lásd useAppSettings), és az „Újrapróbálás” gombbal azonnal is meg lehet nézni.
 */
export function MaintenanceScreen({ onOpenSettings }: MaintenanceScreenProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const settings = useAppSettings();
  const [checking, setChecking] = useState(false);

  const checkAgain = async () => {
    setChecking(true);
    try {
      await settings.refetch();
    } finally {
      setChecking(false);
    }
  };

  return (
    <Screen style={styles.container}>
      <AppText variant="title" align="center">
        {t('maintenance.title')}
      </AppText>
      <AppText color="textSecondary" align="center">
        {t('maintenance.message')}
      </AppText>
      <Button
        title={t('common.retry')}
        loading={checking}
        onPress={() => void checkAgain()}
        style={styles.button}
      />
      <AppText variant="caption" color="textSecondary" align="center">
        {t('maintenance.autoCheck')}
      </AppText>
      <Button
        title={t('settings.title')}
        variant="ghost"
        onPress={onOpenSettings}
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
      marginTop: theme.spacing.sm,
    },
  });
```

### `src/features/app-settings/ui/MaintenanceScreen.test.tsx`

```tsx
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { createFakeServices, makeProfile } from '@/test-utils/fakeServices';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { MaintenanceScreen } from './MaintenanceScreen';

describe('MaintenanceScreen', () => {
  it('elmagyarázza, mi történik, és az „Újrapróbálás” újra lekéri a beállításokat', async () => {
    const services = createFakeServices({ signedInAs: makeProfile(), maintenanceMode: true });
    await renderWithProviders(<MaintenanceScreen onOpenSettings={jest.fn()} />, { services });
    await waitFor(() => {
      expect(services.appSettings.get).toHaveBeenCalledTimes(1);
    });

    expect(screen.getByText('Karbantartás')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Újrapróbálás' }));

    await waitFor(() => {
      expect(services.appSettings.get).toHaveBeenCalledTimes(2);
    });
  });

  it('a Beállítások karbantartás alatt is megnyithatók', async () => {
    const onOpenSettings = jest.fn();
    const services = createFakeServices({ signedInAs: makeProfile(), maintenanceMode: true });
    await renderWithProviders(<MaintenanceScreen onOpenSettings={onOpenSettings} />, {
      services,
    });

    await fireEvent.press(screen.getByRole('button', { name: 'Beállítások' }));

    expect(onOpenSettings).toHaveBeenCalledTimes(1);
  });
});
```

### `src/features/navigation/application/useAppGate.ts`

```ts
import { useEffect } from 'react';

import { useServices } from '@/core/di/ServiceProvider';
import { useAppSettings } from '@/features/app-settings/application/appSettingsQueries';
import { useSession } from '@/features/auth/application/SessionProvider';
import { useMyProfile } from '@/features/profile/application/profileQueries';
import { isStaffRole, type StaffRole } from '@/features/profile/domain/Profile';

/**
 * Mit mutasson az app?
 * - `loading`: még nem tudjuk (induláskor ilyenkor a splash látszik);
 * - `error`: nem érjük el a szervert; a `retry` újrapróbálja;
 * - `onboarding`: nincs fiók, vagy még nincs neve;
 * - `ready`: anonim felhasználó, névvel: jöhet maga az app;
 * - `maintenance`: anonim felhasználó, de az admin karbantartási módot kapcsolt be;
 * - `twoFactor`: munkatárs (host, admin), aki jelszóval belépett, de a 2FA még hiányzik;
 * - `staff`: munkatárs 2FA-val: jöhet a munkatársi felület (a `role` szerint az adminé is).
 */
export type AppGate =
  | { status: 'loading' }
  | { status: 'error'; retry: () => Promise<unknown> }
  | { status: 'onboarding' }
  | { status: 'ready' }
  | { status: 'maintenance' }
  | { status: 'twoFactor' }
  | { status: 'staff'; role: StaffRole };

/**
 * A „kapuőr”: a munkamenet, a profil és az app beállításai alapján eldönti, mit mutasson az
 * app. A navigáció (AppNavigator) ez alapján engedi vagy tiltja az egyes képernyőket.
 */
export function useAppGate(): AppGate {
  const { auth } = useServices();
  const { session, retry } = useSession();
  const profile = useMyProfile();
  const settings = useAppSettings();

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
        const { role, displayName } = profile.data;
        // Munkatárs: csak 2FA-val (aal2) léphet tovább. Nevet az admin ad neki, nem az onboarding.
        // A karbantartás rá nem vonatkozik: így az admin ki is tudja kapcsolni.
        if (isStaffRole(role)) {
          return session.aal === 'aal2' ? { status: 'staff', role } : { status: 'twoFactor' };
        }
        if (settings.data?.maintenanceMode) {
          return { status: 'maintenance' };
        }
        // A beállítások még töltődnek. (Ha a lekérésük hibára futott, nem várunk rájuk: a
        // karbantartás csak kényelmi funkció, nem védelem, ezért ilyenkor jöhet az app.)
        if (!settings.data && settings.errorUpdatedAt === 0) {
          return { status: 'loading' };
        }
        return displayName ? { status: 'ready' } : { status: 'onboarding' };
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
import { MAINTENANCE_CHECK_INTERVAL_MS } from '@/features/app-settings/application/appSettingsQueries';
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

  it('munkatárs 2FA-val: staff, a szerepkörével, név nélkül is (nem kerül az onboardingra)', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ role: 'admin', displayName: null }),
      aal: 'aal2',
    });

    const { result } = await renderHookWithProviders(() => useAppGate(), { services });

    await waitFor(() => {
      expect(result.current).toEqual({ status: 'staff', role: 'admin' });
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

  it('karbantartás alatt az anonim felhasználó: maintenance', async () => {
    const services = createFakeServices({ signedInAs: makeProfile(), maintenanceMode: true });

    const { result } = await renderHookWithProviders(() => useAppGate(), { services });

    await waitFor(() => {
      expect(result.current.status).toBe('maintenance');
    });
  });

  it('karbantartás alatt a munkatárs továbbra is bejut (így az admin ki is tudja kapcsolni)', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ role: 'admin' }),
      aal: 'aal2',
      maintenanceMode: true,
    });

    const { result } = await renderHookWithProviders(() => useAppGate(), { services });

    await waitFor(() => {
      expect(result.current).toEqual({ status: 'staff', role: 'admin' });
    });
  });

  it('ha a beállítások nem tölthetők be, nem akad el: jön az app', async () => {
    const services = createFakeServices({ signedInAs: makeProfile() });
    services.appSettings.get.mockRejectedValueOnce(new AppError('NETWORK', 'Nincs internet'));

    const { result } = await renderHookWithProviders(() => useAppGate(), { services });

    await waitFor(() => {
      expect(result.current.status).toBe('ready');
    });
  });

  it('a karbantartás végén magától visszaáll (félpercenként megnézi)', async () => {
    jest.useFakeTimers();
    try {
      const services = createFakeServices({ signedInAs: makeProfile() });
      // Az első lekéréskor még karbantartás van, utána már nincs
      services.appSettings.get.mockResolvedValueOnce({
        maintenanceMode: true,
        updatedAt: '2026-12-05T12:00:00Z',
      });
      const { result } = await renderHookWithProviders(() => useAppGate(), { services });
      await waitFor(() => {
        expect(result.current.status).toBe('maintenance');
      });

      // Eltelik fél perc
      await act(() => jest.advanceTimersByTimeAsync(MAINTENANCE_CHECK_INTERVAL_MS));

      await waitFor(() => {
        expect(result.current.status).toBe('ready');
      });
    } finally {
      jest.useRealTimers();
    }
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

### `src/features/navigation/ui/stackScreenOptions.ts`

A navigáció közös beállításai: eddig az `AppNavigator`-ban voltak, most az `AdminNavigator` is ezt használja.

```ts
import type { NativeStackNavigationOptions } from 'expo-router';

import { useTheme } from '@/shared/theme';

/**
 * A navigáció (Stack) közös beállításai: a háttér és a fejléc a téma színeit kapja.
 * Az app fő navigációja (AppNavigator) és az admin dashboardé (AdminNavigator) is ezt
 * használja, így mindenhol egyforma.
 */
export function useStackScreenOptions(): NativeStackNavigationOptions {
  const theme = useTheme();
  return {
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
  };
}
```

### `src/features/navigation/ui/AdminNavigator.tsx`

```tsx
import { Stack } from 'expo-router';

import { useStackScreenOptions } from './stackScreenOptions';

/**
 * Az admin dashboard saját navigációja (a `src/app/staff/admin/_layout.tsx` ezt mutatja).
 *
 * Hogy ki nyithatja meg, azt az AppNavigator dönti el: ott EGY védelem zárja le a teljes
 * `staff/admin` mappát. Így egy új szekció útvonala magától védett, nem lehet „elfelejteni”.
 *
 * Itt minden képernyőn látszik a fejléc. A dashboard „vissza” nyila a munkatársi
 * kezdőképernyőre visz.
 */
export function AdminNavigator() {
  const screenOptions = useStackScreenOptions();
  return <Stack screenOptions={{ ...screenOptions, headerShown: true }} />;
}
```

### `src/features/navigation/ui/AppNavigator.tsx`

```tsx
import { type Href, SplashScreen, Stack } from 'expo-router';
import { useEffect } from 'react';

import { StartupErrorScreen } from '@/features/onboarding/ui/StartupErrorScreen';

import { type AppGate, useAppGate } from '../application/useAppGate';
import { useStackScreenOptions } from './stackScreenOptions';

/**
 * Az app „kezdőképernyője” a kapuőr állapota szerint. Ha egy képernyő elérhetetlenné válik
 * (pl. belépés vagy kilépés után), vagy valaki egy tiltott képernyőt nyitna meg, ide kerül.
 */
export function homeOf(status: AppGate['status']): Href {
  switch (status) {
    case 'ready':
      return '/';
    case 'maintenance':
      return '/maintenance';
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
 * - az anonim felhasználó névvel az app anonim részét, karbantartás alatt csak a
 *   „Karbantartás” képernyőt;
 * - a munkatárs (host, admin) 2FA előtt csak a 2FA képernyőt, utána a munkatársi részt;
 * - az admin dashboardot (`staff/admin`) csak az admin, 2FA után.
 *
 * Minden `Stack.Protected` a `redirectTo`-val az aktuális kezdőképernyőre visz. Enélkül az
 * Expo Router néha a Beállításokra lépne (azt mindenki elérheti).
 *
 * ⚠️ Ez csak a felületet rendezi. A valódi védelmet a szerver adja (RLS, 2FA a tokenben).
 */
export function AppNavigator() {
  const screenOptions = useStackScreenOptions();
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
  const isAdmin = gate.status === 'staff' && gate.role === 'admin';
  const home = homeOf(gate.status);

  return (
    <Stack screenOptions={screenOptions}>
      {/* Anonim, még fiók vagy név nélkül (és induláskor, amíg töltünk) */}
      <Stack.Protected
        guard={gate.status === 'loading' || gate.status === 'onboarding'}
        redirectTo={home}
      >
        <Stack.Screen name="onboarding" />
      </Stack.Protected>

      {/* Anonim, névvel */}
      <Stack.Protected guard={isAnonymousReady} redirectTo={home}>
        <Stack.Screen name="index" />
      </Stack.Protected>

      {/* Anonim, karbantartás alatt */}
      <Stack.Protected guard={gate.status === 'maintenance'} redirectTo={home}>
        <Stack.Screen name="maintenance" />
      </Stack.Protected>

      {/* Munkatárs: jelszóval belépett, a 2FA még hiányzik */}
      <Stack.Protected guard={gate.status === 'twoFactor'} redirectTo={home}>
        <Stack.Screen name="staff/two-factor" />
      </Stack.Protected>

      {/* Munkatárs, 2FA-val */}
      <Stack.Protected guard={gate.status === 'staff'} redirectTo={home}>
        <Stack.Screen name="staff/index" />
      </Stack.Protected>

      {/* Az admin dashboard: a teljes staff/admin mappa (saját navigációval, lásd AdminNavigator) */}
      <Stack.Protected guard={isAdmin} redirectTo={home}>
        <Stack.Screen name="staff/admin" />
      </Stack.Protected>

      {/* Mindenki, aki már bent van (anonim névvel, vagy munkatárs 2FA-val) */}
      <Stack.Protected guard={isAnonymousReady || gate.status === 'staff'} redirectTo={home}>
        <Stack.Screen name="settings/display-name" />
        <Stack.Screen name="design-system" />
      </Stack.Protected>

      {/* A rejtett belépés: csak aki még nem munkatárs (karbantartás alatt is) */}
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

import { AdminNavigator } from './AdminNavigator';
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
  maintenance: page('karbantartás'),
  'staff/admin/_layout': AdminNavigator,
  'staff/admin/index': page('admin dashboard'),
  'staff/admin/overview': page('áttekintés'),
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

  it('az admin 2FA-val megnyithatja a dashboardot és a szekcióit', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ role: 'admin' }),
      aal: 'aal2',
    });
    await startApp(services);
    await expectScreen('/staff', 'munkatársi kezdőképernyő');

    await act(() => router.push('/staff/admin'));
    await expectScreen('/staff/admin', 'admin dashboard');

    await act(() => router.push('/staff/admin/overview'));
    await expectScreen('/staff/admin/overview', 'áttekintés');
  });

  it('a host nem nyithatja meg az admin dashboardot, mélylinkkel sem', async () => {
    const services = createFakeServices({ signedInAs: makeProfile({ role: 'host' }), aal: 'aal2' });
    await startApp(services, '/staff/admin/overview');

    await expectScreen('/staff', 'munkatársi kezdőképernyő');

    await act(() => router.push('/staff/admin'));
    await expectScreen('/staff', 'munkatársi kezdőképernyő');
  });

  it('karbantartás alatt az anonim felhasználó a karbantartás képernyőt látja, a Beállításokat elérheti', async () => {
    const services = createFakeServices({ signedInAs: makeProfile(), maintenanceMode: true });
    await startApp(services);

    await expectScreen('/maintenance', 'karbantartás');

    await act(() => router.push('/settings'));
    await expectScreen('/settings', 'beállítások');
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

### `src/features/admin/ui/adminSections.ts`

```ts
import type { DashboardSection } from './DashboardSection';

/** Az „Áttekintés” szekció: összesített számok. */
export const overviewSection: DashboardSection = {
  id: 'overview',
  href: '/staff/admin/overview',
  icon: '📊',
  title: (t) => t('admin.overview.title'),
  description: (t) => t('admin.overview.description'),
};

/** A „Napló” szekció: ki, mit, mikor módosított. */
export const auditLogSection: DashboardSection = {
  id: 'audit-log',
  href: '/staff/admin/audit-log',
  icon: '📜',
  title: (t) => t('admin.auditLog.title'),
  description: (t) => t('admin.auditLog.description'),
};
```

### `src/features/app-settings/ui/appSettingsSection.ts`

```ts
import type { DashboardSection } from '@/features/admin/ui/DashboardSection';

/** Az admin dashboard „Alkalmazás-beállítások” szekciója (pl. karbantartási mód). */
export const appSettingsSection: DashboardSection = {
  id: 'app-settings',
  href: '/staff/admin/settings',
  icon: '⚙️',
  title: (t) => t('appSettings.title'),
  description: (t) => t('appSettings.description'),
};
```

### `src/features/staff/ui/StaffHomeScreen.tsx`

```tsx
import { StyleSheet, View } from 'react-native';

import { useMyProfile } from '@/features/profile/application/profileQueries';
import { isStaffRole } from '@/features/profile/domain/Profile';
import { useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Button, Screen } from '@/shared/ui';

import { useSignOut } from '../application/staffAuth';

export type StaffHomeScreenProps = {
  /** A Beállítások megnyitása */
  onOpenSettings: () => void;
  /** Az admin dashboard megnyitása (a gomb csak az adminnak látszik) */
  onOpenDashboard: () => void;
};

/**
 * A munkatársak (host, admin) kezdőképernyője 2FA után. Ideiglenes: a 10–11. feladatban a
 * beszélgetések listája kerül ide. Az adminnak itt van az admin dashboard gombja is.
 *
 * Innen (és a 2FA képernyőről) lehet kijelentkezni. A Beállításokban szándékosan nincs ilyen
 * gomb: onnan kijelentkezve nem lenne „vissza” a kezdőképernyőre.
 */
export function StaffHomeScreen({ onOpenSettings, onOpenDashboard }: StaffHomeScreenProps) {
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

      <View style={styles.actions}>
        {profile?.role === 'admin' ? (
          <Button title={t('staff.home.openDashboard')} onPress={onOpenDashboard} />
        ) : null}
        <Button title={t('settings.title')} variant="secondary" onPress={onOpenSettings} />
        <Button
          title={t('staff.signOut')}
          variant="ghost"
          loading={signOut.isPending}
          onPress={() => signOut.mutate()}
        />
      </View>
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
    actions: {
      alignItems: 'center',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.xl,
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
    await renderWithProviders(
      <StaffHomeScreen onOpenSettings={jest.fn()} onOpenDashboard={jest.fn()} />,
      { services },
    );

    expect(await screen.findByText('Szia, Hajnal!')).toBeTruthy();
    expect(screen.getByText('Munkatársként vagy bejelentkezve (admin).')).toBeTruthy();
  });

  it('az adminnak megmutatja az admin dashboard gombját', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ id: 'admin-1', role: 'admin', displayName: 'Hajnal' }),
      aal: 'aal2',
    });
    const onOpenDashboard = jest.fn();
    await renderWithProviders(
      <StaffHomeScreen onOpenSettings={jest.fn()} onOpenDashboard={onOpenDashboard} />,
      { services },
    );

    await fireEvent.press(await screen.findByRole('button', { name: 'Admin dashboard' }));

    expect(onOpenDashboard).toHaveBeenCalledTimes(1);
  });

  it('a Beállítások gomb megnyitja a beállításokat, a Kijelentkezés kiléptet', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ id: 'host-1', role: 'host', displayName: null }),
      aal: 'aal2',
    });
    const onOpenSettings = jest.fn();
    await renderWithProviders(
      <StaffHomeScreen onOpenSettings={onOpenSettings} onOpenDashboard={jest.fn()} />,
      { services },
    );

    // Név nélkül is köszön. A host nem látja az admin dashboard gombját
    expect(await screen.findByText('Szia!')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Admin dashboard' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Beállítások' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Kijelentkezés' }));

    expect(onOpenSettings).toHaveBeenCalledTimes(1);
    expect(services.auth.signOut).toHaveBeenCalledTimes(1);
  });
});
```

### `src/app/maintenance.tsx`

```tsx
import { useRouter } from 'expo-router';

import { MaintenanceScreen } from '@/features/app-settings/ui/MaintenanceScreen';

/**
 * Útvonal: aura://maintenance
 * Karbantartás alatt az anonim felhasználók ezt látják (lásd AppNavigator).
 */
export default function MaintenanceRoute() {
  const router = useRouter();
  return <MaintenanceScreen onOpenSettings={() => router.push('/settings')} />;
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
  return (
    <StaffHomeScreen
      onOpenSettings={() => router.push('/settings')}
      onOpenDashboard={() => router.push('/staff/admin')}
    />
  );
}
```

### `src/app/staff/admin/_layout.tsx`

```tsx
import { AdminNavigator } from '@/features/navigation/ui/AdminNavigator';

/**
 * Az admin dashboard (aura://staff/admin/…) saját navigációja. Hogy ki nyithatja meg (csak
 * az admin, 2FA után), azt a fő navigáció (AppNavigator) dönti el, az egész mappára egyszerre.
 */
export default function AdminLayout() {
  return <AdminNavigator />;
}
```

### `src/app/staff/admin/index.tsx`

```tsx
import { Stack, useRouter } from 'expo-router';

import { auditLogSection, overviewSection } from '@/features/admin/ui/adminSections';
import { AdminDashboardScreen } from '@/features/admin/ui/AdminDashboardScreen';
import type { DashboardSection } from '@/features/admin/ui/DashboardSection';
import { appSettingsSection } from '@/features/app-settings/ui/appSettingsSection';
import { useTranslation } from '@/shared/i18n';

/**
 * A dashboard szekciói, ebben a sorrendben (Registry minta). Új szekció: a feature leírja a
 * sajátját (DashboardSection), kap egy útvonalat ebben a mappában, és bekerül ide egy sorral.
 */
const SECTIONS: readonly DashboardSection[] = [
  overviewSection,
  appSettingsSection,
  auditLogSection,
];

/**
 * Útvonal: aura://staff/admin
 * Az admin dashboard kezdőképernyője: a szekciók listája.
 */
export default function AdminDashboardRoute() {
  const router = useRouter();
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ title: t('admin.dashboard.title') }} />
      <AdminDashboardScreen
        sections={SECTIONS}
        onOpenSection={(section) => router.push(section.href)}
      />
    </>
  );
}
```

### `src/app/staff/admin/overview.tsx`

```tsx
import { Stack } from 'expo-router';

import { OverviewScreen } from '@/features/admin/ui/OverviewScreen';
import { useTranslation } from '@/shared/i18n';

/** Útvonal: aura://staff/admin/overview – az „Áttekintés” szekció. */
export default function AdminOverviewRoute() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ title: t('admin.overview.title') }} />
      <OverviewScreen />
    </>
  );
}
```

### `src/app/staff/admin/settings.tsx`

```tsx
import { Stack } from 'expo-router';

import { AppSettingsScreen } from '@/features/app-settings/ui/AppSettingsScreen';
import { useTranslation } from '@/shared/i18n';

/** Útvonal: aura://staff/admin/settings – az „Alkalmazás-beállítások” szekció. */
export default function AdminSettingsRoute() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ title: t('appSettings.title') }} />
      <AppSettingsScreen />
    </>
  );
}
```

### `src/app/staff/admin/audit-log.tsx`

```tsx
import { Stack } from 'expo-router';

import { AuditLogScreen } from '@/features/admin/ui/AuditLogScreen';
import { useTranslation } from '@/shared/i18n';

/** Útvonal: aura://staff/admin/audit-log – a „Napló” szekció. */
export default function AdminAuditLogRoute() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ title: t('admin.auditLog.title') }} />
      <AuditLogScreen />
    </>
  );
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

**Új szekció az admin dashboardon (Registry minta):** a feature a saját szekcióját egy
`DashboardSection` leírással adja (pl. `app-settings/ui/appSettingsSection.ts`), a képernyője
a `src/app/staff/admin/` mappába kerül (az egész mappát az `AppNavigator` egyben védi: csak
admin, 2FA-val), és a szekció egy sorral bekerül a `src/app/staff/admin/index.tsx` listájába.
A dashboard képernyője ehhez nem változik.

| Feature           | Tartalom                                                                                 | Feladat    |
| ----------------- | ---------------------------------------------------------------------------------------- | ---------- |
| `design-showcase` | Fejlesztői nézet az alap komponensekről                                                  | 2.         |
| `settings`        | Beállítások képernyő, a rejtett belépés (7 koppintás a verziószámra)                     | 4., 7., 8. |
| `auth`            | Bejelentkezés, munkamenet (`SessionProvider`, `useSession`), 2FA (`TwoFactorService`)    | 7., 8.     |
| `profile`         | Profil, felhasználónév, véletlen álnév, névváltoztatás                                   | 7.         |
| `onboarding`      | Első indítás: névválasztás, hibaképernyő                                                 | 7.         |
| `staff`           | Munkatársi belépés, a 2FA beállítása és kódja, munkatársi kezdőképernyő, kijelentkezés   | 8., 9.     |
| `navigation`      | Ki mit láthat: a „kapuőr” (`useAppGate`), a navigáció (`AppNavigator`, `AdminNavigator`) | 7., 8., 9. |
| `admin`           | Admin dashboard: a szekciók listája (`DashboardSection`), Áttekintés, Napló              | 9.         |
| `app-settings`    | Az app beállításai (`useAppSettings`), karbantartási mód és képernyő                     | 9.         |
```

### `src/shared/README.md`

```markdown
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

| Parancs                                  | Mit csinál?                                                                        |
| ---------------------------------------- | ---------------------------------------------------------------------------------- |
| `npx supabase migration new <név>`       | Új, üres migrációs fájl a `migrations/` mappában                                   |
| `npx supabase db push`                   | Csak a még hiányzó migrációkat futtatja le a helyi adatbázison. Az adatok maradnak |
| `npx supabase db reset`                  | A helyi adatbázist újraépíti az összes migrációból. **A helyi adatok törlődnek**   |
| `npx supabase test db`                   | Lefuttatja a teszteket a helyi adatbázison                                         |
| `npx supabase issues --severity warning` | Biztonsági és teljesítmény-figyelmeztetések a helyi adatbázisra                    |
| `npm run db:types`                       | Frissíti az app TypeScript típusait (`database.types.ts`)                          |
| `npx supabase db push --remote`          | Feltölti a felhős projektbe a még hiányzó migrációkat. Csak a `main` ágról         |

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
- **Karbantartási mód kikapcsolása SQL-ből** (ha az appból nem megy):
  `update public.app_settings set maintenance_mode = false;`

## Admin-függvények

Az admin dashboard adatait szerveroldali függvények (RPC) adják, pl. `admin_overview()`,
`admin_audit_log()` (9. feladat). Mindegyik így kezdődik: `perform private.require_admin();`.
Ez `forbidden` hibát dob (az app HTTP 403-at kap), ha a hívó nem aktív admin, vagy nincs 2FA-ja.
Lehetőleg a hívó jogaival fussanak (ne `security definer`-rel): így az RLS rájuk is érvényes.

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
   (alapból senki nem futtathatja). `security definer` csak akkor, ha muszáj. Admin-függvény
   az elején: `perform private.require_admin();`.
7. pgTAP teszt: mit lát és mit nem az anonim, a host és az admin (2FA-val és nélküle).
8. `npx supabase db push` (vagy `db reset`, ha a helyi adatok elveszhetnek), `npx supabase test db`,
   `npm run db:types`.
```

---

## 6. Ellenőrzés / Definition of Done

Akkor vagy kész, ha **minden** pont teljesül:

- [ ] `npm run validate`: végig zöld, **`Test Suites: 51 passed`**, **`Tests: 288 passed`**.
- [ ] `npx supabase test db`: **`Files=6, Tests=67`**, **`Result: PASS`**.
- [ ] A Studióban a `select * from public.admin_overview();` hibát ad: `forbidden`.
- [ ] Adminként a munkatársi kezdőképernyőn ott az **Admin dashboard** gomb, a dashboardon a három szekció, az Áttekintésben a helyes számok, a Naplóban a 8. feladat szerepkör-kiosztásai.
- [ ] A karbantartási mód bekapcsolása előtt az app rákérdez, a váltás a Naplóban a neveddel jelenik meg, egy új anonim felhasználó a „Karbantartás” képernyőt látja, és a kikapcsolás után fél percen belül magától visszaáll.
- [ ] Hostként nincs „Admin dashboard” gomb.
- [ ] A Pull Requesten **mindkét** CI-ellenőrzés zöld: `validate` és `database`.
- [ ] Az ág be van olvasztva a `main`-be, és helyben törölve van.
- [ ] A felhős `aura-dev` projektben a migráció fent van (`npx supabase migration list --remote`: öt migráció).

---

## 7. Commit üzenetek összefoglalója

```text
docs: add task 09 admin dashboard and record dashboard decisions
feat: add admin overview and audit log functions
feat: add switch row, load state and locale-aware formatting
feat: add admin and app settings services
feat: add dashboard, overview, app settings, audit log and maintenance screens
feat: open the admin dashboard and show maintenance to anonymous users
docs: describe admin, app settings and admin functions
Merge pull request #9 from .../feature/admin-dashboard     ← a GitHub készíti
```

---

## 8. Gyakori hibák és megoldásuk

| Tünet                                                                                                             | Ok                                                                                                                         | Megoldás                                                                                                                                                                                                  |
| ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npx supabase test db`: az `05_admin_dashboard` elbukik, _„caught: no exception, wanted: 42501”_                  | A migráció egy része nem úgy került be, ahogy kell (pl. a `require_admin` feltétele elírva)                                | Hasonlítsd össze a migrációt az 5. fejezettel. Mivel ez még nincs a felhőben, javíthatod: utána `npx supabase db reset` (a helyi adatok törlődnek, a fiókokat újra létre kell hozni), majd újra `test db` |
| `npx supabase test db`: _„function public.admin_overview() does not exist”_                                       | A migráció nem futott le a helyi adatbázison                                                                               | `npx supabase db push`, majd újra `npx supabase test db`                                                                                                                                                  |
| Az Áttekintés vagy a Napló: _„Valami hiba történt”_, a terminálban `PGRST202` vagy 404-es hiba                    | Az app a függvényt keresi, de a helyi adatbázisban nincs meg                                                               | `npx supabase db push` (2. lépés), majd az appban **Újrapróbálás**                                                                                                                                        |
| Az Áttekintés vagy a Napló: _„Ehhez nincs jogosultságod.”_                                                        | A szerver szerint nem 2FA-val belépett, aktív admin hívja (pl. a szerepkör közben megváltozott, vagy a fiók le van tiltva) | A Studióban: `select role, is_active from public.profiles where id = (select id from auth.users where email = 'admin@aura.test');` Ha nem `admin` és `true`, javítsd, majd lépj be újra                   |
| Nincs „Admin dashboard” gomb                                                                                      | Hostként vagy bent, vagy a fiók szerepköre nem `admin`                                                                     | Lépj be az `admin@aura.test` fiókkal. A szerepkört a fenti lekérdezéssel ellenőrizheted                                                                                                                   |
| `typecheck` (vagy `git push`): _„Argument of type '"/staff/admin"' is not assignable …”_                          | A `.expo/types/router.d.ts` még nem ismeri az új útvonalakat                                                               | Indítsd el egyszer az `npx expo start`-ot, várd meg a QR-kódot, állítsd le (Ctrl+C), és futtasd újra a `typecheck`-et                                                                                     |
| Az anonim felhasználó nem kapja meg a „Karbantartás” képernyőt                                                    | A futó app még nem kérte le újra a beállításokat                                                                           | Hozd előtérbe az appot (legalább egy perc után), vagy töltsd újra (a Metro terminálban `r`). Kijelentkezve (az onboardingon) szándékosan nem látszik                                                      |
| A „Karbantartás” képernyő nem tűnik el                                                                            | Az app félpercenként néz rá; vagy a karbantartás még be van kapcsolva                                                      | Várj fél percet, vagy nyomd meg: **Újrapróbálás**. A Studióban: `select maintenance_mode from public.app_settings;` Kikapcsolás SQL-lel: `update public.app_settings set maintenance_mode = false;`       |
| `npx supabase db push` (`--remote` nélkül): _„Remote migration versions not found in local migrations directory”_ | A helyi adatbázisban olyan migráció is lefutott, aminek a fájlja már nincs meg (pl. egy kipróbált, majd törölt fájl)       | Ha nem kell semmi a helyi adatokból: `npx supabase db reset`. Ha kell, kérdezz, mielőtt bármit törölsz                                                                                                    |
| `npm run supabase:start`: _„ImagePrepullError … postgrest … not found”_                                           | Egy `--remote` parancs a felhős projekt verzióját a `supabase/.temp/rest-version` fájlba írta                              | Töröld a `supabase/.temp/rest-version` fájlt, és indítsd újra. A `.temp` mappa nincs a gitben, a CI-t nem érinti                                                                                          |
| Teszt: _„useServices(): hiányzik a ServiceProvider”_                                                              | A komponenst a sima `render`-rel rajzoltad ki                                                                              | Komponensnél `renderWithProviders`, hooknál `renderHookWithProviders`, navigációnál `renderRouter` a `createTestProviders`-szel                                                                           |

---

## 9. Mit tanultál?

- Hogyan bővül egy felület a meglévő kód módosítása nélkül: a **Registry minta** (`DashboardSection`).
- Hogyan véd egy **beágyazott navigáció** egy egész mappát egyetlen szabállyal, és miért biztonságosabb ez, mint képernyőnként védeni.
- Mikor elég egy függvénynek a **hívó jogaival** futnia, és miért jobb ez a `SECURITY DEFINER`-nél, ha nincs rá szükség.
- Hogyan ad egy szerveroldali függvény **érthető hibát** (`forbidden`, HTTP 403), és hogyan lesz ebből az appban magyar hibaüzenet.
- Hogyan működik a **kurzoros lapozás** és a „végtelen” lista (`useInfiniteQuery`).
- Mi az a **„fail open”**: ha egy kényelmi funkció (a karbantartás) adata nem jön meg, az app nem akad el.
- Hogyan lehet **időt „pörgetni” egy tesztben** (Jest álóra), hogy a félpercenkénti ellenőrzést ne kelljen kivárni.
- Hogyan lehet egy új migrációt a helyi adatok elvesztése nélkül lefuttatni (`db push` a `db reset` helyett).

---

## ➡️ Következő feladat előnézete: 9b. `feature/admin-hosts`

Jön a dashboard **„Hostok”** szekciója, ugyanerre a vázra:

- **a hostok listája:** név, e-mail-cím, aktív-e, és be van-e már állítva a 2FA-ja;
- **új host létrehozása** e-mail-címmel, kezdő jelszóval és névvel. Ehhez kell az első **Edge Function** (`admin.createUser`): ez az egyetlen művelet, amihez a Supabase titkos kulcsa kell, ezért nem futhat az appban. Új eszköz is jön (Deno), a telepítését lépésről lépésre leírjuk;
- **a 2FA visszaállítása** (ha egy host elveszti a telefonját), **letiltás és újraaktiválás**;
- minden művelet a **Naplóban**, a módosító nevével.

> Szólj, ha végeztél (vagy elakadtál), és jöhet a 9b. feladat!
