# 6. feladat – Adatbázis: profilok, jogosultságok, biztonsági alap (`feature/database-schema`)

|                       |                                |
| --------------------- | ------------------------------ |
| **Git ág**            | `feature/database-schema`      |
| **Előző feladat**     | 5. `feature/supabase-setup` ✅ |
| **Következő feladat** | 7. `feature/auth-anonymous`    |
| **Becsült idő**       | 5–6 óra                        |
| **Nehézség**          | ⭐⭐⭐⭐☆ (új nyelv: SQL)      |

---

## 1. Cél és miért

Az adatbázis megkapja az **első tábláit és a biztonsági alapját**. Új képernyő ebben a feladatban nincs: a szerveroldalt építjük meg, amire a 7. feladattól minden funkció épül.

A feladat végére:

- ✅ minden felhasználónak (az anonimnak is) **magától létrejön a profilja**, benne a **szerepkörével**: anonim, host vagy admin;
- ✅ **egyetlen admin** lehet: a másodikat maga az adatbázis utasítja el;
- ✅ a felhasználónév szabályait (3–24 karakter, egyedi, nem foglalt) **a szerver ellenőrzi**, és érthető hibakódot ad;
- ✅ van egy **egysoros beállítástábla** (`app_settings`), amit csak az admin módosíthat, és csak **2FA-val**;
- ✅ minden admin-módosítás **automatikusan bekerül a naplóba** (`audit_log`), és a naplót senki nem írhatja át;
- ✅ a jogok **alapból zárva** vannak: az app csak azt éri el, amit kifejezetten megengedtünk;
- ✅ **50 automatikus teszt** (pgTAP) ellenőrzi, ki mit láthat és módosíthat, és ezek **minden Pull Requestnél lefutnak** a GitHubon;
- ✅ a felhős `aura-dev` projekt ugyanezt a szerkezetet kapja, és az app TypeScript típusai ismerik az új táblákat.

**Miért most?** Innentől minden funkció adatot olvas és ír. A biztonsági mintát (zárt alapállás, GRANT + RLS, tesztek) most egyszer, gondosan rakjuk le. A későbbi feladatok új táblái ugyanezt a mintát követik, és az itt megírt alapteszt őket is ellenőrzi.

> 💬 **A meghozott döntések** (az [ARCHITECTURE.md](../ARCHITECTURE.md)-be is bekerültek):
>
> - **A 6. feladat csak a biztonsági alap.** A beszélgetések és az üzenetek táblái a 10–11., a képek és videók tárolójának (Storage) szabályai a 13. feladatba kerültek, a saját tesztjeikkel. Így minden feature a saját tábláit hozza, és ez a feladat kezelhető méretű marad.
> - **A szerepkör az adatbázisban él** (`profiles.role`). Az összevetés a [3. fejezetben](#hol-éljen-a-szerepkör-a-három-lehetőség) van.
> - **Az adatbázis csak migrációval változik**, és minden változáshoz **pgTAP teszt** tartozik, ami a CI-ban is lefut.
> - **Zárt alapállás:** minden tábla „nulláról” indul, és csak célzott jogot kap. Függvényt alapból senki nem futtathat.

---

## 2. Előfeltételek

- Az **5. feladat kész**, és be van olvasztva a `main`-be.
- `npm run validate` a `main` ágon zöld: **`Tests: 106 passed`** (19 tesztfájl).
- A **Docker Desktop** fut, és a helyi Supabase elindul: `npm run supabase:start`.
- A felhős `aura-dev` projekt össze van kötve a CLI-vel (5. feladat), és az **adatbázis jelszava** a jelszókezelődben van (a feltöltésnél kérheti).

Új npm csomag nincs. Új eszköz a **pgTAP tesztfuttató**: az első `npx supabase test db` magától letölti (egy kis Docker image, egyszer).

> 💡 Ebben a feladatban **SQL**-t írsz, az adatbázis nyelvét. Nem kell fejből tudnod: a fájlok teljes tartalma az [5. fejezetben](#5-fájlok-részletezése) van, megjegyzésekkel és magyarázattal. A VS Code az `.sql` fájlokat bővítmény nélkül is színezi.

---

## 3. Háttértudás (röviden)

| Fogalom                        | Magyarázat                                                                                                                                                                                       |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Migráció**                   | Időbélyeggel elnevezett SQL fájl a `supabase/migrations/` mappában. Az adatbázis szerkezete ezekből épül fel, sorban. A git ugyanúgy követi őket, mint a kódot                                   |
| **`npx supabase db reset`**    | A helyi adatbázist eldobja, és az összes migrációból újraépíti. Fejlesztés közben ezzel próbálod ki a migrációt. ⚠️ A helyi adatok elvesznek                                                     |
| **Séma (`public`, `private`)** | „Mappa” az adatbázison belül. A `public` sémát az app eléri (Data API), a `private`-ot nem: ide kerülnek a belső segédfüggvények                                                                 |
| **Postgres szerepkör**         | Minden kérés egy szerepkörrel fut. `anon`: bejelentkezés nélkül. `authenticated`: bejelentkezve, **az anonim felhasználónk is**. `postgres`: te, a Studióban és a migrációkban                   |
| **App szerepkör**              | A mi szerepkörünk a `profiles.role` oszlopban: `anonymous`, `host` vagy `admin`. Nem azonos a Postgres szerepköreivel                                                                            |
| **GRANT**                      | Jog egy táblához, oszlophoz vagy függvényhez. Ez az **első kapu**: ha nincs, a kérés hibával áll meg (`permission denied`)                                                                       |
| **RLS, policy**                | Sorszintű szabály. Ez a **második kapu**: eldönti, melyik sorokat láthatja vagy módosíthatja a felhasználó. A tiltott sor számára egyszerűen „nem létezik”                                       |
| **Trigger**                    | Függvény, amit az adatbázis magától lefuttat egy esemény után (pl. új felhasználó → profil létrehozása)                                                                                          |
| **RPC**                        | Szerverfüggvény, amit az app név szerint hív meg: `supabase.rpc('update_display_name', { new_name })`                                                                                            |
| **SECURITY DEFINER**           | A függvény a létrehozója (`postgres`) jogaival fut, nem a hívóéval. Hasznos, de veszélyes, ezért mindig maga ellenőriz, és rögzített `search_path`-szal fut                                      |
| **`search_path`**              | Ahol a Postgres a séma nélkül írt neveket keresi. A függvényeinkben üres (`''`), ezért mindent teljes névvel írunk: `public.profiles`                                                            |
| **Token: `sub`, `aal`**        | A bejelentkezés digitális belépőjegye (JWT). A `sub` a felhasználó azonosítója (SQL-ben: `auth.uid()`). Az `aal` a belépés erőssége: `aal1` jelszó vagy anonim, `aal2` jelszó + 2FA (8. feladat) |
| **pgTAP**                      | Tesztkeretrendszer Postgreshez. A tesztek SQL fájlok a `supabase/tests/database/` mappában. Futtatás: `npx supabase test db`                                                                     |
| **Tranzakció, rollback**       | Minden teszt egy tranzakcióban fut, és a végén a `rollback` mindent visszavon. A tesztek így nem hagynak nyomot az adatbázisban                                                                  |
| **`citext`**                   | Kis- és nagybetűt nem megkülönböztető szöveg: a „Bagoly” és a „bagoly” ugyanaz. A felhasználónevekhez kell                                                                                       |
| **enum**                       | Rögzített értéklista mint típus. Pl. `user_role`: `anonymous`, `host`, `admin`                                                                                                                   |

### Hogyan áll össze?

**Egy kérés útja.** Az app minden kérését két kapu ellenőrzi:

```mermaid
flowchart LR
  APP["App<br/>(nyilvános kulcs + munkamenet)"] -->|"from('profiles')"| G{"1. kapu: GRANT<br/>van joga a táblához?"}
  G -- nem --> ERR["Hiba:<br/>permission denied"]
  G -- igen --> R{"2. kapu: RLS<br/>melyik sorokhoz?"}
  R --> OK["Csak a megengedett sorok<br/>(a többi „nem létezik”)"]
  APP -->|"rpc('update_display_name')"| FN["Szerverfüggvény<br/>saját ellenőrzéssel"]
  FN --> DB[("profiles")]
```

**A négy új tábla:**

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "a trigger hozza létre"
  AUTH_USERS {
    uuid id PK "az Auth szolgáltatás táblája"
  }
  PROFILES {
    uuid id PK
    user_role role "anonymous / host / admin"
    citext display_name UK "üres az onboardingig"
    bool is_active
  }
  RESERVED_NAMES {
    citext name PK "pl. admin, aura"
  }
  APP_SETTINGS {
    bool id PK "mindig true: egyetlen sor"
    bool maintenance_mode
  }
  AUDIT_LOG {
    bigint id PK
    uuid actor_id "ki módosított"
    text table_name
    jsonb old_data
    jsonb new_data
  }
```

- **`profiles`**: minden felhasználónak egy sor. A trigger hozza létre, amikor az Auth szolgáltatás új felhasználót vesz fel.
- **`reserved_names`**: foglalt nevek. Az app nem látja, csak a névváltoztató függvény olvassa.
- **`app_settings`**: az admin beállításai, egyetlen sorban. Most egy oszlopa van (`maintenance_mode`), a többit a feature-ök hozzák (pl. 9., 25., 27. feladat).
- **`audit_log`**: az admin-módosítások naplója. Csak triggerek írják.

### Ki mit láthat és módosíthat?

| Művelet                                      | Anonim | Host | Admin 2FA nélkül |  Admin 2FA-val  | Bejelentkezés nélkül |
| -------------------------------------------- | :----: | :--: | :--------------: | :-------------: | :------------------: |
| Saját profil olvasása                        |   ✅   |  ✅  |        ✅        |       ✅        |          ❌          |
| Aktív hostok profilja (hostlista)            |   ✅   |  ✅  |        ✅        |       ✅        |          ❌          |
| Más anonim vagy letiltott host profilja      |   ❌   |  ❌  |        ❌        |       ✅        |          ❌          |
| Saját név módosítása (`update_display_name`) |   ✅   |  ✅  |        ✅        |       ✅        |          ❌          |
| Szerepkör módosítása                         |   ❌   |  ❌  |        ❌        | ❌ (9. feladat) |          ❌          |
| Beállítások olvasása                         |   ✅   |  ✅  |        ✅        |       ✅        |          ❌          |
| Beállítások módosítása                       |   ❌   |  ❌  |        ❌        |       ✅        |          ❌          |
| Napló olvasása                               |   ❌   |  ❌  |        ❌        |       ✅        |          ❌          |
| Napló írása vagy törlése                     |   ❌   |  ❌  |        ❌        |       ❌        |          ❌          |
| Foglalt nevek listája                        |   ❌   |  ❌  |        ❌        | ❌ (9. feladat) |          ❌          |

A pgTAP tesztek pontosan ezt a táblázatot ellenőrzik. A host a 10–11. feladattól a vele beszélgető anonimokat is látja majd. A szerepkörök kiosztása és a foglalt nevek kezelése a 9. feladatban (admin dashboard) jön.

### Hol éljen a szerepkör? (a három lehetőség)

|                     | A) A felhasználó metaadataiban                                                  | **B) A `profiles` táblában ✅**                  | C) Saját mező a tokenben (Auth Hook)                |
| ------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------ | --------------------------------------------------- |
| Ki írhatja?         | **A felhasználó maga is** (`updateUser({ data })`): bárki adminná tehetné magát | Csak a szerver (trigger, szerverfüggvény, admin) | Csak a szerver                                      |
| Letiltás, kinevezés | –                                                                               | Azonnal él                                       | Csak a token lejártakor (legfeljebb 1 óra múlva)    |
| Munka               | Kevés, de veszélyes                                                             | Egy tábla és egy segédfüggvény                   | Auth Hook, beállítás, külön tesztek                 |
| Sebesség            | –                                                                               | Kérésenként egy gyors, gyorsítótárazott keresés  | A leggyorsabb                                       |
| Mikor jó?           | Jogosultsághoz soha                                                             | **Most** és még sokáig                           | Ha egyszer a sebesség számít (sok ezer felhasználó) |

### Hat tudnivaló, ami nem magától értetődő

**1. Az anonim felhasználónk a Postgresben `authenticated`.** A Supabase anonim belépése valódi munkamenetet ad, ezért a kérései az `authenticated` szerepkörrel futnak, ugyanúgy, mint egy hosté. A Postgres `anon` szerepköre a **bejelentkezés nélküli** kérés (csak a nyilvános kulccsal). Ezért minden jogot csak az `authenticated` kap, az `anon` semmit. És ezért nevezzük a mi szerepkörünket `anonymous`-nak, nem `anon`-nak: hogy ne keveredjen a kettő.

**2. Két kapu van, és másképp „szólnak”.** Ha nincs GRANT, a kérés **hibával** áll meg (`permission denied`, kód: `42501`). Ha a GRANT megvan, de az RLS nem engedi, **nincs hiba**: a lekérdezés üres listát ad, a módosítás 0 sort érint. Ezért a tesztek mindkettőt nézik: a hibát `throws_ok`-kal, az üres eredményt `is_empty`-vel.

**3. A hibaüzenet „tippje” csapda lehet.** Ha bejelentkezés nélkül kérdezed le a profilokat, a válasz ezt javasolja: _„Grant the required privileges to the current role with: GRANT SELECT ON public.profiles TO anon;”_. **Ezt soha ne futtasd!** Itt a hiba a jó hír: azt jelenti, hogy a védelem működik. A megoldás a bejelentkezés (7. feladat), nem a jog kiterjesztése.

**4. Üres `search_path` mellett mindent teljes névvel írunk.** A `SECURITY DEFINER` függvényekben `set search_path = ''` áll, így egy máshol létrehozott, azonos nevű objektum nem „térítheti el” őket. Ennek ára, hogy minden táblát és típust a sémájával együtt írunk (`public.profiles`, `extensions.citext`). Egy alattomos következmény: a `citext` saját, kisbetű-érzéketlen `=` jele ilyenkor nem érvényesül. Ezt a tesztek fogták meg a feladat előkészítésekor (az „ADMIN” név átcsúszott a foglalt nevek szűrőjén), ezért ott kisbetűsítve hasonlítunk (`lower(…)`). Jó példa arra, miért írunk teszteket.

**5. A már feltöltött migráció „kőbe van vésve”.** Amíg csak helyben futott, nyugodtan javíthatod, utána `npx supabase db reset`. Ha viszont már a felhőben is van (`db push`), **soha ne módosítsd**: a felhő nem futtatja le újra, és a két adatbázis eltérne egymástól. Ilyenkor új migrációt írsz. Ezért csak a beolvasztás után, a `main` ágról töltünk fel.

**6. A tesztek nem hagynak nyomot.** Minden tesztfájl `begin;`-nel kezdődik és `rollback;`-kel végződik, így a tesztfelhasználók és a módosítások a végén eltűnnek. A tesztfelhasználók azonosítója `00000000-0000-0000-0000-…` kezdetű: ilyet valódi felhasználó soha nem kap, ezért a lekérdezésekben könnyű rájuk szűrni.

---

## 4. Lépésről lépésre

> 💡 Minden parancsot a **VS Code termináljában** futtass, az `Aura` mappában. A fájlok teljes tartalma az [5. fejezetben](#5-fájlok-részletezése) van. Mindig **másold be az egészet**, ne gépeld újra.

> **Egy migráció menete** (a 3–5. lépés mindig így megy):
>
> 1. `npx supabase migration new <név>`: új, üres fájl a `supabase/migrations/` mappában.
> 2. Másold bele a tartalmat az 5. fejezetből, és mentsd.
> 3. `npx supabase db reset`: a helyi adatbázis újraépül az összes migrációból.
> 4. Hozd létre a hozzá tartozó tesztfájlt, és futtasd: `npx supabase test db`.
> 5. Commit.

### 1. lépés – Új ág és a feladatleírás

```powershell
git switch main
git pull
git switch -c feature/database-schema
git add docs
git commit -m "docs: add task 06 database schema and record schema decisions"
```

Az első commit ezt a feladatleírást és az `ARCHITECTURE.md` változásait menti: két új döntés, a szerepkör és a beállítások szabályai az adatmodellben, a biztonsági fejezet kiegészítése, az ütemterv módosítása (6., 10., 11. és 13. feladat), két új kockázat és öt új szó a szójegyzékben.

### 2. lépés – Az első teszt: a biztonsági alapszabályok

1. A Docker Desktop fusson (_Engine running_), és indítsd el a helyi Supabase-t:

   ```powershell
   npm run supabase:start
   ```

   Ha már fut, ezt jelzi, és nem csinál semmit.

2. Hozd létre a `supabase/tests/database/00_security_baseline.test.sql` fájlt ([5. fejezet](#supabasetestsdatabase00_security_baselinetestsql)). A VS Code-ban: bal oldalt jobb klikk a `supabase` mappán → **New File…** → írd be: `tests/database/00_security_baseline.test.sql`. A két mappát a VS Code magától létrehozza.

3. Futtasd a teszteket:

   ```powershell
   npx supabase test db
   ```

   Ha a tesztfuttató még nincs a gépeden, a Docker előbb letölti (`Pulling …` sorok). A vége:

   ```text
   Target: local stack (127.0.0.1:54322)
   …/supabase/tests/database/00_security_baseline.test.sql .. ok
   All tests successful.
   Files=1, Tests=4, …
   Result: PASS
   ```

**Mit ellenőriz ez a teszt?** Négy alapszabályt, minden táblára és függvényre: be van-e kapcsolva az RLS, nincs-e joga a bejelentkezés nélküli kérésnek, és rendben vannak-e a függvények. Most még nincs egy saját táblánk sem, ezért „üresen” zöld. Az értéke a jövőben jön: minden új tábla és függvény automatikusan átmegy ezen a szűrőn, a 31. feladatig.

```powershell
git add supabase/tests
git commit -m "test: add database security baseline checks"
```

### 3. lépés – Profilok és szerepkörök

```powershell
npx supabase migration new profiles
```

A válasz: `Created new migration at supabase\migrations\20261205083012_profiles.sql`. Az időbélyeg a pillanatnyi idő (UTC), nálad más lesz. Ez így rendben van, a doksiban `<időbélyeg>` jelöli.

Nyisd meg a fájlt (üres), másold bele a [`<időbélyeg>_profiles.sql`](#supabasemigrationsidőbélyeg_profilessql) tartalmát, és mentsd. Utána:

```powershell
npx supabase db reset
```

Elvárt kimenet (a közepe kicsit eltérhet):

```text
Resetting local database...
Recreating database...
Initialising schema...
Seeding globals from roles.sql...
Applying migration 20261205083012_profiles.sql...
▲  no files matched pattern: supabase/seed.sql
Restarting containers...
Finished supabase db reset on branch main.
```

A `seed.sql`-re vonatkozó figyelmeztetés rendben van: kezdőadatot (seed) nem használunk. Az újraindítás alatt pár másodpercig a Studio sem érhető el.

**Nézd meg a Studióban** (`http://127.0.0.1:54323`):

- **Table Editor** → `profiles`: üres tábla, ezekkel az oszlopokkal: `id`, `role`, `display_name`, `is_active`, `created_at`, `updated_at`.
- **Próbáld ki az „egyetlen admin” szabályt.** Az **SQL Editorban** futtasd le egyenként (beírod, majd _Run_) ezt a három utasítást:

  ```sql
  insert into auth.users (id) values (gen_random_uuid()), (gen_random_uuid());
  ```

  ```sql
  select id, role, display_name from public.profiles;
  ```

  Két profil jelenik meg, mindkettő `anonymous`: a trigger hozta létre őket.

  ```sql
  update public.profiles set role = 'admin';
  ```

  Hiba: _duplicate key value violates unique constraint "profiles_single_admin"_. Mindkét profilt adminná tenné, de az adatbázis nem engedi.

> **Miért látod mindkét profilt, ha be van kapcsolva az RLS?** Az SQL Editor a `postgres` szerepkörrel fut, ami megkerüli az RLS-t. Az app ezt a szerepkört soha nem kapja meg. A két próbafelhasználót a következő `db reset` eltünteti.

Hozd létre a tesztet: `supabase/tests/database/01_profiles.test.sql` ([5. fejezet](#supabasetestsdatabase01_profilestestsql)), majd:

```powershell
npx supabase test db
```

Elvárt: `All tests successful.`, **`Files=2, Tests=15`**, `Result: PASS`.

```powershell
git add supabase
git commit -m "feat: add profiles with roles and single admin rule"
```

### 4. lépés – Foglalt nevek és névváltoztatás

```powershell
npx supabase migration new display_names
```

Másold bele a [`<időbélyeg>_display_names.sql`](#supabasemigrationsidőbélyeg_display_namessql) tartalmát, mentsd, majd:

```powershell
npx supabase db reset
```

A kimenetben most már két `Applying migration …` sor van. Hozd létre a tesztet: `supabase/tests/database/02_display_names.test.sql` ([5. fejezet](#supabasetestsdatabase02_display_namestestsql)), majd:

```powershell
npx supabase test db
```

Elvárt: **`Files=3, Tests=35`**, `Result: PASS`.

```powershell
git add supabase
git commit -m "feat: add reserved names and display name rpc"
```

### 5. lépés – Beállítások és admin-napló

```powershell
npx supabase migration new app_settings_and_audit_log
```

Másold bele a [`<időbélyeg>_app_settings_and_audit_log.sql`](#supabasemigrationsidőbélyeg_app_settings_and_audit_logsql) tartalmát, mentsd, majd:

```powershell
npx supabase db reset
```

Hozd létre a tesztet: `supabase/tests/database/03_app_settings_audit_log.test.sql` ([5. fejezet](#supabasetestsdatabase03_app_settings_audit_logtestsql)), majd:

```powershell
npx supabase test db
```

Elvárt kimenet:

```text
…/supabase/tests/database/00_security_baseline.test.sql ....... ok
…/supabase/tests/database/01_profiles.test.sql ................ ok
…/supabase/tests/database/02_display_names.test.sql ........... ok
…/supabase/tests/database/03_app_settings_audit_log.test.sql .. ok
All tests successful.
Files=4, Tests=50, …
Result: PASS
```

**Biztonsági ellenőrzés.** A Supabase CLI a gyakori biztonsági és teljesítményhibákat is megkeresi:

```powershell
npx supabase issues --severity warning
```

Elvárt: `No issues match --severity warning.` Alatta a `health: unavailable` sor rendben van: ez az ellenőrzés csak a felhős projekten fut.

> Kapcsoló nélkül (`npx supabase issues`) két „info” szintű jelzést látsz. Mindkettő várt: a `reserved_names` táblának szándékosan nincs szabálya (az app ne érje el), és az `audit_log` indexét még senki nem használta.

A Studióban (**Table Editor**): `app_settings`: 1 sor (`maintenance_mode` = `false`), `reserved_names`: 16 sor, `audit_log`: üres.

```powershell
git add supabase
git commit -m "feat: add app settings and audit log"
```

### 6. lépés – Az app típusainak frissítése

```powershell
npm run db:types
```

A CLI ezt is kiírhatja: _Generated TypeScript is unformatted. Format it with: npx oxfmt …_. Ezzel nem kell foglalkozni: a szkriptünk utána Prettierrel megformázza a fájlt.

A `src/infrastructure/supabase/database.types.ts`-ben most már ott a négy tábla, a `update_display_name` függvény és a `user_role` típus ([5. fejezet](#srcinfrastructuresupabasedatabasetypests-generált)).

```powershell
npm run typecheck
npm test
```

Elvárt: a `typecheck` hiba nélkül lefut, és **`Tests: 106 passed`** (19 tesztfájl). Az app kódja nem változott, ezért ugyanannyi, mint eddig.

```powershell
git add src/infrastructure/supabase/database.types.ts
git commit -m "chore: regenerate database types"
```

### 7. lépés – Adatbázis-tesztek a CI-ban

Cseréld le a `.github/workflows/ci.yml` tartalmát ([5. fejezet](#githubworkflowsciyml)). Egy új feladat (job) kerül bele, `database` néven. A meglévő `validate` mellett, vele párhuzamosan fut: a GitHub gépén elindít egy üres helyi adatbázist, ráfuttatja a migrációkat, majd a pgTAP teszteket.

```powershell
git add .github/workflows/ci.yml
git commit -m "ci: run database tests on every pull request"
```

> Így egy Pull Request nem olvasztható be úgy, hogy közben egy jogosultsági szabály elromlott. Ez a 7. feladattól minden új táblát véd.

### 8. lépés – A mappa leírása

Hozd létre a `supabase/README.md` fájlt ([5. fejezet](#supabasereadmemd)). Benne van egy **ellenőrzőlista új táblához**: a későbbi feladatokban ezt követjük.

```powershell
git add supabase/README.md
git commit -m "docs: describe supabase folder and new table checklist"
```

### 9. lépés – Végső ellenőrzés és beolvasztás

```powershell
npm run validate
npx supabase test db
```

**Mindkettőnek zöldnek kell lennie:** `Tests: 106 passed` (19 tesztfájl), illetve `Files=4, Tests=50`, `Result: PASS`. Utána nézd végig a [Definition of Done](#6-ellenőrzés--definition-of-done) listát.

Feltöltés és Pull Request:

```powershell
git push -u origin feature/database-schema
```

1. A GitHubon nyiss egy **Pull Requestet** (`feature/database-schema` → `main`).
2. Várd meg, amíg **mindkét** ellenőrzés zöld lesz: `validate` és `database`. A `database` 2–4 percig tart, mert a GitHub gépe először letölti a Postgrest.
3. Kattints a _Merge pull request_ gombra.

Utána helyben:

```powershell
git switch main
git pull
git branch -d feature/database-schema
```

### 10. lépés – Feltöltés a felhős projektbe

Most, hogy a migrációk a `main`-ben vannak, feltöltjük őket a felhős `aura-dev` projektbe. Előbb csak megnézzük, mi menne fel (`--dry-run`: próbafutás, nem változtat semmit):

```powershell
npx supabase db push --remote --dry-run
```

Ha kéri, add meg az adatbázis jelszavát a jelszókezelődből (gépelés közben nem látszik). Elvárt:

```text
DRY RUN: migrations will *not* be pushed to the database.
Would push these migrations:
 • 20261205083012_profiles.sql
 • 20261205090544_display_names.sql
 • 20261205093310_app_settings_and_audit_log.sql
Finished supabase db push.
```

Ha pontosan ez a három fájl szerepel, jöhet az éles feltöltés:

```powershell
npx supabase db push --remote
```

A CLI megerősítést kér (pl. _Do you want to push these migrations…? [Y/n]_): írd be, hogy `Y`, majd Enter. A végén: `Finished supabase db push.` Ellenőrzés:

```powershell
npx supabase migration list --remote
```

A táblázatban mindhárom időbélyeg ott van a _Local_ és a _Remote_ oszlopban is. Végül a Supabase Dashboardon (**Table Editor**) is ott a négy tábla: az `app_settings`-ben 1, a `reserved_names`-ben 16 sor.

> ⚠️ **A teszteket soha ne futtasd a felhős adatbázison** (`npx supabase test db --remote`). Helyben és a CI-ban futnak. A felhőbe pedig mindig csak a `main` ágról tölts fel.

Ebben a lépésben nincs commit.

---

## 5. Fájlok részletezése

### A projekt szerkezete a feladat végén

Csak az új (🆕) és a módosított (✏️) fájlok:

```text
Aura/
├── .github/workflows/ci.yml                             ✏️ (új job: database)
├── docs/
│   ├── ARCHITECTURE.md                                  ✏️ (döntések, ütemterv, kockázatok)
│   └── tasks/06-database-schema.md                      🆕 (ez a fájl)
├── src/infrastructure/supabase/
│   └── database.types.ts                                ✏️ (generált: npm run db:types)
└── supabase/
    ├── README.md                                        🆕
    ├── migrations/
    │   ├── <időbélyeg>_profiles.sql                     🆕
    │   ├── <időbélyeg>_display_names.sql                🆕
    │   └── <időbélyeg>_app_settings_and_audit_log.sql   🆕
    └── tests/database/
        ├── 00_security_baseline.test.sql                🆕
        ├── 01_profiles.test.sql                         🆕
        ├── 02_display_names.test.sql                    🆕
        └── 03_app_settings_audit_log.test.sql           🆕
```

### Hogyan olvasd az SQL-t?

| Amit látsz                             | Jelentése                                                                                                                          |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `-- szöveg`                            | Megjegyzés, az adatbázis nem futtatja                                                                                              |
| `;`                                    | Egy utasítás vége                                                                                                                  |
| `create table …`, `create function …`  | Tábla, illetve függvény létrehozása                                                                                                |
| `$$ … $$`                              | Hosszabb szöveg határai. A függvények törzse és a tesztekben a lefuttatandó SQL ilyen                                              |
| `(select auth.uid())`                  | A bejelentkezett felhasználó azonosítója. A `select` és a zárójel miatt a Postgres kérésenként csak egyszer számolja ki (gyorsabb) |
| `public.profiles`, `extensions.citext` | Séma + név: melyik „mappában” van az objektum                                                                                      |
| `'szöveg'`                             | Szöveg (egyszeres idézőjel). Ha egy `$$`-on belül kell, akkor is `'…'`                                                             |

---

### `supabase/tests/database/00_security_baseline.test.sql`

```sql
-- =============================================================================
-- Biztonsági alapszabályok – MINDEN táblára és függvényre érvényesek.
--
-- Ez a teszt a későbbi feladatok új tábláit és függvényeit is automatikusan
-- ellenőrzi: ha valahol elfelejted az RLS-t vagy a jogok lezárását, itt bukik el.
-- =============================================================================
begin;

select plan(4);

-- 1. Minden táblán be van kapcsolva az RLS (sorszintű jogosultság)
select is_empty(
  $$
    select c.relname
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind in ('r', 'p')
      and not c.relrowsecurity
  $$,
  'Minden public táblán be van kapcsolva az RLS'
);

-- 2. A bejelentkezés nélküli kérés ("anon" szerepkör) egyetlen táblához sem fér hozzá
select is_empty(
  $$
    select c.relname
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind in ('r', 'p', 'v', 'm', 'f')
      and (
        has_table_privilege('anon', c.oid, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
        or has_any_column_privilege('anon', c.oid, 'SELECT, INSERT, UPDATE, REFERENCES')
      )
  $$,
  'Az anon szerepkörnek egyetlen public táblához sincs joga'
);

-- 3. Az "anon" szerepkör egyetlen saját függvényünket sem futtathatja
select is_empty(
  $$
    select p.oid::regprocedure::text
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private')
      and has_function_privilege('anon', p.oid, 'EXECUTE')
      -- a bővítmények (extension) saját függvényei nem a mieink
      and not exists (
        select 1 from pg_depend d
        where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e'
      )
  $$,
  'Az anon szerepkör egyetlen public/private függvényt sem futtathat'
);

-- 4. Minden SECURITY DEFINER függvénynek rögzített a search_path-ja
--    (különben egy azonos nevű, máshol létrehozott objektum „eltéríthetné”)
select is_empty(
  $$
    select p.oid::regprocedure::text
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private')
      and p.prosecdef
      and not exists (
        select 1 from unnest(coalesce(p.proconfig, '{}')) as setting
        where setting like 'search\_path=%'
      )
  $$,
  'Minden SECURITY DEFINER függvénynek rögzített a search_path-ja'
);

select * from finish();

rollback;
```

> A `pg_class` (táblák) és a `pg_proc` (függvények) a Postgres saját nyilvántartása: ezekből kérdezzük le, melyik táblán nincs RLS, vagy melyik függvényt futtathatja az `anon`. Az `is_empty` akkor zöld, ha a lekérdezés **egyetlen sort sem** ad vissza. Ha valami elbukik, a hibaüzenet kiírja a hibás tábla vagy függvény nevét.

---

### `supabase/migrations/<időbélyeg>_profiles.sql`

A `npx supabase migration new profiles` által létrehozott fájlba ([3. lépés](#3-lépés--profilok-és-szerepkörök)):

```sql
-- =============================================================================
-- Profilok és szerepkörök (6. feladat)
--
-- Minden felhasználónak (az anonimnak is) egy profilja van. A szerepkör
-- (anonim / host / admin) itt, az adatbázisban él: a felhasználó nem tudja
-- átírni, és minden jogosultsági szabály ebből dolgozik.
-- =============================================================================

-- Új függvényt alapból senki ne futtathasson. A Postgres magától mindenkinek
-- (PUBLIC) megengedné, a bejelentkezés nélküli látogatónak is. Így minden
-- függvényhez kifejezett GRANT kell, és egy elfelejtett GRANT hibát okoz,
-- nem biztonsági rést.
alter default privileges for role postgres revoke execute on functions from public;

-- Belső séma a segédfüggvényeknek. Az API csak a "public" sémát teszi elérhetővé,
-- ezért az app ezeket nem hívhatja közvetlenül, az RLS szabályok viszont igen.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- Kis- és nagybetűt nem megkülönböztető szöveg (a felhasználónevekhez)
create extension if not exists citext with schema extensions;


-- -----------------------------------------------------------------------------
-- Szerepkörök
-- Az 'anonymous' az app anonim felhasználója. NEM azonos a Postgres "anon"
-- szerepkörével (az a bejelentkezés nélküli kérés)!
-- -----------------------------------------------------------------------------
create type public.user_role as enum ('anonymous', 'host', 'admin');


-- -----------------------------------------------------------------------------
-- Profilok
-- -----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'anonymous',
  -- Üres, amíg a felhasználó nem választ nevet (7. feladat: onboarding)
  display_name extensions.citext unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- 3–24 karakter: betű (ékezetes is), szám, szóköz, pont, kötőjel, aláhúzás.
  -- Betűvel vagy számmal kezdődik és végződik, és nincs benne dupla szóköz.
  constraint profiles_display_name_format check (
    display_name is null
    or (
      display_name::text ~ '^[[:alnum:]][[:alnum:] ._-]{1,22}[[:alnum:]]$'
      and display_name::text !~ '  '
    )
  )
);

comment on table public.profiles is 'Felhasználói profilok: szerepkör és megjelenített név';

-- „Egyetlen admin” szabály: legfeljebb EGY sor lehet, ahol role = 'admin'
create unique index profiles_single_admin on public.profiles (role) where role = 'admin';


-- -----------------------------------------------------------------------------
-- Az updated_at mező automatikus frissítése minden módosításkor
-- -----------------------------------------------------------------------------
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();


-- -----------------------------------------------------------------------------
-- Profil létrehozása minden új felhasználóhoz
--
-- Az Auth szolgáltatás írja az auth.users táblát, ez a trigger ugyanabban a
-- lépésben létrehozza a profilt. Szándékosan egyszerű: ha hibázna, senki nem
-- tudna belépni. A szerepkör mindig 'anonymous', hostot csak az admin nevez ki.
-- -----------------------------------------------------------------------------
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- A trigger előtt létrejött felhasználóknak is legyen profiljuk
insert into public.profiles (id)
select id from auth.users
on conflict (id) do nothing;


-- -----------------------------------------------------------------------------
-- Segédfüggvények az RLS szabályokhoz
-- -----------------------------------------------------------------------------

-- Aktív admin-e a bejelentkezett felhasználó?
-- SECURITY DEFINER: a profilt az RLS megkerülésével olvassa. Enélkül a profiles
-- szabálya önmagát hívná (végtelen ciklus).
create function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
      and is_active
  );
$$;

-- Kétlépcsős azonosítással (2FA) lépett be? A token "aal" mezője:
-- aal1 = jelszó vagy anonim belépés, aal2 = jelszó + hitelesítő app kódja (8. feladat).
create function private.has_aal2()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2';
$$;

grant execute on function private.is_admin() to authenticated;
grant execute on function private.has_aal2() to authenticated;


-- -----------------------------------------------------------------------------
-- Jogosultságok: a tábla „nulláról” indul, és csak azt engedjük, ami kell
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;

revoke all on table public.profiles from anon, authenticated, service_role;

-- Csak olvasás. Írni a trigger és a szerveroldali függvények (RPC) tudnak.
grant select on table public.profiles to authenticated;

-- Ki kit láthat? Egyetlen szabályban, mert a külön szabályokat a Postgres mind
-- kiértékelné (lassabb). A későbbi feladatok ezt bővítik (alter policy).
create policy profiles_select
  on public.profiles for select
  to authenticated
  using (
    -- 1. mindenki a saját profilját
    id = (select auth.uid())
    -- 2. mindenki az aktív hostokat (és az admint, aki szintén host): ez lesz a hostlista
    or (role in ('host', 'admin') and is_active)
    -- 3. az admin, 2FA-val, mindenkit (dashboard, 9. feladat)
    or ((select private.is_admin()) and (select private.has_aal2()))
  );
```

**Ami magyarázatra szorul:**

- **`alter default privileges … revoke execute on functions from public`**: a Postgres minden új függvényt alapból mindenkinek futtathatóvá tenne, a bejelentkezés nélküli kérésnek is. Ez a sor megfordítja: innentől minden függvényhez kifejezett `grant execute` kell. Egy elfelejtett `grant` így hibát okoz (azonnal észreveszed), nem biztonsági rést.
- **`references auth.users (id) on delete cascade`**: ha egy fiókot törlünk, a profilja is törlődik (GDPR: törlési jog).
- **Az `on_auth_user_created` trigger** az Auth szolgáltatás táblájára (`auth.users`) kerül. A Supabase ezt a megoldást ajánlja a profilok létrehozására. A trigger szándékosan egyetlen sor: ha hibára futna, senki nem tudna belépni.
- **`insert … select id from auth.users on conflict do nothing`**: ha a trigger előtt már volt felhasználó (pl. a felhős projektben), neki is legyen profilja. Most valószínűleg nincs ilyen, de így biztos.
- **`private.is_admin()`** a profiles táblát olvassa. Ha nem `SECURITY DEFINER` lenne, a profiles RLS szabálya hívná őt, ő pedig újra a profiles-t olvasná: végtelen ciklus. Így a szabály egyszer, gyorsan lefut.
- **Egy közös SELECT szabály** (`profiles_select`) három feltétellel, `or`-ral összekötve. Külön szabályokkal is működne, de a Postgres azokat mind kiértékelné (az `issues` figyelmeztetne is rá).

---

### `supabase/tests/database/01_profiles.test.sql`

```sql
-- =============================================================================
-- Profilok: automatikus létrehozás, egyetlen admin, ki kit láthat
-- =============================================================================
begin;

select plan(11);

-- -----------------------------------------------------------------------------
-- Előkészítés. Minden a teszt tranzakciójában történik: a végén a rollback
-- mindent visszaállít, a helyi adataidhoz nem nyúl.
-- -----------------------------------------------------------------------------

-- Ha a helyi adatbázisban már van admin (a 8. feladattól lesz), ideiglenesen hosttá
-- tesszük, különben a teszt adminja nem jöhetne létre az „egyetlen admin” szabály miatt.
update public.profiles set role = 'host' where role = 'admin';

-- Tesztfelhasználók. Az azonosítójuk 00000000-0000-0000-0000-… kezdetű: ilyet
-- valódi felhasználó soha nem kap, ezért a lekérdezésekben könnyű rájuk szűrni.
-- A profiljukat a trigger hozza létre, ugyanúgy, mint egy valódi belépésnél.
insert into auth.users (id, is_anonymous) values
  ('00000000-0000-0000-0000-000000000001', true),  -- Anna (anonim)
  ('00000000-0000-0000-0000-000000000002', true),  -- Béla (anonim)
  ('00000000-0000-0000-0000-000000000003', false), -- Hanna (host)
  ('00000000-0000-0000-0000-000000000004', false), -- Henrik (letiltott host)
  ('00000000-0000-0000-0000-000000000005', false); -- Ádám (admin)

select is(
  (
    select count(*)::int
    from public.profiles
    where id::text like '00000000-0000-0000-0000-%'
      and role = 'anonymous'
  ),
  5,
  'Minden új felhasználónak létrejön a profilja, anonim szerepkörrel'
);

-- Szerepkörök kiosztása (most még kézzel; a 9. feladattól az admin dashboard teszi)
update public.profiles set role = 'host'
where id in ('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000004');

update public.profiles set is_active = false where id = '00000000-0000-0000-0000-000000000004';

update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-000000000005';

select throws_ok(
  $$ update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-000000000003' $$,
  '23505',
  'duplicate key value violates unique constraint "profiles_single_admin"',
  'Második admin nem hozható létre'
);

-- -----------------------------------------------------------------------------
-- Anna (anonim) szemével
-- -----------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}';

select results_eq(
  $$
    select id from public.profiles
    where id::text like '00000000-0000-0000-0000-%' -- csak a tesztfelhasználók
    order by id
  $$,
  $$
    values
      ('00000000-0000-0000-0000-000000000001'::uuid),
      ('00000000-0000-0000-0000-000000000003'::uuid),
      ('00000000-0000-0000-0000-000000000005'::uuid)
  $$,
  'Az anonim önmagát és az aktív hostokat látja, más anonimot és letiltott hostot nem'
);

select throws_ok(
  $$ update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-000000000001' $$,
  '42501',
  'permission denied for table profiles',
  'Az anonim nem írhatja át a saját szerepkörét'
);

select throws_ok(
  $$ insert into public.profiles (id) values ('00000000-0000-0000-0000-000000000002') $$,
  '42501',
  'permission denied for table profiles',
  'Profilt az app nem hozhat létre'
);

select throws_ok(
  $$ delete from public.profiles where id = '00000000-0000-0000-0000-000000000001' $$,
  '42501',
  'permission denied for table profiles',
  'Profilt az app nem törölhet'
);

-- -----------------------------------------------------------------------------
-- Hanna (host) szemével
-- -----------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal1"}';

select results_eq(
  $$
    select id from public.profiles
    where id::text like '00000000-0000-0000-0000-%' -- csak a tesztfelhasználók
    order by id
  $$,
  $$
    values
      ('00000000-0000-0000-0000-000000000003'::uuid),
      ('00000000-0000-0000-0000-000000000005'::uuid)
  $$,
  'A host önmagát és a többi aktív hostot látja, az anonimokat (még) nem'
);

-- -----------------------------------------------------------------------------
-- Ádám (admin) szemével: előbb 2FA nélkül (aal1), aztán 2FA-val (aal2)
-- -----------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal1"}';

select results_eq(
  $$
    select id from public.profiles
    where id::text like '00000000-0000-0000-0000-%' -- csak a tesztfelhasználók
    order by id
  $$,
  $$
    values
      ('00000000-0000-0000-0000-000000000003'::uuid),
      ('00000000-0000-0000-0000-000000000005'::uuid)
  $$,
  'Az admin 2FA nélkül csak annyit lát, mint egy host'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal2"}';

select results_eq(
  $$
    select id from public.profiles
    where id::text like '00000000-0000-0000-0000-%' -- csak a tesztfelhasználók
    order by id
  $$,
  $$
    values
      ('00000000-0000-0000-0000-000000000001'::uuid),
      ('00000000-0000-0000-0000-000000000002'::uuid),
      ('00000000-0000-0000-0000-000000000003'::uuid),
      ('00000000-0000-0000-0000-000000000004'::uuid),
      ('00000000-0000-0000-0000-000000000005'::uuid)
  $$,
  'Az admin 2FA-val minden profilt lát'
);

-- -----------------------------------------------------------------------------
-- Bejelentkezés nélkül (a Postgres "anon" szerepköre)
-- -----------------------------------------------------------------------------
set local role anon;

select throws_ok(
  $$ select * from public.profiles $$,
  '42501',
  'permission denied for table profiles',
  'Bejelentkezés nélkül a profilok nem olvashatók'
);

-- -----------------------------------------------------------------------------
-- Fiók törlése
-- -----------------------------------------------------------------------------
reset role;

delete from auth.users where id = '00000000-0000-0000-0000-000000000002';

select is_empty(
  $$ select id from public.profiles where id = '00000000-0000-0000-0000-000000000002' $$,
  'A fiók törlésével a profil is törlődik'
);

select * from finish();

rollback;
```

**A pgTAP függvényei, amiket használunk:**

| Függvény                               | Mikor zöld?                                                             |
| -------------------------------------- | ----------------------------------------------------------------------- |
| `plan(n)`                              | A fájl elején: ennyi tesztet várunk. Ha kevesebb fut le, a fájl elbukik |
| `is(kapott, várt, leírás)`             | Ha a két érték egyenlő                                                  |
| `results_eq(lekérdezés, várt, leírás)` | Ha a lekérdezés pontosan a várt sorokat adja, ugyanabban a sorrendben   |
| `is_empty(lekérdezés, leírás)`         | Ha a lekérdezés egyetlen sort sem ad                                    |
| `throws_ok(sql, kód, üzenet, leírás)`  | Ha az SQL pontosan ezzel a hibakóddal és üzenettel hibára fut           |
| `lives_ok(sql, leírás)`                | Ha az SQL hiba nélkül lefut                                             |
| `finish()`                             | A fájl végén: összesíti az eredményt                                    |

**A bejelentkezés szimulálása.** Az app kérései az `authenticated` szerepkörrel és egy tokennel érkeznek. A tesztben ugyanezt két sorral állítjuk be:

```sql
set local role authenticated;  -- innentől úgy futunk, mint az app
set local request.jwt.claims to '{"sub":"…","role":"authenticated","aal":"aal1"}';  -- a token tartalma
```

A `reset role;` visszavált `postgres`-re (pl. az előkészítéshez). A `set local` csak a tranzakció végéig él, a `rollback` után nyoma sincs.

---

### `supabase/migrations/<időbélyeg>_display_names.sql`

A `npx supabase migration new display_names` által létrehozott fájlba ([4. lépés](#4-lépés--foglalt-nevek-és-névváltoztatás)):

```sql
-- =============================================================================
-- Felhasználónevek: foglalt nevek és a névváltoztatás (6. feladat)
--
-- A nevet az app nem írhatja közvetlenül a profiles táblába. Erre egyetlen
-- szerveroldali függvény (RPC) van: public.update_display_name. Ez ellenőrzi a
-- formátumot, a foglalt neveket és az egyediséget, és érthető hibakódot ad.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Foglalt nevek (pl. „admin”): ezeket senki nem választhatja
-- -----------------------------------------------------------------------------
create table public.reserved_names (
  name extensions.citext primary key,
  created_at timestamptz not null default now()
);

comment on table public.reserved_names is 'Foglalt felhasználónevek (kis- és nagybetűtől függetlenül)';

alter table public.reserved_names enable row level security;

-- Nincs GRANT és nincs szabály: az app nem éri el közvetlenül. Csak az
-- update_display_name olvassa (és a 9. feladattól az admin dashboard kezeli).
revoke all on table public.reserved_names from anon, authenticated, service_role;

insert into public.reserved_names (name) values
  ('admin'),
  ('administrator'),
  ('adminisztrátor'),
  ('anonim'),
  ('anonym'),
  ('anonymous'),
  ('aura'),
  ('aura team'),
  ('host'),
  ('moderator'),
  ('moderátor'),
  ('root'),
  ('staff'),
  ('support'),
  ('system'),
  ('rendszer');


-- -----------------------------------------------------------------------------
-- Névváltoztatás (RPC). Az app így hívja: supabase.rpc('update_display_name', { new_name })
--
-- Hibakódok (a hiba "message" mezője; a 7. feladatban ezeket fordítjuk le):
--   not_authenticated      – nincs bejelentkezve
--   display_name_invalid   – rossz formátum (hossz, tiltott karakter)
--   display_name_reserved  – foglalt név
--   display_name_taken     – már másé (kis- és nagybetűtől függetlenül)
--   profile_not_found      – nincs (aktív) profil
-- -----------------------------------------------------------------------------
create function public.update_display_name(new_name text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  -- A név eleji és végi szóközöket levágjuk
  v_name text := btrim(new_name);
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  if v_name is null then
    raise exception 'display_name_invalid' using errcode = '22023';
  end if;

  -- Kisbetűsítve hasonlítunk. A citext saját „=” jele itt nem működne, mert a
  -- search_path üres, és a Postgres helyette a kis/nagybetű-érzékeny szöveges „=”-t használná.
  if exists (
    select 1 from public.reserved_names where lower(name::text) = lower(v_name)
  ) then
    raise exception 'display_name_reserved' using errcode = '22023';
  end if;

  -- A formátumot a tábla szabálya (profiles_display_name_format), az egyediséget
  -- az egyedi index ellenőrzi. Ha valamelyik elbukik, lent fordítjuk hibakódra.
  update public.profiles
  set display_name = v_name
  where id = v_user_id
    and is_active;

  if not found then
    raise exception 'profile_not_found' using errcode = 'P0001';
  end if;

  return v_name;
exception
  when check_violation then
    raise exception 'display_name_invalid' using errcode = '22023';
  when unique_violation then
    raise exception 'display_name_taken' using errcode = '23505';
end;
$$;

-- Csak bejelentkezett felhasználó hívhatja (a bejelentkezés nélküli "anon" nem)
revoke execute on function public.update_display_name(text) from public, anon;
grant execute on function public.update_display_name(text) to authenticated;
```

**A hibakódok.** Az app a hiba `message` mezőjéből tudja meg, mi történt, és a 7. feladatban ezt fordítjuk le a felhasználó nyelvére:

| `message`               | Mikor?                                                        | HTTP |
| ----------------------- | ------------------------------------------------------------- | :--: |
| `display_name_invalid`  | Rossz formátum: túl rövid, túl hosszú, tiltott karakter       | 400  |
| `display_name_reserved` | Foglalt név (pl. „Admin”, „ aura ”)                           | 400  |
| `display_name_taken`    | Már másé, kis- és nagybetűtől függetlenül                     | 409  |
| `profile_not_found`     | Nincs (aktív) profil a tokenhez                               | 400  |
| `not_authenticated`     | Nincs bejelentkezve (az app ezt a gyakorlatban nem kapja meg) | 403  |

Így hívja majd az app (7. feladat, csak tájékoztatásul):

```ts
const { data, error } = await supabase.rpc('update_display_name', { new_name: 'Csendes Bagoly' });
// data: 'Csendes Bagoly' (a mentett név), vagy error.message: pl. 'display_name_taken'
```

> **Miért a tábla szabálya ellenőrzi a formátumot, és nem a függvény?** Így egy helyen van a szabály, és akkor is érvényes, ha később valami más (pl. az admin dashboard) írná a nevet. A függvény csak lefordítja a tábla hibáját (`check_violation`, `unique_violation`) a saját hibakódjára.

---

### `supabase/tests/database/02_display_names.test.sql`

```sql
-- =============================================================================
-- Felhasználónevek: formátum, foglalt nevek, egyediség (update_display_name)
-- =============================================================================
begin;

select plan(20);

-- Tesztfelhasználók (a profiljukat a trigger hozza létre)
insert into auth.users (id, is_anonymous) values
  ('00000000-0000-0000-0000-000000000001', true),  -- Anna
  ('00000000-0000-0000-0000-000000000002', true);  -- Béla

-- -----------------------------------------------------------------------------
-- Anna nevet választ
-- -----------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}';

select is(
  public.update_display_name('  Csendes Bagoly  '),
  'Csendes Bagoly',
  'A név elejéről és végéről a szóközök lekerülnek'
);

select is(
  (select display_name::text from public.profiles where id = '00000000-0000-0000-0000-000000000001'),
  'Csendes Bagoly',
  'A név bekerül a profilba'
);

-- -----------------------------------------------------------------------------
-- Béla próbálkozásai
-- -----------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal1"}';

select throws_ok(
  $$ select public.update_display_name('csendes BAGOLY') $$,
  '23505',
  'display_name_taken',
  'Foglalt név kis- és nagybetűtől függetlenül nem választható'
);

select lives_ok(
  $$ select public.update_display_name('Árvíztűrő Ödön') $$,
  'Ékezetes név választható'
);

select lives_ok(
  $$ select public.update_display_name('Kis-Bagoly_2.0') $$,
  'Kötőjel, aláhúzás és pont lehet a névben'
);

select lives_ok(
  $$ select public.update_display_name('Ali') $$,
  '3 karakteres név választható'
);

select lives_ok(
  $$ select public.update_display_name('Abcdefghijklmnopqrstuvwx') $$,
  '24 karakteres név választható'
);

-- Foglalt nevek
select throws_ok(
  $$ select public.update_display_name('ADMIN') $$,
  '22023',
  'display_name_reserved',
  'Foglalt név (admin) nem választható'
);

select throws_ok(
  $$ select public.update_display_name('  Aura ') $$,
  '22023',
  'display_name_reserved',
  'Foglalt név szóközökkel körülvéve sem választható'
);

-- Rossz formátum
select throws_ok(
  $$ select public.update_display_name('Al') $$,
  '22023',
  'display_name_invalid',
  'Túl rövid név (2 karakter)'
);

select throws_ok(
  $$ select public.update_display_name('Abcdefghijklmnopqrstuvwxy') $$,
  '22023',
  'display_name_invalid',
  'Túl hosszú név (25 karakter)'
);

select throws_ok(
  $$ select public.update_display_name('Bagoly 😀') $$,
  '22023',
  'display_name_invalid',
  'Emoji nem lehet a névben'
);

select throws_ok(
  $$ select public.update_display_name('-Bagoly') $$,
  '22023',
  'display_name_invalid',
  'A név nem kezdődhet írásjellel'
);

select throws_ok(
  $$ select public.update_display_name('Csendes  Bagoly') $$,
  '22023',
  'display_name_invalid',
  'Dupla szóköz nem lehet a névben'
);

select throws_ok(
  $$ select public.update_display_name('   ') $$,
  '22023',
  'display_name_invalid',
  'Üres név nem választható'
);

select throws_ok(
  $$ select public.update_display_name(null) $$,
  '22023',
  'display_name_invalid',
  'Hiányzó (null) név nem választható'
);

-- Megkerülési kísérletek
select throws_ok(
  $$ update public.profiles set display_name = 'Admin' where id = '00000000-0000-0000-0000-000000000002' $$,
  '42501',
  'permission denied for table profiles',
  'A nevet közvetlenül nem lehet átírni, csak az update_display_name-mel'
);

select throws_ok(
  $$ select * from public.reserved_names $$,
  '42501',
  'permission denied for table reserved_names',
  'A foglalt nevek listája az appból nem olvasható'
);

-- -----------------------------------------------------------------------------
-- Profil nélküli, illetve be nem jelentkezett hívó
-- -----------------------------------------------------------------------------

-- Érvényes token, de nincs mögötte (aktív) profil
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000099","role":"authenticated","aal":"aal1"}';

select throws_ok(
  $$ select public.update_display_name('Szellem') $$,
  'P0001',
  'profile_not_found',
  'Profil nélkül nem lehet nevet választani'
);

-- Bejelentkezés nélkül (a Postgres "anon" szerepköre)
set local role anon;

select throws_ok(
  $$ select public.update_display_name('Valaki') $$,
  '42501',
  'permission denied for function update_display_name',
  'Bejelentkezés nélkül a függvény nem hívható'
);

select * from finish();

rollback;
```

---

### `supabase/migrations/<időbélyeg>_app_settings_and_audit_log.sql`

A `npx supabase migration new app_settings_and_audit_log` által létrehozott fájlba ([5. lépés](#5-lépés--beállítások-és-admin-napló)):

```sql
-- =============================================================================
-- Alkalmazás-beállítások és admin-napló (6. feladat)
--
-- app_settings: EGYSOROS tábla az admin által állítható értékekkel. Minden
--   feature a saját oszlopait a saját feladatában adja hozzá.
-- audit_log: ki, mit, mikor módosított (régi → új érték). Triggerek írják,
--   ezért egyetlen admin-módosítás sem maradhat ki belőle.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Napló
-- -----------------------------------------------------------------------------
create table public.audit_log (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  -- Ki módosított? Üres, ha nem felhasználó (pl. a Studio SQL-szerkesztője).
  -- Szándékosan nincs idegen kulcs: a napló akkor is megmarad, ha a fiókot törlik.
  actor_id uuid,
  table_name text not null,
  record_id text,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  old_data jsonb,
  new_data jsonb
);

comment on table public.audit_log is 'Admin-napló: ki, mit, mikor módosított (csak triggerek írják)';

create index audit_log_created_at_idx on public.audit_log (created_at desc);

alter table public.audit_log enable row level security;

revoke all on table public.audit_log from anon, authenticated, service_role;

-- Csak olvasni lehet, és csak az admin, 2FA-val. Módosítani és törölni senki nem tudja.
grant select on table public.audit_log to authenticated;

create policy audit_log_select_admin
  on public.audit_log for select
  to authenticated
  using ((select private.is_admin()) and (select private.has_aal2()));


-- -----------------------------------------------------------------------------
-- Naplózó trigger: bármelyik táblára rátehető.
-- Paramétere a sor azonosítójának oszlopa (alapból 'id').
-- -----------------------------------------------------------------------------
create function private.write_audit_log()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_key text := coalesce(tg_argv[0], 'id');
begin
  insert into public.audit_log (actor_id, table_name, record_id, action, old_data, new_data)
  values (
    (select auth.uid()),
    tg_table_name,
    coalesce(v_new, v_old) ->> v_key,
    tg_op,
    v_old,
    v_new
  );
  return null;
end;
$$;

-- Szerepkör-változás és letiltás/újraaktiválás naplózása (pl. host kinevezése, admin)
create trigger profiles_audit_role_change
  after update of role, is_active on public.profiles
  for each row
  when (old.role is distinct from new.role or old.is_active is distinct from new.is_active)
  execute function private.write_audit_log();


-- -----------------------------------------------------------------------------
-- Alkalmazás-beállítások (egyetlen sor)
-- -----------------------------------------------------------------------------
create table public.app_settings (
  -- Az azonosító csak 'true' lehet, ezért második sor nem jöhet létre
  id boolean primary key default true,
  -- Karbantartási mód: az app egy „Karbantartás” képernyőt mutat (9. feladat)
  maintenance_mode boolean not null default false,
  updated_at timestamptz not null default now(),

  constraint app_settings_single_row check (id)
);

comment on table public.app_settings is 'Az admin által állítható beállítások (egyetlen sor)';

insert into public.app_settings (id) values (true);

create trigger app_settings_set_updated_at
  before update on public.app_settings
  for each row execute function private.set_updated_at();

create trigger app_settings_audit
  after update on public.app_settings
  for each row execute function private.write_audit_log();

alter table public.app_settings enable row level security;

revoke all on table public.app_settings from anon, authenticated, service_role;

-- Olvasni mindenki tudja (az app ebből dolgozik). Írni csak a felsorolt
-- oszlopokat lehet: egy új beállításnál az oszlopot ide is fel kell venni.
grant select on table public.app_settings to authenticated;
grant update (maintenance_mode) on table public.app_settings to authenticated;

create policy app_settings_select
  on public.app_settings for select
  to authenticated
  using (true);

-- Módosítani csak az admin tudja, 2FA-val
create policy app_settings_update_admin
  on public.app_settings for update
  to authenticated
  using ((select private.is_admin()) and (select private.has_aal2()))
  with check ((select private.is_admin()) and (select private.has_aal2()));
```

**Ami magyarázatra szorul:**

- **Egyetlen sor:** az `id` elsődleges kulcs, és csak `true` lehet (`check (id)`). Két sornak két különböző `id` kellene, ezért a második sor nem jöhet létre.
- **Oszlopszintű jog:** `grant update (maintenance_mode)`. Az admin csak a felsorolt oszlopokat írhatja, az `id`-t vagy az `updated_at`-et nem. Ha egy későbbi feladat új beállítást (oszlopot) ad hozzá, ide is fel kell vennie.
- **A naplózó trigger** (`private.write_audit_log`) bármelyik táblára rátehető. A régi és az új sort teljes egészében (JSON-ként) menti, és a `auth.uid()`-ból tudja, ki módosított. Ha a Studio SQL-szerkesztőjéből módosítasz, az `actor_id` üres marad: a naplóból akkor is látszik, hogy nem az appból történt.
- **`return null`**: az „utána” (`after`) futó triggerek visszatérési értékét a Postgres nem használja, ezért `null`.
- **A naplónak nincs írási joga senkinek**, az adminnak sem. Csak a trigger ír bele (`SECURITY DEFINER`), így egy admin sem tüntetheti el a saját nyomait.

---

### `supabase/tests/database/03_app_settings_audit_log.test.sql`

```sql
-- =============================================================================
-- Alkalmazás-beállítások és admin-napló
-- =============================================================================
begin;

select plan(15);

-- -----------------------------------------------------------------------------
-- Előkészítés
-- -----------------------------------------------------------------------------

-- Ha a helyi adatbázisban már van admin, ideiglenesen hosttá tesszük (a rollback visszaállítja)
update public.profiles set role = 'host' where role = 'admin';

insert into auth.users (id, is_anonymous) values
  ('00000000-0000-0000-0000-000000000001', true),  -- Anna (anonim)
  ('00000000-0000-0000-0000-000000000005', false); -- Ádám (admin)

update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-000000000005';

select is(
  (select count(*)::int from public.app_settings),
  1,
  'Pontosan egy beállítássor van'
);

select throws_ok(
  $$ insert into public.app_settings (id) values (false) $$,
  '23514',
  'new row for relation "app_settings" violates check constraint "app_settings_single_row"',
  'Második beállítássor nem hozható létre'
);

select results_eq(
  $$
    select actor_id, old_data ->> 'role', new_data ->> 'role'
    from public.audit_log
    where table_name = 'profiles'
      and record_id = '00000000-0000-0000-0000-000000000005'
  $$,
  $$ values (null::uuid, 'anonymous', 'admin') $$,
  'Az admin kinevezése bekerül a naplóba (az SQL-szerkesztőből: szereplő nélkül)'
);

-- -----------------------------------------------------------------------------
-- Anna (anonim) szemével
-- -----------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}';

select is(
  (select maintenance_mode from public.app_settings),
  false,
  'Bárki olvashatja a beállításokat'
);

select is_empty(
  $$ update public.app_settings set maintenance_mode = true returning id $$,
  'Anonim nem módosíthatja a beállításokat'
);

select is_empty(
  $$ select id from public.audit_log $$,
  'Anonim nem látja a naplót'
);

select lives_ok(
  $$ select public.update_display_name('Csendes Bagoly') $$,
  'Anna nevet választ'
);

-- -----------------------------------------------------------------------------
-- Ádám (admin) 2FA nélkül (aal1)
-- -----------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal1"}';

select is_empty(
  $$ update public.app_settings set maintenance_mode = true returning id $$,
  'Az admin 2FA nélkül nem módosíthatja a beállításokat'
);

select is_empty(
  $$ select id from public.audit_log $$,
  'Az admin 2FA nélkül nem látja a naplót'
);

-- -----------------------------------------------------------------------------
-- Ádám (admin) 2FA-val (aal2)
-- -----------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal2"}';

select results_eq(
  $$ update public.app_settings set maintenance_mode = true returning maintenance_mode $$,
  $$ values (true) $$,
  'Az admin 2FA-val módosíthatja a beállításokat'
);

select results_eq(
  $$
    select actor_id, action, old_data ->> 'maintenance_mode', new_data ->> 'maintenance_mode'
    from public.audit_log
    where table_name = 'app_settings'
    order by id desc
    limit 1
  $$,
  $$ values ('00000000-0000-0000-0000-000000000005'::uuid, 'UPDATE', 'false', 'true') $$,
  'A módosítás bekerül a naplóba: ki, mit, régi és új érték'
);

select throws_ok(
  $$ update public.app_settings set id = false $$,
  '42501',
  'permission denied for table app_settings',
  'Csak a kifejezetten engedélyezett oszlopok módosíthatók'
);

select throws_ok(
  $$ delete from public.audit_log $$,
  '42501',
  'permission denied for table audit_log',
  'A naplóból az admin sem törölhet'
);

select throws_ok(
  $$ insert into public.audit_log (table_name, action) values ('app_settings', 'UPDATE') $$,
  '42501',
  'permission denied for table audit_log',
  'A naplóba kézzel senki nem írhat'
);

-- -----------------------------------------------------------------------------
-- Mi NEM kerül a naplóba?
-- -----------------------------------------------------------------------------
reset role;

select is_empty(
  $$
    select id from public.audit_log
    where table_name = 'profiles'
      and record_id = '00000000-0000-0000-0000-000000000001'
  $$,
  'A névválasztás nem kerül a naplóba (csak a szerepkör és a letiltás)'
);

select * from finish();

rollback;
```

---

### `src/infrastructure/supabase/database.types.ts` (generált)

**Ezt nem kell bemásolnod:** az `npm run db:types` hozza létre ([6. lépés](#6-lépés--az-app-típusainak-frissítése)). Tájékoztatásul, az eleje így néz ki:

```ts
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      app_settings: {
        Row: {
          id: boolean;
          maintenance_mode: boolean;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          id?: boolean;
          maintenance_mode?: boolean;
          updated_at?: string;
        };
        Update: {
          id?: boolean;
          maintenance_mode?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      audit_log: {
        Row: {
          action: string;
          actor_id: string | null;
          created_at: string;
          id: number;
          new_data: Json | null;
          old_data: Json | null;
          record_id: string | null;
          table_name: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          created_at?: string;
          id?: never;
          new_data?: Json | null;
          old_data?: Json | null;
          record_id?: string | null;
          table_name: string;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          created_at?: string;
          id?: never;
          new_data?: Json | null;
          old_data?: Json | null;
          record_id?: string | null;
          table_name?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          created_at: string;
          display_name: string | null;
          id: string;
          is_active: boolean;
          role: Database['public']['Enums']['user_role'];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          display_name?: string | null;
          id: string;
          is_active?: boolean;
          role?: Database['public']['Enums']['user_role'];
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          display_name?: string | null;
          id?: string;
          is_active?: boolean;
          role?: Database['public']['Enums']['user_role'];
          updated_at?: string;
        };
        Relationships: [];
      };
      reserved_names: {
        Row: {
          created_at: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          name: string;
        };
        Update: {
          created_at?: string;
          name?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      update_display_name: { Args: { new_name: string }; Returns: string };
    };
    Enums: {
      user_role: 'anonymous' | 'host' | 'admin';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

// ... utána segédtípusok (Tables<'profiles'>, Enums<'user_role'> stb.) és a Constants
```

> A fájl végén lévő `Constants.public.Enums.user_role` (`['anonymous', 'host', 'admin']`) futás közben is használható lista: a 8. feladat szerepkör szerinti navigációja erre építhet.

---

### `.github/workflows/ci.yml`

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

  # Az adatbázis jogosultsági tesztjei (pgTAP). A GitHub gépén elindul egy üres
  # helyi Postgres, ráfutnak a migrációk, majd a tesztek (6. feladat).
  database:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5

      - uses: actions/setup-node@v5
        with:
          node-version: 24
          cache: npm

      - name: Függőségek telepítése
        run: npm ci

      - name: Adatbázis indítása a migrációkkal
        run: npx supabase db start

      - name: Adatbázis-tesztek (pgTAP)
        run: npx supabase test db
```

> A `database` job a `validate`-től függetlenül, vele párhuzamosan fut. A `npx supabase db start` csak az adatbázist indítja el (nem a teljes Supabase-t), és közben lefuttatja a migrációkat. A Supabase CLI-t az `npm ci` telepíti, a `package.json`-ban rögzített 3.5.0-s verzióval.

---

### `supabase/README.md`

```markdown
# supabase

A backend „forráskódja”: az adatbázis szerkezete és a jogosultsági tesztek.

- `config.jsonc` – a helyi Supabase beállításai – 5. feladat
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

- [ ] Az `npx supabase test db` helyben zöld: `All tests successful.`, `Files=4, Tests=50`.
- [ ] Az `npx supabase issues --severity warning` kiírja: _No issues match --severity warning._
- [ ] A Studióban kipróbáltad: a második admin kinevezését az adatbázis elutasítja (_profiles_single_admin_).
- [ ] A Studio Table Editorában ott a négy tábla: `app_settings` (1 sor), `audit_log`, `profiles`, `reserved_names` (16 sor).
- [ ] A `database.types.ts`-ben szerepel a `profiles`, az `update_display_name` és a `user_role`.
- [ ] `npm run validate`: végig zöld, `Tests: 106 passed, 106 total` (19 tesztfájl).
- [ ] A Pull Requesten **mindkét** CI-ellenőrzés zöld: `validate` és `database`.
- [ ] Az ág be van olvasztva a `main`-be, és helyben törölve van.
- [ ] A felhőben: az `npx supabase migration list --remote` mindhárom migrációt mutatja a _Local_ és a _Remote_ oszlopban is.
- [ ] Egyik migrációt sem módosítottad a felhőbe töltés után.

---

## 7. Commit üzenetek összefoglalója

```text
docs: add task 06 database schema and record schema decisions
test: add database security baseline checks
feat: add profiles with roles and single admin rule
feat: add reserved names and display name rpc
feat: add app settings and audit log
chore: regenerate database types
ci: run database tests on every pull request
docs: describe supabase folder and new table checklist
Merge pull request #6 from .../feature/database-schema     ← a GitHub készíti
```

---

## 8. Gyakori hibák és megoldásuk

| Tünet                                                                                       | Ok                                                                            | Megoldás                                                                                                                                  |
| ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `test db` vagy `db reset`: _„… connection refused”_ vagy _„… container is not running”_     | Nem fut a helyi Supabase (vagy a Docker Desktop)                              | Indítsd el a Docker Desktopot, majd `npm run supabase:start`                                                                              |
| `db reset`: _„ERROR: syntax error at or near …”_                                            | Hiányos vagy hibás a bemásolt migráció                                        | Másold be újra a **teljes** tartalmat az 5. fejezetből, mentsd, majd újra `npx supabase db reset`                                         |
| `db reset`: _„type "user_role" already exists”_ vagy _„relation … already exists”_          | Ugyanazt a tartalmat két migrációs fájlba másoltad                            | A `supabase/migrations/` mappában fájlonként egy tartalom legyen. A fölösleges fájlt töröld, majd `db reset`                              |
| `test db`: _„Bad plan. You planned 11 tests but ran 0”_, fölötte egy `ERROR` sor            | A teszt SQL hibára futott, pl. mert a migráció még nincs alkalmazva           | `npx supabase db reset`, majd újra `npx supabase test db`. Ha marad, a fölötte lévő `ERROR` sor mondja meg, mi a baj                      |
| `test db`: _„Failed test 3: …”_ és _„Results differ beginning at row 2”_                    | A migráció nem egyezik a leírással (pl. kimaradt egy sor a szabályból)        | Hasonlítsd össze a migrációt az 5. fejezettel, javítsd, majd `db reset` és újra a teszt. (Feltöltés előtt szabad javítani!)               |
| `test db`: _„permission denied to set role …”_                                              | A tesztfájlban elírtad a szerepkör nevét                                      | Csak `authenticated` és `anon` szerepel a tesztekben. Másold be újra a fájlt                                                              |
| _„permission denied for table profiles”_, és a hiba azt javasolja: _GRANT SELECT … TO anon_ | Bejelentkezés nélküli kérés: a védelem működik                                | **Ne futtasd a javasolt GRANT-ot!** A bejelentkezés a 7. feladatban jön                                                                   |
| A Studio SQL Editorában minden sort látsz, pedig van RLS                                    | Az SQL Editor `postgres` szerepkörrel fut, ami megkerüli az RLS-t             | Ez így van rendjén. Az app soha nem kapja meg ezt a szerepkört                                                                            |
| A migrációs fájl neve más, mint a doksiban                                                  | Az időbélyeg a létrehozás pillanata (UTC)                                     | Rendben van, a név vége (`_profiles.sql`) számít                                                                                          |
| `npm run db:types`: _„Generated TypeScript is unformatted …”_                               | A CLI a saját formázóját ajánlja                                              | Nem kell vele foglalkozni: a szkript Prettierrel formáz                                                                                   |
| `npm run db:types` után a `typecheck` sok hibát ad                                          | Nem futott a helyi Supabase, vagy a `db reset` még nem fejeződött be          | `npm run supabase:status`, majd újra `npm run db:types`                                                                                   |
| `db push --remote`: _„password authentication failed”_                                      | Rossz adatbázis-jelszó                                                        | A jelszókezelőből másold. Ha elveszett: Dashboard → **Project Settings → Database → Reset database password**                             |
| `db push --remote`: a felhőben olyan migrációról ír, ami helyben nincs                      | A felhős adatbázist valaki a Dashboardon kézzel módosította (pl. _New table_) | Ne javítsd egyedül (`migration repair`)! Írd le a pontos üzenetet, és kérdezz. A felhős projektben a szerkezetet soha ne módosítsd kézzel |
| A CI `database` jobja elakad a _„Adatbázis indítása”_ lépésnél (letöltési hiba)             | Átmeneti hálózati hiba a GitHub gépén                                         | A GitHubon: **Re-run failed jobs**                                                                                                        |
| A `db reset` után az app (Expo Go) furcsán viselkedik                                       | Újraindultak a helyi Supabase részei                                          | Várj pár másodpercet, majd a Metróban `r` (újratöltés)                                                                                    |

---

## 9. Mit tanultál?

- Mi a **migráció**, és hogyan épül fel belőle az adatbázis (helyben `db reset`, a felhőben `db push --remote`).
- Mi a különbség a **Postgres szerepkörei** (`anon`, `authenticated`) és **az app szerepkörei** (`anonymous`, `host`, `admin`) között.
- A **két kapu**: a GRANT dönt a tábláról, az RLS a sorokról. Az egyik hibát ad, a másik üres eredményt.
- Miért **zárt az alapállás**: minden tábla és függvény „nulláról” indul, és csak célzott jogot kap.
- Hogyan hoz létre egy **trigger** automatikusan profilt, és hogyan **naplóz** minden admin-módosítást.
- Mire jó, és mire kell figyelni egy **SECURITY DEFINER** függvénynél (`search_path`, saját ellenőrzés).
- Hogyan biztosítja az adatbázis az **„egyetlen admin”** és az **„egyetlen beállítássor”** szabályt.
- Hogyan írunk **pgTAP teszteket**, hogyan szimuláljuk a bejelentkezést, és hogyan futnak a **CI-ban**.
- Miért nem módosítunk soha egy **már feltöltött migrációt**.

---

## ➡️ Következő feladat előnézete: 7. `feature/auth-anonymous`

Jön az **anonim belépés** és az **onboarding**:

- az anonim belépés bekapcsolása helyben (`config.jsonc`) és a felhős projektben (Dashboard);
- az app induláskor anonim munkamenetet nyit, titkosítva menti (5. feladat), a profilt pedig a mostani trigger hozza létre;
- onboarding: **véletlen álnév 🎲** vagy **saját név**, az `update_display_name` függvénnyel, a hibakódok fordításával (hu/en/de);
- **TanStack Query** a szerveradatokhoz (az első valódi lekérdezés: a saját profil);
- visszaélés elleni védelem: az anonim belépések korlátozása.

> Szólj, ha végeztél (vagy elakadtál), és jöhet a 7. feladat!
