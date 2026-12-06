# 9b. feladat – Admin dashboard: hostok kezelése (`feature/admin-hosts`)

|                       |                                 |
| --------------------- | ------------------------------- |
| **Git ág**            | `feature/admin-hosts`           |
| **Előző feladat**     | 9. `feature/admin-dashboard` ✅ |
| **Következő feladat** | 10. `feature/host-directory`    |
| **Becsült idő**       | 6–8 óra (két részletben is jó)  |
| **Nehézség**          | ⭐⭐⭐⭐☆                       |

---

## 1. Cél és miért

Hostot eddig csak a Studióban tudtál létrehozni („Create new user”, majd SQL-lel a szerepkör), és ha egy host elvesztette a telefonját, SQL-lel kellett törölnöd a 2FA-ját. Most mindez az admin dashboardra kerül, egy új szekcióba: **Hostok**.

A feladat végére:

- ✅ **hostlista:** név, e-mail-cím, aktív-e, be van-e már állítva a 2FA-ja, és mikor lépett be utoljára;
- ✅ **új host** névvel és e-mail-címmel. A kezdő jelszót az app generálja (pl. `kx7q-m3vh-9twp-ra4e`), te személyesen adod át. Ehhez kell az **első Edge Function** (`admin-create-host`): egy kis szerveroldali program, ami megkapja a Supabase titkos kulcsát;
- ✅ **a 2FA visszaállítása**, ha egy host elveszti a telefonját: minden eszközén kijelentkezik, és a következő belépéskor új hitelesítő appot állít be;
- ✅ **letiltás és újraaktiválás:** a letiltott host minden eszközén kijelentkezik, semmilyen adathoz nem fér hozzá, és az app be sem engedi („A fiókodat az admin letiltotta”);
- ✅ minden művelet a **Naplóban**, a te neveddel (pl. _„Kétlépcsős azonosítás: Hajnal”_, _„2FA beállítva: igen → nem”_);
- ✅ a szerveren öt új **admin-függvény**. A hostnak, az anonim felhasználónak és a 2FA nélküli adminnak: `forbidden`, és az Edge Function sem hoz létre semmit;
- ✅ **45 új automatikus teszt** az appban (összesen 333), **32 új adatbázis-teszt** (összesen 99) és **10 Deno-teszt** az Edge Functionre. A CI egy harmadik ellenőrzést is kap (`functions`).

**Miért most?** A 10. feladattól az anonim felhasználók a hostlistából választanak beszélgetőtársat. Addigra kell, hogy hostot biztonságosan, naplózva létre lehessen hozni, és egy elveszett telefon ne jelentsen veszélyt.

> 💬 **A meghozott döntések** (az [ARCHITECTURE.md](../ARCHITECTURE.md)-be is bekerültek). Ezeket én javaslom: ha valamelyiket másképp szeretnéd, szólj, mielőtt nekikezdesz.
>
> - **Csak az új fiók létrehozása megy Edge Functionnel.** A lista, a letiltás és a 2FA visszaállítása adatbázis-függvény (RPC), mint a 9. feladatban: egy lépésben, naplózva és pgTAP-pal tesztelve. Edge Function csak ott kell, ahol a titkos kulcs nélkülözhetetlen (új fiók jelszóval).
> - **A letiltás kijelentkeztet, és az app be sem engedi a letiltott hostot.** A Supabase saját letiltását („ban”) kipróbáltuk: a régi munkamenet a feloldás után visszatér, ezért nem erre építünk. Az összevetés a [3. fejezetben](#három-döntés-és-a-lehetőségek) van.
> - **A kezdő jelszót az app generálja**, és te személyesen adod át (nem e-mailben). Hogy a host később új jelszót kaphasson (elfelejtett jelszó), az a **26. feladat** része lett.
> - **Az admin nem szerepel a hostlistában.** Saját magadat nem tilthatod le, és a saját 2FA-dat továbbra is SQL-lel állíthatod vissza (`supabase/README.md`).

---

## 2. Előfeltételek

- A **9. feladat kész**, be van olvasztva a `main`-be, és a felhős `aura-dev` projektben is megvan (a 9. feladat 10. lépése).
- `npm run validate` a `main` ágon zöld: **`Test Suites: 51 passed`**, **`Tests: 288 passed`**.
- A **Docker Desktop** fut, és a helyi Supabase elindul: `npm run supabase:start`.
- A helyi adatbázisban megvan az **`admin@aura.test`** (beállított 2FA-val) és a **`host@aura.test`**, a telefonodon pedig a hitelesítő app az „Aura” fiókokkal.
- A telefonodon az **Expo Go**, ugyanazon a Wi-Fi-n, mint a géped.

Új npm csomag **nincs**. Új eszköz viszont van: a **Deno** és a hozzá tartozó VS Code bővítmény (2. lépés).

> 💡 **Két részletben is megcsinálhatod.** Az 1–4. lépés a szerveroldal: az eszközök, az adatbázis és az Edge Function, csupa teszttel ellenőrizve. Az 5–12. lépés az app, a kipróbálás, a beolvasztás és a felhő. A 4. lépés végén (commit után) nyugodtan abbahagyhatod.

---

## 3. Háttértudás (röviden)

| Fogalom                                     | Magyarázat                                                                                                                                                                                                                                      |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Edge Function**                           | Kis TypeScript program, ami a Supabase szerverén fut. Megkapja a projekt **titkos kulcsát** (`SUPABASE_SECRET_KEYS`), ezért olyat is megtehet, amit az app nem: pl. jelszóval új fiókot létrehozni (`auth.admin.createUser`)                    |
| **Deno**                                    | JavaScript/TypeScript futtatókörnyezet, mint a Node.js. Az Edge Function-ök ebben futnak. A gépeden a függvény tesztjeit és ellenőrzését futtatja (`npm run functions:check`)                                                                   |
| **`withSupabase`** (`@supabase/server`)     | A Supabase hivatalos csomagja Edge Function-ökhöz (a CLI sablonja is ezt használja). Csak érvényes belépőjegyet (JWT) enged át, és két klienst ad: a hívó nevében dolgozót (`ctx.supabase`) és a titkos kulccsal dolgozót (`ctx.supabaseAdmin`) |
| **A hívó nevében** (`ctx.supabase`)         | Ez a kliens az admin belépőjegyével hív: az adatbázisban az RLS és a `require_admin()` rá is érvényes, és a napló az admint mutatja módosítóként. **Mindig ezzel döntjük el, hogy szabad-e**, mielőtt a titkos kulccsal bármi történik          |
| **`SECURITY DEFINER` függvény**             | A létrehozója jogaival fut, nem a hívóéval. A hostok függvényeinek ez kell, mert az `auth` sémát (e-mail-címek, 2FA-faktorok, munkamenetek) az admin sem éri el. Ezért kicsik, és csak hostra hatnak                                            |
| **Kijelentkeztetés** (munkamenetek törlése) | A Supabase a bejelentkezéseket munkamenetként (`auth.sessions`) tárolja. Ha töröljük, a host belépése nem újítható meg: legkésőbb egy órán belül minden eszközén kijelentkezik                                                                  |
| **Kompenzáló lépés**                        | Az új host három lépésben jön létre. Ha a harmadik nem sikerül, a másodikban létrehozott fiókot töröljük, hogy ne maradjon félkész fiók                                                                                                         |
| **Hidegindítás**                            | Egy Edge Function első hívása lassabb, mert előbb el kell indulnia. Helyben a legelső hívás a csomagokat is letölti (akár 10 mp)                                                                                                                |

### Hogyan áll össze?

**Az új host útja.** Az app az Edge Functiont hívja. A függvény előbb az adatbázissal ellenőrizteti (az admin nevében), hogy szabad-e, csak utána hozza létre a fiókot a titkos kulccsal, végül az adatbázis (megint az admin nevében) hosttá teszi:

```mermaid
sequenceDiagram
  autonumber
  actor AD as Admin
  participant A as Az admin appja
  participant EF as Edge Function<br/>admin-create-host
  participant DB as Postgres
  participant AU as Supabase Auth
  AD->>A: Új host: név, e-mail (a jelszót az app generálja)
  A->>EF: functions.invoke (az admin belépőjegyével)
  EF->>EF: withSupabase: érvényes a belépőjegy?
  EF->>DB: admin_check_new_host (az admin nevében)
  DB-->>EF: admin, 2FA-val? szabad az e-mail-cím és a név?
  EF->>AU: createUser (a titkos kulccsal)
  AU->>DB: új fiók → trigger: profil (anonim, név nélkül)
  EF->>DB: admin_make_host (az admin nevében)
  DB->>DB: szerepkör: host, név + bejegyzés a naplóba
  EF-->>A: 201 { id }
  Note over EF,AU: Ha az admin_make_host nem sikerül, a fiókot töröljük (kompenzáló lépés)
```

**Letiltás és a 2FA visszaállítása.** Mindkettő egyetlen adatbázis-függvény, és mindkettő kijelentkezteti a hostot. A különbség: a letiltott hostot az RLS azonnal elzárja az adatoktól, és az app be sem engedi:

```mermaid
flowchart LR
  L["Letiltás<br/>admin_set_host_active"] --> IA["profiles.is_active = false<br/>(naplózva)"]
  L --> S["munkamenetek törlése"]
  R["2FA visszaállítása<br/>admin_reset_host_two_factor"] --> F["2FA-faktorok törlése"]
  R --> S
  R --> N["bejegyzés a naplóba"]
  S --> O["a host belépése nem újítható meg:<br/>legfeljebb 1 órán belül kijelentkezik"]
  IA --> D["RLS: azonnal nem fér<br/>hozzá az adatokhoz"]
  IA --> B["újabb belépésnél az app:<br/>„A fiókodat az admin letiltotta”"]
```

### Három döntés (és a lehetőségek)

**Mi menjen Edge Functionnel?**

| Lehetőség                                                                   | Előny                                                                                                                 | Hátrány                                                                                                                                                                                                                                             |
| --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A) Minden: a Supabase Admin API-jával (`createUser`, letiltás, 2FA törlése) | Csak a Supabase hivatalos API-ját használjuk                                                                          | Több lépés, ami félúton megszakadhat (pl. letiltva, de nem naplózva), és a naplóba kézzel kellene írni. Egy felhasználót minden eszközén kijelentkeztetni az API-val nem lehet: a letiltás feloldása után a régi munkamenet visszatér (kipróbáltuk) |
| **B) Csak az új fiók; a lista, a letiltás és a 2FA adatbázis-függvény ✅**  | Egy lépésben (tranzakcióban) történik, a napló magától íródik, és pgTAP teszt ellenőrzi. Az Edge Function kicsi marad | A függvények a Supabase belső `auth` sémájában is törölnek sorokat (munkamenetek, 2FA-faktorok). Egy Supabase-frissítés ezt elvileg megváltoztathatja: a tesztek ezt jeleznék                                                                       |
| C) Semmi: a fiókot is SQL-lel hozzuk létre                                  | Nem kell Deno                                                                                                         | A jelszó tárolását és a fiók többi részét a Supabase Auth kezeli: kézzel utánozni törékeny és nem támogatott                                                                                                                                        |

**Mit jelentsen a letiltás?**

| Lehetőség                                                                          | Előny                                                                             | Hátrány                                                                                                                                    |
| ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| A) Csak `is_active = false`                                                        | A legegyszerűbb, az RLS azonnal elzárja az adatokat                               | A host bent marad (csak nem lát semmit), és ha újraaktiválod, egy ellopott telefon is újra hozzáfér                                        |
| **B) `is_active = false` + minden munkamenete törlődik + az app nem engedi be ✅** | Egy ellopott telefon munkamenete is végleg megszűnik, a host érthető üzenetet kap | A már kiadott belépőjegy még legfeljebb egy óráig érvényes (az adatokhoz az RLS miatt így sem fér hozzá)                                   |
| C) B + a Supabase saját letiltása („ban”)                                          | A Supabase a jelszavas belépést is elutasítja                                     | Edge Function kellene hozzá, és magában nem elég: kipróbáltuk, a feloldás után a régi munkamenet visszatér. A B) nélküle is eléri ugyanezt |

**Honnan jöjjön a kezdő jelszó?**

| Lehetőség                                                | Előny                                                                                                       | Hátrány                                                                                               |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| A) Az admin írja be                                      | Te döntöd el                                                                                                | Könnyű gyenge vagy újrahasznosított jelszót adni                                                      |
| **B) Az app generálja (16 véletlen jel), te adod át ✅** | Erős (80 bit), könnyen felolvasható, és megfelel a szerver szabályának (legalább 12 karakter, betű és szám) | Személyesen vagy biztonságos csatornán kell átadnod                                                   |
| C) Meghívó e-mail                                        | A host maga állítja be                                                                                      | A regisztrációs hook tiltja (8. feladat), és helyben, illetve az ingyenes csomagban nincs levélküldés |

### Tíz tudnivaló, ami nem magától értetődő

1. **A Deno csak az Edge Functioné.** Az app továbbra is Node.js-sel épül és tesztelődik. A `supabase/functions` mappát a TypeScript, az ESLint és a Jest ezért kihagyja, ott a Deno ellenőriz (`npm run functions:check`). A VS Code-ban ehhez kell a **Deno** bővítmény: csak ebben a mappában dolgozik.
2. **Új Edge Function után újra kell indítani a helyi Supabase-t** (`npm run supabase:stop`, majd `start`). Addig a függvény címe _„Function not found”_ hibát ad.
3. **Az első hívás lassú.** Helyben a legelső hívás letölti a csomagokat (akár 10 mp), az app viszont 10 mp után feladja. Ezért a 4. lépésben egy próbahívással „bemelegíted”. A letöltött csomagok utána megmaradnak.
4. **A Studióban a `select * from public.admin_hosts();` hibát ad: `forbidden`.** Ugyanúgy, mint a 9. feladatban: az SQL-szerkesztő nem bejelentkezett adminként fut.
5. **A kijelentkeztetés legfeljebb egy óra alatt ér célba.** A host már kiadott belépőjegye (access token) még legfeljebb egy óráig érvényes, csak megújítani nem tudja. A **letiltott** host ez alatt sem fér hozzá semmihez (az RLS azonnal elzárja). Ellopott telefonnál ezért: előbb **Letiltás**, utána **2FA visszaállítása**, és csak az új telefonnal **Újraaktiválás**.
6. **A letiltott host jelszava helyes marad.** A Supabase beengedné, de az app a belépés után azonnal kijelentkezteti, és megírja: _„A fiókodat az admin letiltotta.”_ Ha a letiltáskor épp bent volt, az app a következő frissítéskor (pl. amikor előveszi a telefont) szó nélkül kijelentkezteti. Adatot egyik esetben sem lát.
7. **Az első belépő állítja be a 2FA-t.** Aki a kezdő jelszót megszerzi, a saját hitelesítő appját állíthatná be. Ezért add át személyesen, és nézd meg a listában, hogy a 2FA tényleg akkor lett-e beállítva, amikor a host belépett.
8. **A 2FA visszaállítása után** a régi „Aura” bejegyzés a host hitelesítő appjában haszontalan: törölheti, a következő belépéskor újat ad hozzá.
9. **Nincs `deno.lock` fájl** (a `deno.json`-ban `"lock": false`). A gépeden lévő új Deno olyan formátumban írná, amit a Supabase futtatója (Deno 2.1) nem biztosan ismer. A csomagok verzióját a `deno.json` rögzíti (pl. `^1`).
10. **A hibakódok a válasz törzsében jönnek:** az Edge Function hibánál `{ "error": "email_taken" }`-et küld, a megfelelő HTTP állapotkóddal (409). Az app ebből tudja, melyik mező alatt mit írjon ki.

---

## 4. Lépésről lépésre

> 💡 Minden parancsot a **VS Code termináljában** futtass, az `Aura` mappában. A fájlok teljes tartalma az [5. fejezetben](#5-fájlok-részletezése) van. Mindig **másold be az egészet**, ne gépeld újra. A módosított fájloknál is a teljes új tartalmat másold be (az egész régit cseréld le).

### 1. lépés – Új ág és a feladatleírás

```powershell
git switch main
git pull
git switch -c feature/admin-hosts
git add docs
git commit -m "docs: add task 09b admin hosts and record host management decisions"
```

Az első commit ezt a feladatleírást és az `ARCHITECTURE.md` változásait menti: a „Staff fiókok létrehozása” döntés kiegészítése és két új döntés (hostok kezelése, Edge Function-ök), a rendszerábra (`admin-create-host`), a biztonsági fejezet (a hostok függvényei), a dashboard „Hostok” sora, az ütemterv 9b., 10. és 26. sora (az elfelejtett host jelszó a 26. feladatba került), három új kockázat, és három új szó a szójegyzékben.

### 2. lépés – Deno és a fejlesztőeszközök

1. **A Deno telepítése.** Ha még nincs a gépeden, egy PowerShell ablakban:

   ```powershell
   winget install --id DenoLand.Deno
   ```

   Utána **zárd be, és nyisd meg újra a VS Code-ot** (különben a terminál nem találja a `deno` parancsot), és ellenőrizd:

   ```powershell
   deno --version
   ```

   Elvárt: `deno 2.…` (pl. `deno 2.9.8`). A pontos szám nem számít, csak 2-essel kezdődjön.

2. **A VS Code bővítmény.** Bal oldalt **Extensions** (Ctrl+Shift+X), keresd: `Deno`, és telepítsd a **denoland** kiadásút („Deno”).

3. Cseréld le, illetve módosítsd:
   - `tsconfig.json` (a TypeScript kihagyja a `supabase/functions` mappát)
   - `eslint.config.js` (az ESLint is)
   - `package.json`: [két helyen módosul](#packagejson-módosítás) (új parancs: `functions:check`; a Jest is kihagyja a mappát)
   - `.vscode/settings.json` (a Deno bővítmény csak a `supabase/functions` mappában dolgozik)
   - `.vscode/extensions.json` (a Deno bővítmény az ajánlottak között)

```powershell
npm run typecheck
npm run lint
npm test
```

Mind hiba nélkül lefut, a teszteknél a régi számok: **`Test Suites: 51 passed`**, **`Tests: 288 passed`**.

```powershell
git add tsconfig.json eslint.config.js package.json .vscode
git commit -m "chore: set up deno for edge functions"
```

> **Mi történt?** Az Edge Function-ök Deno alatt futnak, és olyan importokat használnak (`npm:`, `jsr:`), amiket a Node.js-es eszközök nem értenek. Ezért a TypeScript, az ESLint és a Jest a `supabase/functions` mappát kihagyja, a VS Code-ban pedig ott a Deno bővítmény ad kiegészítést és hibajelzést. A formázás marad a Prettieré, mindenhol ugyanúgy.

### 3. lépés – A hostok függvényei az adatbázisban

1. Hozz létre egy új, üres migrációt:

   ```powershell
   npx supabase migration new admin_hosts
   ```

   Nyisd meg a kiírt fájlt (`supabase/migrations/<időbélyeg>_admin_hosts.sql`), és másold bele a [tartalmát](#supabasemigrations_admin_hostssql).

2. Hozd létre a tesztet: `supabase/tests/database/06_admin_hosts.test.sql`.
3. Futtasd le az új migrációt a helyi adatbázison (a meglévő adatok megmaradnak), majd a teszteket:

   ```powershell
   npx supabase db push
   npx supabase test db
   ```

   Az első kiírja: _„Applying migration …\_admin_hosts.sql…”_ (ha rákérdez, `[Y/n]`, nyomj Entert). A második végén: **`Files=7, Tests=99`** és **`Result: PASS`**.

4. Frissítsd az app adatbázis-típusait:

   ```powershell
   npm run db:types
   ```

   A `database.types.ts`-ben a `Functions` alatt öt új bejegyzés jelenik meg: `admin_check_new_host`, `admin_hosts`, `admin_make_host`, `admin_reset_host_two_factor` és `admin_set_host_active`.

```powershell
git add supabase/migrations supabase/tests src/infrastructure/supabase/database.types.ts
git commit -m "feat: add host management functions"
```

> **Mi történt?** Öt új függvény került az adatbázisba, mindegyik a `private.require_admin()`-nal kezdődik. Az `admin_hosts()` a hostok listája e-mail-címmel és 2FA-állapottal. Az `admin_check_new_host()` és az `admin_make_host()` az új host két adatbázis-lépése (ezeket az Edge Function hívja). Az `admin_set_host_active()` letilt vagy újraaktivál, az `admin_reset_host_two_factor()` törli a 2FA-t; mindkettő kijelentkezteti a hostot. A teszt azt is ellenőrzi, hogy a host, az anonim felhasználó és a 2FA nélküli admin `forbidden`-t kap, hogy más fiókjára (pl. az adminéra) nem hatnak, és hogy minden művelet az admin nevével kerül a naplóba.

### 4. lépés – Az első Edge Function

1. Hozd létre a függvényt a Supabase CLI-vel:

   ```powershell
   npx supabase functions new admin-create-host --auth user
   ```

   Létrejön a `supabase/functions/admin-create-host/` mappa három fájllal (`.npmrc`, `deno.json`, `index.ts`), és a CLI a `supabase/config.jsonc` végére beír egy `"functions"` blokkot.

2. Cseréld le, illetve hozd létre:
   - `supabase/functions/admin-create-host/deno.json`
   - `supabase/functions/admin-create-host/index.ts` (az egészet cseréld le)
   - `supabase/functions/admin-create-host/createHost.ts` (új: a függvény logikája)
   - `supabase/functions/admin-create-host/createHost.test.ts` (új: a Deno tesztek)
   - `.github/workflows/ci.yml` (új ellenőrzés: `functions`)

   A `.npmrc`-hez ne nyúlj. A `supabase/config.jsonc` végén a CLI által beírt `"functions"` blokkot cseréld le a [módosítás](#supabaseconfigjsonc-módosítás) szerint (két megjegyzés került bele, és a formázás igazodik a fájl többi részéhez).

3. Ellenőrizd a függvényt a Denóval:

   ```powershell
   npm run functions:check
   ```

   Az első futás letölti a szükséges csomagokat (_„Download …”_ sorok). A végén: **`ok | 10 passed | 0 failed`**.

4. Indítsd újra a helyi Supabase-t, hogy a függvény elinduljon, majd „melegítsd be” egy próbahívással (ez tölti le a csomagokat, akár 10–20 mp):

   ```powershell
   npm run supabase:stop
   npm run supabase:start
   (Invoke-WebRequest -Method Options -Uri http://127.0.0.1:54321/functions/v1/admin-create-host -UseBasicParsing).StatusCode
   ```

   Elvárt: **`204`**. (Ez csak egy „szabad-e hívni?” kérdés, ami nem hoz létre semmit. A valódi hívást belépőjegy nélkül a függvény 401-gyel elutasítja.)

5. Az app ellenőrzései sem változtak:

   ```powershell
   npm run validate
   ```

   Elvárt: **`Test Suites: 51 passed`**, **`Tests: 288 passed`**.

```powershell
git add supabase/functions supabase/config.jsonc .github/workflows/ci.yml
git commit -m "feat: add the admin-create-host edge function"
```

> **Mi történt?** Az `index.ts` csak összeköt: a `withSupabase({ auth: 'user' })` csak bejelentkezett felhasználó belépőjegyét engedi át, és két klienst ad. A logika a `createHost.ts`-ben van, ami a külvilágot (az adatbázist és a fiókkezelést) paraméterként kapja, ezért a Deno tesztek „ál” változattal futtatják. A legfontosabb teszt: ha nem admin hívja, a fiók létre sem jön. A CI-ban (GitHub) is lefut: a `functions` feladat ugyanazt csinálja, mint az `npm run functions:check`.

> ☕ **Jó megállóhely.** A szerveroldal kész és tesztelt. Innen az app következik.

### 5. lépés – Szövegek, hibák és a napló

Cseréld le:

- a három fordítási fájlt (az összes új szöveg most kerül be): `src/shared/i18n/locales/hu.ts`, `en.ts`, `de.ts`
- `src/infrastructure/supabase/errors.ts` és `errors.test.ts` (új: az Edge Function hibáinak fordítása)
- `src/features/admin/domain/auditEntry.ts` és `auditEntry.test.ts`
- `src/features/admin/ui/AuditLogScreen.tsx` és `AuditLogScreen.test.tsx` (a 2FA visszaállítása is olvashatóan jelenik meg)

```powershell
npm run typecheck
npm test
```

A `typecheck` hiba nélkül fut le. Teszt: **`Test Suites: 51 passed`**, **`Tests: 293 passed`**.

```powershell
git add src
git commit -m "feat: add host texts and show host changes in the audit log"
```

### 6. lépés – A hostok szolgáltatása, és a letiltott munkatárs

Hozd létre, illetve cseréld le:

- `src/features/profile/domain/Profile.ts` (új mező: `isActive`)
- `src/features/profile/data/supabaseProfileRepository.ts` és `supabaseProfileRepository.test.ts`
- `src/features/staff/application/staffAuth.ts` (a letiltott munkatársat kijelentkezteti)
- `src/features/staff/ui/StaffLoginScreen.tsx` és `StaffLoginScreen.test.tsx`
- `src/features/navigation/application/useAppGate.ts` és `useAppGate.test.tsx` (a kapuőr is kijelentkezteti a letiltott munkatársat)
- `src/features/host-management/domain/HostManagement.ts` (új: a hostok fogalmai és a szolgáltatás)
- `src/features/host-management/domain/newHost.ts` és `newHost.test.ts` (új: kezdő jelszó, e-mail-cím)
- `src/features/host-management/data/supabaseHostManagement.ts` és `supabaseHostManagement.test.ts` (új)
- `src/features/host-management/application/hostQueries.ts` (új)
- `src/test-utils/fakeServices.ts`
- `src/app/_layout.tsx` (új szolgáltatás a kompozíciós gyökérben)

```powershell
npm run typecheck
npm test
```

A `typecheck` hiba nélkül fut le. Teszt: **`Test Suites: 53 passed`**, **`Tests: 319 passed`**.

```powershell
git add src
git commit -m "feat: add host management service and block disabled staff"
```

> **Mi történt?** Új szolgáltatás került a `Services`-be: a `hosts` (lista, új host, letiltás, 2FA). A tesztek „ál” változata (`fakeServices.ts`) a hostokat a munkatársi fiókokból (`staff`) veszi, így egy teszt létrehozhat egy hostot, és be is léphet vele. A profil megkapta az `isActive` mezőt: ebből látja az app, hogy a munkatársat letiltották. A belépésnél a `useStaffSignIn` kijelentkezteti és megírja, miért, a kapuőr (`useAppGate`) pedig addig nem engedi tovább (a 2FA képernyőre sem), és akkor is kijelentkezteti, ha a letiltáskor épp bent volt. A `newHost.test.ts` a kezdő jelszó szabályait ellenőrzi: akkor is lesz benne betű és szám, ha a véletlen „rosszul” jön ki.

### 7. lépés – A Hostok képernyői

Hozd létre:

- `src/features/host-management/ui/HostsScreen.tsx` és `HostsScreen.test.tsx` (a hostok listája és a műveletek)
- `src/features/host-management/ui/NewHostScreen.tsx` és `NewHostScreen.test.tsx` (új host)

```powershell
npm run typecheck
npm test
```

Elvárt: **`Test Suites: 55 passed`**, **`Tests: 332 passed`**.

```powershell
git add src
git commit -m "feat: add hosts and new host screens"
```

> A telefonon ebből még semmi nem látszik: a képernyőkhöz még nincs útvonal. Az a következő lépésben jön.

### 8. lépés – Navigáció: a Hostok szekció

1. Hozd létre a Hostok útvonalainak mappáját:

   ```powershell
   New-Item -ItemType Directory -Force src/app/staff/admin/hosts
   ```

2. Hozd létre, illetve cseréld le:
   - `src/features/host-management/ui/hostsSection.ts` (új: a szekció leírása)
   - `src/app/staff/admin/index.tsx` (a `SECTIONS` listába bekerül a Hostok)
   - `src/app/staff/admin/hosts/index.tsx` és `new.tsx` (két új útvonal)
   - `src/features/navigation/ui/AppNavigator.test.tsx`

3. Új útvonalak vannak, ezért frissítsd a típusos útvonalakat: indítsd el az `npx expo start`-ot, várd meg a QR-kódot, majd állítsd le (**Ctrl+C**). (Előtte a `typecheck` négy hibát jelezne: _„'"/staff/admin/hosts"' is not assignable …”_.) Utána:

   ```powershell
   npm run typecheck
   npm test
   ```

   A `typecheck` hiba nélkül fut le. Teszt: **`Test Suites: 55 passed`**, **`Tests: 333 passed`**.

```powershell
git add src
git commit -m "feat: open the hosts section from the admin dashboard"
```

> **Mi történt?** A Hostok szekció a 9. feladat Registry mintájával került a dashboardra: egy leírás a saját feature-ben, két útvonal, és egy sor a `SECTIONS` listában. A védelemhez nem kellett nyúlni: a `staff/admin` mappát (az almappáival együtt) az `AppNavigator` egyben védi. Az `AppNavigator.test.tsx` ezt is ellenőrzi: a host mélylinkkel sem nyithatja meg az „Új host” képernyőt. Egy új teszt a letiltott host belépését játssza le a valódi belépési képernyővel: a host a belépés után sem jut tovább, és megkapja az üzenetet. (A teszt „ál” kijelentkezése itt szándékosan késik egy kicsit, mint a telefonon: azonnali kijelentkezéssel a hiba rejtve maradna.)

### 9. lépés – Kipróbálás a telefonon

A helyi Supabase fusson (`npm run supabase:status`).

**a) A Studióban a függvény nem válaszol** (`http://127.0.0.1:54323`, **SQL Editor**):

```sql
select * from public.admin_hosts();
```

Elvárt: `ERROR: forbidden`. 🎉

**b) A Hostok szekció.** Indítsd el az appot (`npx expo start`), és nyisd meg az Expo Góban. Lépj be adminként (ha nem vagy bent: Beállítások → Névjegy → 7 gyors koppintás a **Verzió** sorra, `admin@aura.test`, majd a hitelesítő app kódja). **Admin dashboard**: most négy szekció van, a második a **Hostok**. Nyisd meg: ott a `host@aura.test`, a nevével, **Aktív**, és _„2FA: beállítva”_ (a 8. feladatban beállítottad).

**c) Új host.** Nyomd meg: **Új host**. Név: `Hajnal`, e-mail: `hajnal@aura.test`. A **Kezdő jelszó** már ki van töltve (a 🎲 gombbal kérhetsz másikat). Nyomd meg: **Host létrehozása**. Megjelenik: _„✅ Hajnal létrejött”_, alatta az e-mail-cím és a jelszó. **Írd fel a jelszót**, majd **Kész**. A listában ott Hajnal: **Aktív**, _„2FA: még nincs beállítva”_, _„Még nem lépett be”_.

> Ha _„Nem érjük el a szervert”_ jön: az Edge Function még nem melegedett be (4. lépés, 4. pont). A host ilyenkor lehet, hogy mégis létrejött: lépj vissza, és nézd meg a listát.

**d) A szerver ellenőriz.** Próbáld meg még egyszer ugyanezzel az e-mail-címmel: _„Ezzel az e-mail-címmel már van fiók.”_ Új e-mail-címmel, de `admin` névvel: _„Ezt a nevet nem választhatod.”_ Lépj vissza (nem kell létrehoznod).

**e) Napló.** A dashboardon nyisd meg a **Naplót**. Legfelül: **„Profil: Hajnal”**, alatta _„Szerepkör: anonim → host”_ és _„Név: – → Hajnal”_, a te neveddel.

**f) Hajnal első belépése.** Lépj vissza a munkatársi kezdőképernyőre, és **Kijelentkezés**. Az onboardingon: Beállítások → 7 koppintás a **Verzió** sorra. Lépj be `hajnal@aura.test` címmel és a felírt jelszóval. A 2FA beállítása jön: add hozzá a hitelesítő appodhoz, és írd be a kódot. A munkatársi kezdőképernyő jön, _„Szia, Hajnal!”_. Jelentkezz ki.

**g) A 2FA visszaállítása.** Lépj be adminként, és nyisd meg a **Hostokat**: Hajnalnál most _„2FA: beállítva”_ és _„Utoljára belépett: …”_. Nyomd meg nála: **2FA visszaállítása**. A telefon rákérdez (_„Visszaállítod Hajnal 2FA-ját?”_): **Visszaállítás**. Hajnalnál újra _„2FA: még nincs beállítva”_. A **Naplóban** legfelül: **„Kétlépcsős azonosítás: Hajnal”**, _„2FA beállítva: igen → nem”_. A hitelesítő appodból törölheted a Hajnalhoz tartozó „Aura” bejegyzést.

**h) Letiltás.** A **Hostoknál** nyomd meg Hajnalnál: **Letiltás**, és erősítsd meg. Hajnal: **Letiltva**, a gombja **Újraaktiválás**. Jelentkezz ki, és próbálj belépni Hajnalként: a belépés után az app azonnal kijelentkeztet, és ezt írja: _„A fiókodat az admin letiltotta. …”_.

**i) Újraaktiválás.** Lépj be adminként, **Hostok** → Hajnalnál **Újraaktiválás** (ez nem kérdez rá). Az **Áttekintésben** a hostoknál: _Letiltott_ **0**, és _Aktív_ eggyel több, mint a feladat előtt (pl. **2**). A **Naplóban** a letiltás és az újraaktiválás is ott van: _„Aktív: igen → nem”_, majd _„Aktív: nem → igen”_.

### 10. lépés – A mappák leírása

Cseréld le:

- `src/features/README.md`
- `src/infrastructure/README.md`
- `supabase/README.md`

```powershell
git add src/features/README.md src/infrastructure/README.md supabase/README.md
git commit -m "docs: describe host management and edge functions"
```

### 11. lépés – Végső ellenőrzés és beolvasztás

```powershell
npm run validate
npm run functions:check
npx supabase test db
```

Elvárt: a `validate` végén **`Test Suites: 55 passed, 55 total`** és **`Tests: 333 passed, 333 total`**, a Denónál **`ok | 10 passed`**, az adatbázisnál **`Files=7, Tests=99`** és **`Result: PASS`**.

```powershell
git push -u origin feature/admin-hosts
```

A GitHubon nyiss Pull Requestet (**Compare & pull request**), várd meg, hogy **mindhárom** ellenőrzés zöld legyen (`validate`, `database` és az új `functions`), majd **Merge pull request**. Utána helyben:

```powershell
git switch main
git pull
git branch -d feature/admin-hosts
```

### 12. lépés – A felhős projekt

Most **új migráció** és **új Edge Function** is van. Mindkettőt fel kell tölteni.

```powershell
npx supabase db push --remote --dry-run
npx supabase db push --remote
npx supabase migration list --remote
npx supabase functions deploy admin-create-host --use-api
npx supabase functions list
```

Az első csak megmutatja, mi menne fel (egy fájl: `…_admin_hosts.sql`), a második feltölti, a harmadik kiírja: mind a hat migráció ott van a felhőben is. A negyedik feltölti az Edge Functiont (a `--use-api` miatt a Supabase szerverén csomagolja össze, nem a gépeden; ha rákérdez, `y`). Az utolsó kiírja a felhő függvényeit: ott van az `admin-create-host`.

A felhőben a függvény titkos kulcsát a Supabase adja: **nincs mit beállítanod**. Ellenőrzésképp a Dashboardon: **Edge Functions** → **admin-create-host**: a beállításai között a JWT ellenőrzése (**Verify JWT**) legyen bekapcsolva (ez a `config.jsonc` `"verify_jwt": true` sora).

> ⚠️ Egy `--remote` parancs után a helyi `npm run supabase:start` egyszer hibára futhat (_„ImagePrepullError … postgrest …”_). Ilyenkor töröld a `supabase/.temp/rest-version` fájlt, és indítsd újra (lásd a [Gyakori hibákat](#8-gyakori-hibák-és-megoldásuk)).

> 🧪 **Nem kötelező: próba a felhővel.** Ha a felhőben is van admin fiókod, a `.env.local`-ban válts a felhős értékekre (a fájlban leírtak szerint), indítsd az appot `npx expo start --clear`-rel, lépj be adminként, és hozz létre egy próbahostot. Ha működik, tiltsd le (vagy töröld a Dashboardon: **Authentication** → **Users**). A végén állítsd vissza a `.env.local`-t a helyi értékekre, és indítsd újra a Metrót `--clear`-rel.

---

## 5. Fájlok részletezése

### A projekt szerkezete a feladat végén

```text
.github/workflows/ci.yml             ← új ellenőrzés: functions (módosult)
.vscode/                             ← Deno bővítmény (módosult)
tsconfig.json, eslint.config.js      ← kihagyják a supabase/functions mappát (módosult)
package.json                         ← functions:check, a Jest is kihagyja (módosult)
src/
├── app/
│   ├── _layout.tsx                  ← új szolgáltatás: hosts (módosult)
│   └── staff/admin/
│       ├── index.tsx                ← a SECTIONS listában a Hostok (módosult)
│       └── hosts/                   ← ÚJ
│           ├── index.tsx            ← Hostok
│           └── new.tsx              ← Új host
├── features/
│   ├── host-management/             ← ÚJ: a hostok kezelése
│   │   ├── domain/                  ← HostManagement, newHost (+ teszt)
│   │   ├── data/                    ← supabaseHostManagement (+ teszt)
│   │   ├── application/hostQueries.ts
│   │   └── ui/                      ← hostsSection, HostsScreen, NewHostScreen (+ tesztek)
│   ├── admin/                       ← a napló a 2FA visszaállítását is mutatja (módosult)
│   ├── profile/                     ← isActive (módosult)
│   ├── staff/                       ← a letiltott munkatárs nem léphet be (módosult)
│   └── navigation/                  ← a kapuőr kijelentkezteti a letiltott munkatársat,
│                                       a Hostok útvonalai a tesztben (módosult)
├── infrastructure/supabase/
│   ├── database.types.ts            ← öt új függvény
│   └── errors.ts (+ teszt)          ← az Edge Function hibái (módosult)
├── shared/i18n/locales/             ← új szövegek (módosult)
└── test-utils/fakeServices.ts       ← hostok (módosult)
supabase/
├── config.jsonc                     ← functions blokk (módosult)
├── functions/admin-create-host/     ← ÚJ: az első Edge Function
│   ├── .npmrc, deno.json
│   ├── index.ts                     ← withSupabase: összeköt
│   ├── createHost.ts                ← a logika
│   └── createHost.test.ts           ← Deno tesztek
├── migrations/…_admin_hosts.sql     ← ÚJ
└── tests/database/06_admin_hosts.test.sql ← ÚJ
```

### `tsconfig.json`

```json
{
  "extends": "expo/tsconfig.base",
  "compilerOptions": {
    "strict": true,
    "types": ["jest"],
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "noFallthroughCasesInSwitch": true,
    "forceConsistentCasingInFileNames": true,
    "paths": {
      "@/*": ["./src/*"],
      "@/assets/*": ["./assets/*"]
    }
  },
  "include": ["**/*.ts", "**/*.tsx", ".expo/types/**/*.ts", "expo-env.d.ts"],
  "exclude": ["node_modules", "android", "ios", "supabase/functions"]
}
```

### `eslint.config.js`

```js
// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier');

/** A beégetett színek tiltása: minden szín a témából jöjjön (theme.colors.*). */
const NO_HARDCODED_COLORS_MESSAGE =
  'Ne égess be színt! Használd a téma színeit (theme.colors.*). ' +
  'Új nyers színt csak a src/shared/theme/palette.ts-be vehetsz fel.';

/** A beégetett feliratok tiltása: minden szöveg a fordításokból jöjjön (t('...')). */
const NO_HARDCODED_TEXT_MESSAGE =
  'Ne égess be feliratot! Vedd fel a szöveget a src/shared/i18n/locales/hu.ts-be ' +
  "(és az en.ts-be, de.ts-be), majd használd így: t('kulcs').";

/** Azok a propok, amelyek a felhasználónak megjelenő (vagy felolvasott) szöveget kapnak. */
const TEXT_PROPS =
  '/^(title|label|placeholder|helperText|error|accessibilityLabel|accessibilityHint)$/';

module.exports = defineConfig([
  expoConfig,
  // Kikapcsolja a formázási szabályokat – azt a Prettier végzi
  prettierConfig,
  {
    // A generált fájlokat nem ellenőrizzük: azokat nem mi írjuk (npm run db:types).
    // Az Edge Function-öket a Deno ellenőrzi (npm run functions:check), nem az ESLint.
    ignores: [
      'dist/*',
      '.expo/*',
      'coverage/*',
      'src/infrastructure/supabase/database.types.ts',
      'supabase/functions/**',
    ],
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
    // Színek csak a palettában, feliratok csak a fordításokban lehetnek.
    // (A tesztek kivételek: ott ezekkel ellenőrzünk.)
    // ⚠️ Mindkét tiltás EGY szabályban van: ha két külön blokk állítaná a
    // no-restricted-syntax-et, a második felülírná az elsőt.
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
        {
          // Betűt tartalmazó szöveg közvetlenül a JSX-ben: <AppText>Mentés</AppText>
          selector: 'JSXText[value=/[A-Za-zÀ-ž]/]',
          message: NO_HARDCODED_TEXT_MESSAGE,
        },
        {
          // Szöveg egy feliratot kapó propban: title="Mentés" vagy title={'Mentés'}.
          // A „>” KÖZVETLEN gyereket jelent, így a t('kulcs') kulcsa nem számít hibának.
          selector:
            `JSXAttribute[name.name=${TEXT_PROPS}] > Literal[value=/[A-Za-zÀ-ž]/], ` +
            `JSXAttribute[name.name=${TEXT_PROPS}] > JSXExpressionContainer > Literal[value=/[A-Za-zÀ-ž]/]`,
          message: NO_HARDCODED_TEXT_MESSAGE,
        },
      ],
    },
  },
]);
```

### `package.json` módosítás

Két helyen változik. A többi rész (a csomagok és a verzióik) marad.

**1. A `"scripts"` részben** a `"db:types"` sor után egy új sor:

<!-- prettier-ignore -->
```json
    "functions:check": "cd supabase/functions/admin-create-host && deno lint && deno check index.ts && deno test",
```

**2. A `"jest"` rész** a `"moduleNameMapper"` után egy új bejegyzést kap (`"testPathIgnorePatterns"`), így az egész rész:

<!-- prettier-ignore -->
```json
  "jest": {
    "preset": "jest-expo",
    "resolver": "react-native-reanimated/jest/resolver",
    "setupFiles": [
      "<rootDir>/jest.setup.ts"
    ],
    "moduleNameMapper": {
      "^@/(.*)$": "<rootDir>/src/$1"
    },
    "testPathIgnorePatterns": [
      "/node_modules/",
      "<rootDir>/supabase/functions/"
    ]
  },
```

Vigyázz a vesszőkre: a `"moduleNameMapper"` záró `}` jele után vessző kell, a `"testPathIgnorePatterns"` záró `]` jele után nem.

### `.vscode/settings.json`

```json
{
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": "explicit"
  },
  "files.eol": "\n",
  "typescript.tsdk": "node_modules/typescript/lib",
  "deno.enablePaths": ["./supabase/functions"],
  "deno.lint": true
}
```

### `.vscode/extensions.json`

```json
{
  "recommendations": [
    "dbaeumer.vscode-eslint",
    "esbenp.prettier-vscode",
    "expo.vscode-expo-tools",
    "denoland.vscode-deno"
  ]
}
```

### `supabase/migrations/…_admin_hosts.sql`

```sql
-- =============================================================================
-- Admin dashboard: a hostok kezelése (9b. feladat)
--
-- Öt új szerveroldali függvény (RPC). Mindegyik a private.require_admin()-nal
-- kezdődik: csak az aktív admin hívhatja, 2FA-val. Ha más hívja: 'forbidden'.
--
-- Ezek SECURITY DEFINER függvények (a létrehozójuk jogaival futnak), mert olyat
-- is elérnek, amit az admin az RLS szerint sem: a Supabase belső „auth” sémáját
-- (e-mail-címek, 2FA-faktorok, munkamenetek). Ezért mindegyik szándékosan kicsi,
-- és csak hostra (role = 'host') hat: az adminra és az anonim felhasználókra nem.
--
-- Az új host fiókját (e-mail + jelszó) nem itt hozzuk létre, hanem az
-- admin-create-host Edge Function: ahhoz a Supabase titkos kulcsa kell. Az Edge
-- Function a hívó admin nevében hívja az itteni admin_check_new_host és
-- admin_make_host függvényt, így a napló is az admint mutatja.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Segédfüggvény: szabad-e a név? Ha foglalt név (pl. 'admin'), vagy már valaki
-- használja (kis- és nagybetűtől függetlenül), hibát dob, ugyanazzal a kóddal,
-- mint a névváltoztatás (update_display_name). A formátumot a tábla szabálya
-- ellenőrzi (profiles_display_name_format), azt itt nem ismételjük meg.
-- -----------------------------------------------------------------------------
create function private.assert_display_name_free(new_name text)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.reserved_names r where lower(r.name::text) = lower(new_name)
  ) then
    raise exception 'display_name_reserved' using errcode = '22023';
  end if;

  if exists (
    select 1 from public.profiles p where lower(p.display_name::text) = lower(new_name)
  ) then
    raise exception 'display_name_taken' using errcode = '23505';
  end if;
end;
$$;


-- -----------------------------------------------------------------------------
-- A hostok listája: név, e-mail-cím, aktív-e, be van-e állítva a 2FA-ja, és
-- mikor lépett be utoljára. Az aktívak elöl, név szerint.
--
-- Az app így hívja: supabase.rpc('admin_hosts')
-- -----------------------------------------------------------------------------
create function public.admin_hosts()
returns table (
  id uuid,
  email text,
  display_name text,
  is_active boolean,
  two_factor_enabled boolean,
  created_at timestamptz,
  last_sign_in_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();

  return query
    select
      p.id,
      u.email::text,
      p.display_name::text,
      p.is_active,
      -- A félbehagyott (nem igazolt) beállítás nem számít
      exists (
        select 1 from auth.mfa_factors f where f.user_id = p.id and f.status = 'verified'
      ),
      p.created_at,
      u.last_sign_in_at
    from public.profiles p
    join auth.users u on u.id = p.id
    where p.role = 'host'
    order by p.is_active desc, lower(p.display_name::text);
end;
$$;

comment on function public.admin_hosts() is
  'Admin dashboard: a hostok listája e-mail-címmel és 2FA-állapottal (csak admin, 2FA-val)';


-- -----------------------------------------------------------------------------
-- Új host, 1. lépés: ellenőrzés, MIELŐTT a fiók létrejön (az Edge Function hívja).
-- Admin hívja-e (2FA-val), szabad-e az e-mail-cím és a név?
--
-- Hibakódok: forbidden, email_taken, display_name_reserved, display_name_taken
-- -----------------------------------------------------------------------------
create function public.admin_check_new_host(new_email text, new_display_name text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();

  if exists (select 1 from auth.users u where lower(u.email) = lower(btrim(new_email))) then
    raise exception 'email_taken' using errcode = '23505';
  end if;

  perform private.assert_display_name_free(btrim(new_display_name));
end;
$$;

comment on function public.admin_check_new_host(text, text) is
  'Új host: szabad-e az e-mail-cím és a név (csak admin, 2FA-val; az Edge Function hívja)';


-- -----------------------------------------------------------------------------
-- Új host, 2. lépés: a frissen létrehozott fiókból host lesz, a megadott névvel
-- (az Edge Function hívja, miután létrehozta a fiókot). A szerepkör-váltás a
-- naplóba kerül, módosítóként az admin nevével.
--
-- Csak olyan fiókra hat, amelyik e-mail-címmel jött létre, és még anonim
-- szerepkörű, név nélkül (azaz épp most hozta létre az admin). Mást nem lehet
-- vele hosttá tenni.
--
-- Hibakódok: forbidden, account_not_found, display_name_invalid,
--   display_name_reserved, display_name_taken
-- -----------------------------------------------------------------------------
create function public.admin_make_host(host_id uuid, new_display_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(new_display_name);
begin
  perform private.require_admin();

  if not exists (
    select 1
    from auth.users u
    join public.profiles p on p.id = u.id
    where u.id = host_id
      and u.email is not null
      and not u.is_anonymous
      and p.role = 'anonymous'
      and p.display_name is null
  ) then
    raise exception 'account_not_found' using errcode = 'P0001';
  end if;

  -- A hostnak mindig van neve (a hostlistában ezen látják)
  if v_name is null then
    raise exception 'display_name_invalid' using errcode = '22023';
  end if;

  perform private.assert_display_name_free(v_name);

  update public.profiles
  set role = 'host', display_name = v_name
  where id = host_id;
exception
  -- A formátumot a tábla szabálya, az egyediséget az egyedi index ellenőrzi
  when check_violation then
    raise exception 'display_name_invalid' using errcode = '22023';
  when unique_violation then
    raise exception 'display_name_taken' using errcode = '23505';
end;
$$;

comment on function public.admin_make_host(uuid, text) is
  'Új host: a frissen létrehozott fiók hosttá tétele (csak admin, 2FA-val; az Edge Function hívja)';


-- -----------------------------------------------------------------------------
-- Host letiltása vagy újraaktiválása. A változás a naplóba kerül (trigger).
--
-- Letiltáskor a host minden eszközén kijelentkezik: a munkameneteit töröljük,
-- így a belépése nem újítható meg. A már kiadott belépőjegye (access token)
-- legfeljebb egy óráig még érvényes, de az adatokhoz az RLS miatt (is_active)
-- azonnal nem fér hozzá. Az app a letiltott host újabb belépését elutasítja.
--
-- Az app így hívja: supabase.rpc('admin_set_host_active', { host_id, active })
-- Hibakódok: forbidden, host_not_found
-- -----------------------------------------------------------------------------
create function public.admin_set_host_active(host_id uuid, active boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();

  update public.profiles
  set is_active = active
  where id = host_id
    and role = 'host';

  if not found then
    raise exception 'host_not_found' using errcode = 'P0001';
  end if;

  if not active then
    delete from auth.sessions where user_id = host_id;
  end if;
end;
$$;

comment on function public.admin_set_host_active(uuid, boolean) is
  'Admin dashboard: host letiltása (kijelentkeztetéssel) vagy újraaktiválása (csak admin, 2FA-val)';


-- -----------------------------------------------------------------------------
-- Egy host 2FA-jának visszaállítása (pl. elvesztette a telefonját).
--
-- Töröljük a hitelesítő appjait (2FA-faktorait) és a munkameneteit: minden
-- eszközén kijelentkezik, és a következő belépéskor új hitelesítő appot állít
-- be. A faktor törlése magában nem elég: a régi telefon munkamenete 2FA-s
-- (aal2) maradna.
--
-- A naplóba kézzel írunk egy bejegyzést (az auth sémán nincs naplózó trigger):
-- „2FA beállítva: igen → nem”, a host nevével és az admin módosítóként.
--
-- Az app így hívja: supabase.rpc('admin_reset_host_two_factor', { host_id })
-- Hibakódok: forbidden, host_not_found, two_factor_not_enabled
-- -----------------------------------------------------------------------------
create function public.admin_reset_host_two_factor(host_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  perform private.require_admin();

  select p.display_name::text into v_name
  from public.profiles p
  where p.id = host_id
    and p.role = 'host';

  if not found then
    raise exception 'host_not_found' using errcode = 'P0001';
  end if;

  if not exists (
    select 1 from auth.mfa_factors f where f.user_id = host_id and f.status = 'verified'
  ) then
    raise exception 'two_factor_not_enabled' using errcode = 'P0001';
  end if;

  delete from auth.mfa_factors where user_id = host_id;
  delete from auth.sessions where user_id = host_id;

  insert into public.audit_log (actor_id, table_name, record_id, action, old_data, new_data)
  values (
    (select auth.uid()),
    'mfa_factors',
    host_id::text,
    'UPDATE',
    jsonb_build_object('display_name', v_name, 'two_factor', true),
    jsonb_build_object('display_name', v_name, 'two_factor', false)
  );
end;
$$;

comment on function public.admin_reset_host_two_factor(uuid) is
  'Admin dashboard: egy host 2FA-jának visszaállítása, kijelentkeztetéssel (csak admin, 2FA-val)';


-- -----------------------------------------------------------------------------
-- Jogosultságok: csak bejelentkezett felhasználó hívhatja (a függvény maga
-- ellenőrzi, hogy admin-e). A bejelentkezés nélküli "anon" nem. A segédfüggvényt
-- csak ezek a függvények hívják, az app nem.
-- -----------------------------------------------------------------------------
revoke execute on function public.admin_hosts() from public, anon;
revoke execute on function public.admin_check_new_host(text, text) from public, anon;
revoke execute on function public.admin_make_host(uuid, text) from public, anon;
revoke execute on function public.admin_set_host_active(uuid, boolean) from public, anon;
revoke execute on function public.admin_reset_host_two_factor(uuid) from public, anon;

grant execute on function public.admin_hosts() to authenticated;
grant execute on function public.admin_check_new_host(text, text) to authenticated;
grant execute on function public.admin_make_host(uuid, text) to authenticated;
grant execute on function public.admin_set_host_active(uuid, boolean) to authenticated;
grant execute on function public.admin_reset_host_two_factor(uuid) to authenticated;
```

### `supabase/tests/database/06_admin_hosts.test.sql`

```sql
-- =============================================================================
-- Admin dashboard: a hostok kezelése
-- =============================================================================
begin;

select plan(32);

-- -----------------------------------------------------------------------------
-- Előkészítés
-- -----------------------------------------------------------------------------

-- A teszt idejére csak a tesztfelhasználók profiljai maradnak (a helyi admin
-- miatt sem lehetne másik admin). A végén a rollback mindent visszaállít.
delete from public.profiles where id::text not like '00000000-0000-0000-0000-%';

insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-000000000001', null, true),                  -- Anna (anonim)
  ('00000000-0000-0000-0000-000000000003', 'hanna@teszt.aura', false),   -- Hanna (host, 2FA-val)
  ('00000000-0000-0000-0000-000000000004', 'henrik@teszt.aura', false),  -- Henrik (letiltott host)
  ('00000000-0000-0000-0000-000000000005', 'adam@teszt.aura', false),    -- Ádám (admin)
  ('00000000-0000-0000-0000-000000000006', 'uj.host@teszt.aura', false), -- most létrehozott fiók
  ('00000000-0000-0000-0000-000000000007', 'masik@teszt.aura', false);   -- még egy új fiók

update public.profiles set display_name = 'Anna'
where id = '00000000-0000-0000-0000-000000000001';

update public.profiles set role = 'host', display_name = 'Hanna'
where id = '00000000-0000-0000-0000-000000000003';

update public.profiles set role = 'host', display_name = 'Henrik', is_active = false
where id = '00000000-0000-0000-0000-000000000004';

update public.profiles set role = 'admin', display_name = 'Teszt Admin'
where id = '00000000-0000-0000-0000-000000000005';

-- Hannának igazolt hitelesítő appja van, Henriknek csak egy félbehagyott beállítása
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at)
values
  (gen_random_uuid(), '00000000-0000-0000-0000-000000000003', 'Aura', 'totp', 'verified', now(), now()),
  (gen_random_uuid(), '00000000-0000-0000-0000-000000000004', 'Aura', 'totp', 'unverified', now(), now());

-- Hanna két telefonon is be van jelentkezve
insert into auth.sessions (id, user_id) values
  (gen_random_uuid(), '00000000-0000-0000-0000-000000000003'),
  (gen_random_uuid(), '00000000-0000-0000-0000-000000000003');

set local role authenticated;

-- -----------------------------------------------------------------------------
-- A hostok listája
-- -----------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal2"}';

select results_eq(
  $$ select id, email, display_name, is_active, two_factor_enabled from public.admin_hosts() $$,
  $$ values
       ('00000000-0000-0000-0000-000000000003'::uuid, 'hanna@teszt.aura', 'Hanna', true, true),
       ('00000000-0000-0000-0000-000000000004'::uuid, 'henrik@teszt.aura', 'Henrik', false, false) $$,
  'Az admin 2FA-val megkapja a hostokat: az aktívak elöl, e-mail-címmel és 2FA-állapottal'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal1"}';

select throws_ok(
  $$ select * from public.admin_hosts() $$,
  '42501', 'forbidden',
  'Az admin 2FA nélkül nem kapja meg a listát'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}';

select throws_ok(
  $$ select * from public.admin_hosts() $$,
  '42501', 'forbidden',
  'A host (2FA-val sem) nem kapja meg a listát'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}';

select throws_ok(
  $$ select * from public.admin_hosts() $$,
  '42501', 'forbidden',
  'Az anonim felhasználó nem kapja meg a listát'
);

-- -----------------------------------------------------------------------------
-- Új host, 1. lépés: ellenőrzés
-- -----------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal2"}';

select lives_ok(
  $$ select public.admin_check_new_host('hajnal@teszt.aura', 'Hajnal') $$,
  'Szabad e-mail-cím és név: nincs hiba'
);

select throws_ok(
  $$ select public.admin_check_new_host(' HANNA@teszt.aura ', 'Valaki Más') $$,
  '23505', 'email_taken',
  'A már használt e-mail-cím foglalt (kis- és nagybetűtől függetlenül)'
);

select throws_ok(
  $$ select public.admin_check_new_host('hajnal@teszt.aura', 'Admin') $$,
  '22023', 'display_name_reserved',
  'Foglalt név nem lehet'
);

select throws_ok(
  $$ select public.admin_check_new_host('hajnal@teszt.aura', 'hanna') $$,
  '23505', 'display_name_taken',
  'Más által használt név nem lehet (kis- és nagybetűtől függetlenül)'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}';

select throws_ok(
  $$ select public.admin_check_new_host('hajnal@teszt.aura', 'Hajnal') $$,
  '42501', 'forbidden',
  'A host nem hozhat létre hostot'
);

-- -----------------------------------------------------------------------------
-- Új host, 2. lépés: a frissen létrehozott fiókból host lesz
-- -----------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal2"}';

select lives_ok(
  $$ select public.admin_make_host('00000000-0000-0000-0000-000000000006', '  Hajnal ') $$,
  'Az admin hosttá teszi a frissen létrehozott fiókot'
);

select results_eq(
  $$ select role::text, display_name::text from public.profiles where id = '00000000-0000-0000-0000-000000000006' $$,
  $$ values ('host', 'Hajnal') $$,
  'Az új host szerepköre host, a neve a megadott (a szélein a szóközök nélkül)'
);

select results_eq(
  $$
    select actor_id, old_data ->> 'role', new_data ->> 'role', new_data ->> 'display_name'
    from public.audit_log
    where record_id = '00000000-0000-0000-0000-000000000006'
    order by id desc
    limit 1
  $$,
  $$ values ('00000000-0000-0000-0000-000000000005'::uuid, 'anonymous', 'host', 'Hajnal') $$,
  'A kinevezés a naplóba kerül, módosítóként az adminnal'
);

select throws_ok(
  $$ select public.admin_make_host('00000000-0000-0000-0000-000000000003', 'Valaki Más') $$,
  'P0001', 'account_not_found',
  'Már meglévő hostra nem hat'
);

select throws_ok(
  $$ select public.admin_make_host('00000000-0000-0000-0000-000000000001', 'Valaki Más') $$,
  'P0001', 'account_not_found',
  'Anonim felhasználót nem lehet vele hosttá tenni'
);

select throws_ok(
  $$ select public.admin_make_host('00000000-0000-0000-0000-000000000007', 'HANNA') $$,
  '23505', 'display_name_taken',
  'Más által használt névvel nem lesz host'
);

select throws_ok(
  $$ select public.admin_make_host('00000000-0000-0000-0000-000000000007', 'Aura') $$,
  '22023', 'display_name_reserved',
  'Foglalt névvel nem lesz host'
);

select throws_ok(
  $$ select public.admin_make_host('00000000-0000-0000-0000-000000000007', 'a') $$,
  '22023', 'display_name_invalid',
  'Rossz formátumú névvel nem lesz host'
);

select throws_ok(
  $$ select public.admin_make_host('00000000-0000-0000-0000-000000000007', null) $$,
  '22023', 'display_name_invalid',
  'Név nélkül nem lesz host'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}';

select throws_ok(
  $$ select public.admin_make_host('00000000-0000-0000-0000-000000000007', 'Valaki Más') $$,
  '42501', 'forbidden',
  'A host nem tehet hosttá senkit'
);

-- -----------------------------------------------------------------------------
-- Letiltás és újraaktiválás
-- -----------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal2"}';

select public.admin_set_host_active('00000000-0000-0000-0000-000000000003', false);

reset role;

select results_eq(
  $$
    select
      (select is_active from public.profiles where id = '00000000-0000-0000-0000-000000000003'),
      (select count(*)::int from auth.sessions where user_id = '00000000-0000-0000-0000-000000000003')
  $$,
  $$ values (false, 0) $$,
  'A letiltott host minden eszközén kijelentkezik'
);

select results_eq(
  $$
    select actor_id, old_data ->> 'is_active', new_data ->> 'is_active'
    from public.audit_log
    where record_id = '00000000-0000-0000-0000-000000000003'
    order by id desc
    limit 1
  $$,
  $$ values ('00000000-0000-0000-0000-000000000005'::uuid, 'true', 'false') $$,
  'A letiltás a naplóba kerül, módosítóként az adminnal'
);

set local role authenticated;

select public.admin_set_host_active('00000000-0000-0000-0000-000000000003', true);

select is(
  (select is_active from public.profiles where id = '00000000-0000-0000-0000-000000000003'),
  true,
  'Az újraaktivált host újra aktív'
);

select throws_ok(
  $$ select public.admin_set_host_active('00000000-0000-0000-0000-000000000005', false) $$,
  'P0001', 'host_not_found',
  'Az admin saját magát nem tilthatja le'
);

select throws_ok(
  $$ select public.admin_set_host_active('00000000-0000-0000-0000-000000000001', false) $$,
  'P0001', 'host_not_found',
  'Anonim felhasználóra nem hat'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}';

select throws_ok(
  $$ select public.admin_set_host_active('00000000-0000-0000-0000-000000000004', true) $$,
  '42501', 'forbidden',
  'A host nem aktiválhat (és nem tilthat le) senkit'
);

-- -----------------------------------------------------------------------------
-- A 2FA visszaállítása
-- -----------------------------------------------------------------------------
reset role;

-- Hanna közben újra belépett egy telefonon
insert into auth.sessions (id, user_id)
values (gen_random_uuid(), '00000000-0000-0000-0000-000000000003');

set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal1"}';

select throws_ok(
  $$ select public.admin_reset_host_two_factor('00000000-0000-0000-0000-000000000003') $$,
  '42501', 'forbidden',
  'Az admin 2FA nélkül nem állíthatja vissza'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal2"}';

select public.admin_reset_host_two_factor('00000000-0000-0000-0000-000000000003');

reset role;

select results_eq(
  $$
    select
      (select count(*)::int from auth.mfa_factors where user_id = '00000000-0000-0000-0000-000000000003'),
      (select count(*)::int from auth.sessions where user_id = '00000000-0000-0000-0000-000000000003')
  $$,
  $$ values (0, 0) $$,
  'A host hitelesítő appja törlődik, és minden eszközén kijelentkezik'
);

select results_eq(
  $$
    select table_name, actor_id, old_data ->> 'two_factor', new_data ->> 'two_factor', new_data ->> 'display_name'
    from public.audit_log
    order by id desc
    limit 1
  $$,
  $$ values ('mfa_factors', '00000000-0000-0000-0000-000000000005'::uuid, 'true', 'false', 'Hanna') $$,
  'A visszaállítás a naplóba kerül, a host nevével és módosítóként az adminnal'
);

select is(
  (select count(*)::int from auth.mfa_factors where user_id = '00000000-0000-0000-0000-000000000004'),
  1,
  'Más host 2FA-ja nem változik'
);

set local role authenticated;

select throws_ok(
  $$ select public.admin_reset_host_two_factor('00000000-0000-0000-0000-000000000003') $$,
  'P0001', 'two_factor_not_enabled',
  'Ha nincs beállított 2FA, nincs mit visszaállítani'
);

select throws_ok(
  $$ select public.admin_reset_host_two_factor('00000000-0000-0000-0000-000000000005') $$,
  'P0001', 'host_not_found',
  'Az admin saját 2FA-ját nem állíthatja vissza (csak hostét)'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}';

select throws_ok(
  $$ select public.admin_reset_host_two_factor('00000000-0000-0000-0000-000000000004') $$,
  '42501', 'forbidden',
  'A host nem állíthatja vissza más 2FA-ját'
);

select * from finish();

rollback;
```

### `supabase/functions/admin-create-host/deno.json`

```json
{
  "imports": {
    "@supabase/functions-js": "jsr:@supabase/functions-js@^2",
    "@supabase/server": "npm:@supabase/server@^1",
    "@std/assert": "jsr:@std/assert@^1"
  },
  "lock": false
}
```

### `supabase/functions/admin-create-host/index.ts`

```ts
// A Supabase Edge Runtime saját típusai (pl. EdgeRuntime)
import '@supabase/functions-js/edge-runtime.d.ts';
import { withSupabase } from '@supabase/server';

import { createHost } from './createHost.ts';

/**
 * admin-create-host: új host létrehozása az admin dashboardról (9b. feladat).
 *
 * Az app így hívja:
 *   supabase.functions.invoke('admin-create-host', { body: { email, password, displayName } })
 *
 * Miért Edge Function? Új fiókot jelszóval csak a Supabase titkos kulcsával lehet
 * létrehozni (`auth.admin.createUser`), és ez a kulcs nem kerülhet az appba. A függvény
 * a szerveren fut, a kulcsot a Supabase adja neki (`SUPABASE_SECRET_KEYS`).
 *
 * Ki hívhatja? A `withSupabase({ auth: 'user' })` csak bejelentkezett felhasználó érvényes
 * belépőjegyét (JWT) engedi át. Hogy a hívó admin-e (2FA-val), azt az adatbázis dönti el
 * (`admin_check_new_host`): a lépések leírása a createHost.ts-ben van.
 *
 * - `ctx.supabase`: a HÍVÓ nevében dolgozik (az ő jogaival, az RLS rá is érvényes)
 * - `ctx.supabaseAdmin`: a titkos kulccsal dolgozik (mindent megtehet), csak a fiókhoz
 */
export default {
  fetch: withSupabase({ auth: 'user' }, (req, ctx) =>
    createHost(req, {
      async callAsCaller(fn, args) {
        const { error } = await ctx.supabase.rpc(fn, args);
        return error ? { message: error.message } : null;
      },

      async createAccount(email, password) {
        const { data, error } = await ctx.supabaseAdmin.auth.admin.createUser({
          email,
          password,
          // Nem küldünk megerősítő e-mailt: a fiókot az admin hozza létre
          email_confirm: true,
        });
        if (error) {
          return { error: { code: error.code, status: error.status, message: error.message } };
        }
        return { id: data.user.id };
      },

      async deleteAccount(id) {
        const { error } = await ctx.supabaseAdmin.auth.admin.deleteUser(id);
        return error ? { code: error.code, status: error.status, message: error.message } : null;
      },
    }),
  ),
};
```

### `supabase/functions/admin-create-host/createHost.ts`

```ts
/**
 * Új host létrehozása: az admin-create-host Edge Function logikája.
 *
 * Három lépés, mindig ebben a sorrendben:
 * 1. Az adatbázis ellenőrzi a HÍVÓ nevében, hogy admin-e (2FA-val), és hogy szabad-e az
 *    e-mail-cím és a név (`admin_check_new_host`). Amíg ez nem sikerült, a titkos kulccsal
 *    semmi nem történik.
 * 2. Létrejön a fiók e-mail-címmel és jelszóval (a titkos kulccsal, mert ehhez az kell).
 * 3. Az adatbázis a hívó nevében hosttá teszi a fiókot (`admin_make_host`), így a napló az
 *    admint mutatja módosítóként. Ha ez nem sikerül, a 2. lépésben létrehozott fiókot
 *    töröljük, hogy ne maradjon félkész fiók.
 *
 * A fájl szándékosan nem hív közvetlenül Supabase-t: amit a külvilágból használ, azt
 * paraméterként kapja (`CreateHostDeps`). Így a tesztek „ál” változattal futtathatják.
 */

/** A szerveroldali függvények, amelyeket a hívó (admin) nevében hívunk. */
export type CallerFunction = 'admin_check_new_host' | 'admin_make_host';

/** Egy szerveroldali függvény (RPC) hibájának lényege: a gépi kód (pl. `email_taken`). */
export type RpcError = { message: string };

/** A fiókkezelés (Supabase Auth) hibájának lényege. */
export type AccountError = { code?: string; status?: number; message: string };

/** Amit a függvény a külvilágból használ. A valódi változat az index.ts-ben van. */
export type CreateHostDeps = {
  /** Szerveroldali függvény hívása a hívó nevében (az ő jogaival). Hibánál a hibát adja */
  callAsCaller(fn: CallerFunction, args: Record<string, unknown>): Promise<RpcError | null>;
  /** Új fiók e-mail-címmel és jelszóval, megerősített e-mail-címmel (titkos kulccsal) */
  createAccount(email: string, password: string): Promise<{ id: string } | { error: AccountError }>;
  /** Egy fiók törlése (titkos kulccsal). Hibánál a hibát adja */
  deleteAccount(id: string): Promise<AccountError | null>;
};

/** A válasz hibakódjai (a törzsben: `{ "error": "<kód>" }`) és a HTTP állapotkódjuk. */
const ERROR_STATUS = {
  invalid_request: 400,
  forbidden: 403,
  email_invalid: 400,
  email_taken: 409,
  weak_password: 400,
  display_name_invalid: 400,
  display_name_reserved: 400,
  display_name_taken: 409,
  unknown: 500,
} as const;

export type CreateHostErrorCode = keyof typeof ERROR_STATUS;

/** Az adatbázis hibakódjai, amelyeket változatlanul továbbadunk az appnak. */
const DATABASE_ERRORS: readonly string[] = [
  'forbidden',
  'email_taken',
  'display_name_invalid',
  'display_name_reserved',
  'display_name_taken',
];

/** A Supabase Auth hibakódjai → a mi hibakódjaink. */
const ACCOUNT_ERRORS: Record<string, CreateHostErrorCode> = {
  email_exists: 'email_taken',
  email_address_invalid: 'email_invalid',
  validation_failed: 'email_invalid',
  weak_password: 'weak_password',
};

type NewHost = { email: string; password: string; displayName: string };

/** Hibaválasz a gépi kóddal. A személyes adatot (e-mail, jelszó) soha nem írjuk bele. */
function failure(code: CreateHostErrorCode): Response {
  return Response.json({ error: code }, { status: ERROR_STATUS[code] });
}

function fromRpcError(error: RpcError): CreateHostErrorCode {
  return DATABASE_ERRORS.includes(error.message)
    ? (error.message as CreateHostErrorCode)
    : 'unknown';
}

function fromAccountError(error: AccountError): CreateHostErrorCode {
  return (error.code && ACCOUNT_ERRORS[error.code]) || 'unknown';
}

/**
 * A kérés törzse: `{ email, password, displayName }`, mind szöveg. Az e-mail-cím kisbetűs
 * lesz, a név egységes (NFC, egyetlen szóközök, mint az appban). Ha valami hiányzik: `null`.
 */
async function readNewHost(req: Request): Promise<NewHost | null> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return null;
  }
  if (typeof body !== 'object' || body === null) {
    return null;
  }
  const { email, password, displayName } = body as Record<string, unknown>;
  if (typeof email !== 'string' || typeof password !== 'string') {
    return null;
  }
  if (typeof displayName !== 'string') {
    return null;
  }
  const host = {
    email: email.trim().toLowerCase(),
    password,
    displayName: displayName.normalize('NFC').trim().replace(/\s+/g, ' '),
  };
  return host.email && host.password && host.displayName ? host : null;
}

/** Az Edge Function kéréskezelője. Sikernél 201 és `{ id }`, hibánál `{ error }`. */
export async function createHost(req: Request, deps: CreateHostDeps): Promise<Response> {
  if (req.method !== 'POST') {
    return failure('invalid_request');
  }
  const host = await readNewHost(req);
  if (!host) {
    return failure('invalid_request');
  }

  // 1. Admin hívja-e (2FA-val), szabad-e az e-mail-cím és a név?
  const checkError = await deps.callAsCaller('admin_check_new_host', {
    new_email: host.email,
    new_display_name: host.displayName,
  });
  if (checkError) {
    return failure(fromRpcError(checkError));
  }

  // 2. A fiók létrehozása
  const created = await deps.createAccount(host.email, host.password);
  if ('error' in created) {
    const code = fromAccountError(created.error);
    if (code === 'unknown') {
      console.error('admin-create-host: a fiók nem jött létre', created.error.code);
    }
    return failure(code);
  }

  // 3. Hosttá tétel. Ha nem sikerül, a félkész fiókot töröljük.
  const makeError = await deps.callAsCaller('admin_make_host', {
    host_id: created.id,
    new_display_name: host.displayName,
  });
  if (makeError) {
    const deleteError = await deps.deleteAccount(created.id);
    if (deleteError) {
      console.error('admin-create-host: a félkész fiók nem törlődött', created.id);
    }
    return failure(fromRpcError(makeError));
  }

  return Response.json({ id: created.id }, { status: 201 });
}
```

### `supabase/functions/admin-create-host/createHost.test.ts`

```ts
import { assertEquals } from '@std/assert';

import {
  type AccountError,
  type CallerFunction,
  createHost,
  type CreateHostDeps,
  type RpcError,
} from './createHost.ts';

type Call = { step: string; args: unknown };

type FakeOptions = {
  /** Hibával tér vissza ez a szerveroldali függvény */
  rpcErrors?: Partial<Record<CallerFunction, RpcError>>;
  /** Hibával tér vissza a fiók létrehozása */
  createError?: AccountError;
};

/** „Ál” külvilág: minden hívást feljegyez, és a megadott hibákat adja. */
function fakeDeps({ rpcErrors = {}, createError }: FakeOptions = {}) {
  const calls: Call[] = [];
  const deps: CreateHostDeps = {
    callAsCaller(fn, args) {
      calls.push({ step: fn, args });
      return Promise.resolve(rpcErrors[fn] ?? null);
    },
    createAccount(email, password) {
      calls.push({ step: 'createAccount', args: { email, password } });
      return Promise.resolve(createError ? { error: createError } : { id: 'new-host-id' });
    },
    deleteAccount(id) {
      calls.push({ step: 'deleteAccount', args: id });
      return Promise.resolve(null);
    },
  };
  return { deps, calls, steps: () => calls.map((call) => call.step) };
}

function request(body: unknown, method = 'POST'): Request {
  return new Request('http://localhost/admin-create-host', {
    method,
    body: method === 'POST' ? JSON.stringify(body) : undefined,
  });
}

const NEW_HOST = {
  email: 'hajnal@aura.test',
  password: 'kx7q-m3vh-9twp-ra4e',
  displayName: 'Hajnal',
};

Deno.test('az admin létrehozza a hostot: ellenőrzés → fiók → hosttá tétel', async () => {
  const { deps, calls, steps } = fakeDeps();

  const response = await createHost(request(NEW_HOST), deps);

  assertEquals(response.status, 201);
  assertEquals(await response.json(), { id: 'new-host-id' });
  assertEquals(steps(), ['admin_check_new_host', 'createAccount', 'admin_make_host']);
  assertEquals(calls[2]?.args, { host_id: 'new-host-id', new_display_name: 'Hajnal' });
});

Deno.test('ha nem admin hívja, a fiók létre sem jön (403)', async () => {
  const { deps, steps } = fakeDeps({
    rpcErrors: { admin_check_new_host: { message: 'forbidden' } },
  });

  const response = await createHost(request(NEW_HOST), deps);

  assertEquals(response.status, 403);
  assertEquals(await response.json(), { error: 'forbidden' });
  assertEquals(steps(), ['admin_check_new_host']);
});

Deno.test('foglalt e-mail-címnél nem jön létre fiók (409)', async () => {
  const { deps, steps } = fakeDeps({
    rpcErrors: { admin_check_new_host: { message: 'email_taken' } },
  });

  const response = await createHost(request(NEW_HOST), deps);

  assertEquals(response.status, 409);
  assertEquals(await response.json(), { error: 'email_taken' });
  assertEquals(steps(), ['admin_check_new_host']);
});

Deno.test('foglalt névnél nem jön létre fiók (400)', async () => {
  const { deps, steps } = fakeDeps({
    rpcErrors: { admin_check_new_host: { message: 'display_name_reserved' } },
  });

  const response = await createHost(request(NEW_HOST), deps);

  assertEquals(response.status, 400);
  assertEquals(await response.json(), { error: 'display_name_reserved' });
  assertEquals(steps(), ['admin_check_new_host']);
});

Deno.test('a túl gyenge jelszót a fiókkezelés utasítja el (400)', async () => {
  const { deps, steps } = fakeDeps({
    createError: { code: 'weak_password', status: 422, message: 'Password is too weak' },
  });

  const response = await createHost(request(NEW_HOST), deps);

  assertEquals(response.status, 400);
  assertEquals(await response.json(), { error: 'weak_password' });
  assertEquals(steps(), ['admin_check_new_host', 'createAccount']);
});

Deno.test('ha közben más foglalta le az e-mail-címet: email_taken (409)', async () => {
  const { deps } = fakeDeps({
    createError: { code: 'email_exists', status: 422, message: 'already registered' },
  });

  const response = await createHost(request(NEW_HOST), deps);

  assertEquals(response.status, 409);
  assertEquals(await response.json(), { error: 'email_taken' });
});

Deno.test('ha a hosttá tétel nem sikerül, a félkész fiók törlődik', async () => {
  const { deps, calls, steps } = fakeDeps({
    rpcErrors: { admin_make_host: { message: 'display_name_taken' } },
  });

  const response = await createHost(request(NEW_HOST), deps);

  assertEquals(response.status, 409);
  assertEquals(await response.json(), { error: 'display_name_taken' });
  assertEquals(steps(), [
    'admin_check_new_host',
    'createAccount',
    'admin_make_host',
    'deleteAccount',
  ]);
  assertEquals(calls[3]?.args, 'new-host-id');
});

Deno.test('ismeretlen adatbázis-hibánál 500, és a félkész fiók törlődik', async () => {
  const { deps, steps } = fakeDeps({
    rpcErrors: { admin_make_host: { message: 'account_not_found' } },
  });

  const response = await createHost(request(NEW_HOST), deps);

  assertEquals(response.status, 500);
  assertEquals(await response.json(), { error: 'unknown' });
  assertEquals(steps().at(-1), 'deleteAccount');
});

Deno.test('az e-mail-cím kisbetűs lesz, a név egységes', async () => {
  const { deps, calls } = fakeDeps();

  await createHost(
    request({ ...NEW_HOST, email: '  Hajnal@Aura.TEST ', displayName: '  Hajnal   Csillag ' }),
    deps,
  );

  assertEquals(calls[0]?.args, {
    new_email: 'hajnal@aura.test',
    new_display_name: 'Hajnal Csillag',
  });
});

Deno.test('hiányos vagy hibás kérésnél semmit nem hív (400)', async () => {
  const bodies = [
    { ...NEW_HOST, email: '' },
    { ...NEW_HOST, password: 123 },
    { email: NEW_HOST.email, password: NEW_HOST.password },
    'nem objektum',
    null,
  ];
  for (const body of bodies) {
    const { deps, steps } = fakeDeps();
    const response = await createHost(request(body), deps);
    assertEquals(response.status, 400);
    assertEquals(await response.json(), { error: 'invalid_request' });
    assertEquals(steps(), []);
  }

  const { deps, steps } = fakeDeps();
  const response = await createHost(request(undefined, 'GET'), deps);
  assertEquals(response.status, 400);
  assertEquals(steps(), []);
});
```

### `supabase/config.jsonc` módosítás

A fájl legvégén a CLI által beírt `"functions"` blokkot (a `"functions": {` sortól a záró `},`-ig) cseréld le erre. A fájl utolsó sora (`}`) marad. A többi rész nem változik.

```jsonc
  // Edge Function-ök (9b. feladattól). Az `npx supabase functions new` veszi fel őket ide.
  "functions": {
    // Aura: új host létrehozása az admin dashboardról. A verify_jwt miatt csak bejelentkezett
    // felhasználó hívhatja; hogy admin-e (2FA-val), azt az adatbázis dönti el.
    "admin-create-host": {
      "enabled": true,
      "verify_jwt": true,
      "import_map": "./functions/admin-create-host/deno.json",
      "entrypoint": "./functions/admin-create-host/index.ts",
    },
  },
```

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

  # Az Edge Function-ök ellenőrzése Denóval: lint, típusellenőrzés, tesztek (9b. feladat).
  # Ugyanaz, mint helyben az npm run functions:check.
  functions:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: supabase/functions/admin-create-host
    steps:
      - uses: actions/checkout@v5

      - uses: denoland/setup-deno@v2
        with:
          deno-version: v2.x

      - name: Lint
        run: deno lint

      - name: Típusellenőrzés
        run: deno check index.ts

      - name: Tesztek
        run: deno test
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
        accountDisabled: 'A fiókodat az admin letiltotta. Ha szerinted ez tévedés, szólj neki.',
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
        twoFactor: 'Kétlépcsős azonosítás',
      },
      fields: {
        role: 'Szerepkör',
        isActive: 'Aktív',
        displayName: 'Név',
        maintenanceMode: 'Karbantartási mód',
        twoFactor: '2FA beállítva',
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
  hosts: {
    title: 'Hostok',
    description: 'Új host, letiltás, a 2FA visszaállítása',
    intro:
      'Itt hozhatsz létre új hostot, és itt tilthatod le. Ha egy host elveszti a telefonját, itt állíthatod vissza a kétlépcsős azonosítását (2FA).',
    add: 'Új host',
    empty: 'Még nincs host. Hozd létre az elsőt az „Új host” gombbal.',
    active: 'Aktív',
    inactive: 'Letiltva',
    twoFactorOn: '2FA: beállítva',
    twoFactorOff: '2FA: még nincs beállítva',
    lastSignIn: 'Utoljára belépett: {{date}}',
    neverSignedIn: 'Még nem lépett be',
    resetTwoFactor: '2FA visszaállítása',
    deactivate: 'Letiltás',
    reactivate: 'Újraaktiválás',
    resetConfirm: {
      title: 'Visszaállítod {{name}} 2FA-ját?',
      message:
        '{{name}} minden telefonon kijelentkezik, és a következő belépéskor új hitelesítő appot állít be. A jelszava nem változik.',
      confirm: 'Visszaállítás',
    },
    deactivateConfirm: {
      title: 'Letiltod {{name}} fiókját?',
      message:
        '{{name}} minden telefonon kijelentkezik, és amíg újra nem aktiválod, nem tud belépni. A fiókja és a beszélgetései megmaradnak.',
      confirm: 'Letiltás',
    },
    new: {
      title: 'Új host',
      intro:
        'Az új host ezzel az e-mail-címmel és jelszóval lép be (Beállítások → 7 koppintás a Verzió sorra), és az első belépéskor beállítja a kétlépcsős azonosítást.',
      name: 'Név',
      email: 'E-mail-cím',
      password: 'Kezdő jelszó',
      rollPassword: '🎲 Másik jelszó',
      rollPasswordLabel: 'Másik véletlen jelszó',
      handOver: 'Személyesen vagy biztonságos csatornán add át a hostnak, ne e-mailben.',
      submit: 'Host létrehozása',
      created: '✅ {{name}} létrejött',
      createdIntro: 'Add át neki ezeket az adatokat. A jelszót később már nem látod.',
      done: 'Kész',
      errors: {
        emailRequired: 'Add meg az e-mail-címet.',
        emailInvalid: 'Ez nem érvényes e-mail-cím.',
        emailTaken: 'Ezzel az e-mail-címmel már van fiók.',
        weakPassword: 'A szerver túl gyengének találta a jelszót. Kérj egy másikat.',
      },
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
        accountDisabled:
          'The admin has disabled your account. If you think this is a mistake, let them know.',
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
        twoFactor: 'Two-step verification',
      },
      fields: {
        role: 'Role',
        isActive: 'Active',
        displayName: 'Name',
        maintenanceMode: 'Maintenance mode',
        twoFactor: '2FA set up',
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
  hosts: {
    title: 'Hosts',
    description: 'New host, disabling, resetting 2FA',
    intro:
      'Create new hosts and disable them here. If a host loses their phone, you can reset their two-step verification (2FA) here.',
    add: 'New host',
    empty: 'No hosts yet. Create the first one with the “New host” button.',
    active: 'Active',
    inactive: 'Disabled',
    twoFactorOn: '2FA: set up',
    twoFactorOff: '2FA: not set up yet',
    lastSignIn: 'Last sign-in: {{date}}',
    neverSignedIn: 'Has not signed in yet',
    resetTwoFactor: 'Reset 2FA',
    deactivate: 'Disable',
    reactivate: 'Reactivate',
    resetConfirm: {
      title: 'Reset 2FA for {{name}}?',
      message:
        '{{name}} will be signed out on every phone and will set up a new authenticator app at the next sign-in. The password stays the same.',
      confirm: 'Reset',
    },
    deactivateConfirm: {
      title: 'Disable the account of {{name}}?',
      message:
        '{{name}} will be signed out on every phone and cannot sign in until you reactivate the account. The account and its conversations are kept.',
      confirm: 'Disable',
    },
    new: {
      title: 'New host',
      intro:
        'The new host signs in with this email and password (Settings → tap the Version row 7 times) and sets up two-step verification at the first sign-in.',
      name: 'Name',
      email: 'Email',
      password: 'Initial password',
      rollPassword: '🎲 Another password',
      rollPasswordLabel: 'Another random password',
      handOver: 'Hand it over in person or through a secure channel, not by email.',
      submit: 'Create host',
      created: '✅ {{name}} has been created',
      createdIntro: 'Hand these details over. You will not see the password again.',
      done: 'Done',
      errors: {
        emailRequired: 'Enter the email address.',
        emailInvalid: 'This is not a valid email address.',
        emailTaken: 'There is already an account with this email address.',
        weakPassword: 'The server found the password too weak. Get another one.',
      },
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
        accountDisabled:
          'Der Admin hat dein Konto gesperrt. Wenn du denkst, dass das ein Fehler ist, melde dich beim Admin.',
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
        twoFactor: 'Zwei-Faktor-Authentifizierung',
      },
      fields: {
        role: 'Rolle',
        isActive: 'Aktiv',
        displayName: 'Name',
        maintenanceMode: 'Wartungsmodus',
        twoFactor: '2FA eingerichtet',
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
  hosts: {
    title: 'Hosts',
    description: 'Neuer Host, Sperren, 2FA zurücksetzen',
    intro:
      'Hier legst du neue Hosts an und sperrst sie. Wenn ein Host sein Handy verliert, kannst du hier die Zwei-Faktor-Authentifizierung (2FA) zurücksetzen.',
    add: 'Neuer Host',
    empty: 'Noch keine Hosts. Lege den ersten mit „Neuer Host“ an.',
    active: 'Aktiv',
    inactive: 'Gesperrt',
    twoFactorOn: '2FA: eingerichtet',
    twoFactorOff: '2FA: noch nicht eingerichtet',
    lastSignIn: 'Zuletzt angemeldet: {{date}}',
    neverSignedIn: 'Noch nie angemeldet',
    resetTwoFactor: '2FA zurücksetzen',
    deactivate: 'Sperren',
    reactivate: 'Entsperren',
    resetConfirm: {
      title: '2FA von {{name}} zurücksetzen?',
      message:
        '{{name}} wird auf allen Handys abgemeldet und richtet bei der nächsten Anmeldung eine neue Authenticator-App ein. Das Passwort bleibt gleich.',
      confirm: 'Zurücksetzen',
    },
    deactivateConfirm: {
      title: 'Konto von {{name}} sperren?',
      message:
        '{{name}} wird auf allen Handys abgemeldet und kann sich nicht anmelden, bis du das Konto entsperrst. Das Konto und die Gespräche bleiben erhalten.',
      confirm: 'Sperren',
    },
    new: {
      title: 'Neuer Host',
      intro:
        'Der neue Host meldet sich mit dieser E-Mail-Adresse und diesem Passwort an (Einstellungen → 7-mal auf die Zeile „Version“ tippen) und richtet bei der ersten Anmeldung die Zwei-Faktor-Authentifizierung ein.',
      name: 'Name',
      email: 'E-Mail-Adresse',
      password: 'Startpasswort',
      rollPassword: '🎲 Anderes Passwort',
      rollPasswordLabel: 'Anderes zufälliges Passwort',
      handOver: 'Gib es persönlich oder über einen sicheren Kanal weiter, nicht per E-Mail.',
      submit: 'Host anlegen',
      created: '✅ {{name}} wurde angelegt',
      createdIntro: 'Gib diese Daten weiter. Das Passwort siehst du später nicht mehr.',
      done: 'Fertig',
      errors: {
        emailRequired: 'Gib die E-Mail-Adresse ein.',
        emailInvalid: 'Das ist keine gültige E-Mail-Adresse.',
        emailTaken: 'Mit dieser E-Mail-Adresse gibt es schon ein Konto.',
        weakPassword: 'Der Server findet das Passwort zu schwach. Hol dir ein anderes.',
      },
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

### `src/infrastructure/supabase/errors.ts`

```ts
import {
  FunctionsFetchError,
  FunctionsHttpError,
  isAuthApiError,
  isAuthRetryableFetchError,
} from '@supabase/supabase-js';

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

/**
 * Egy Edge Function hívásának (`supabase.functions.invoke`) hibáját AppError-rá alakítja.
 *
 * A mi függvényeink a hiba gépi kódját a válasz törzsében küldik: `{ "error": "email_taken" }`.
 * Ez lesz az AppError `message`-e, így a data réteg pontosan tudja, mi történt. A kategória
 * (`code`) az állapotkódból jön, mint a `fromPostgrestError`-nál.
 */
export async function fromFunctionsError(error: unknown): Promise<AppError> {
  // A kérés el sem jutott a függvényig (nincs internet, vagy lejárt az időkorlát)
  if (error instanceof FunctionsFetchError) {
    return new AppError('NETWORK', error.message, error);
  }
  if (error instanceof FunctionsHttpError) {
    const response = error.context as Response;
    const message = (await readErrorCode(response)) ?? error.message;
    switch (response.status) {
      case 401:
        return new AppError('UNAUTHORIZED', message, error);
      case 403:
        return new AppError('FORBIDDEN', message, error);
      case 404:
        return new AppError('NOT_FOUND', message, error);
      case 429:
        return new AppError('RATE_LIMITED', message, error);
      default:
        return new AppError('UNKNOWN', message, error);
    }
  }
  return AppError.from(error);
}

/** A válasz törzséből a hiba gépi kódja (`{ "error": "…" }`), ha van. */
async function readErrorCode(response: Response): Promise<string | null> {
  try {
    const body: unknown = await response.json();
    if (typeof body === 'object' && body !== null && 'error' in body) {
      return typeof body.error === 'string' ? body.error : null;
    }
  } catch {
    // Nem JSON a válasz (pl. a Supabase saját hibaoldala): a kód ismeretlen
  }
  return null;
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
import {
  AuthApiError,
  AuthRetryableFetchError,
  FunctionsFetchError,
  FunctionsHttpError,
} from '@supabase/supabase-js';

import { fromAuthError, fromFunctionsError, fromPostgrestError } from './errors';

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

describe('fromFunctionsError', () => {
  /** Egy Edge Function válasza: állapotkód és törzs (a `response.json()` ezt adja). */
  function httpError(status: number, body: unknown) {
    return new FunctionsHttpError({
      status,
      json: async () => {
        if (body === undefined) {
          throw new SyntaxError('Unexpected end of JSON input');
        }
        return body;
      },
    });
  }

  it('hálózati hiba → NETWORK', async () => {
    const error = await fromFunctionsError(new FunctionsFetchError(new TypeError('offline')));
    expect(error.code).toBe('NETWORK');
  });

  it('a válasz hibakódja lesz az üzenet, a kategória az állapotkódból jön', async () => {
    await expect(
      fromFunctionsError(httpError(409, { error: 'email_taken' })),
    ).resolves.toMatchObject({ code: 'UNKNOWN', message: 'email_taken' });
    await expect(fromFunctionsError(httpError(403, { error: 'forbidden' }))).resolves.toMatchObject(
      {
        code: 'FORBIDDEN',
        message: 'forbidden',
      },
    );
    await expect(fromFunctionsError(httpError(401, {}))).resolves.toMatchObject({
      code: 'UNAUTHORIZED',
    });
  });

  it('ha a törzs nem JSON, a kód ismeretlen, de a kategória megvan', async () => {
    const error = await fromFunctionsError(httpError(429, undefined));
    expect(error.code).toBe('RATE_LIMITED');
    expect(error.message).not.toBe('');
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
 * Ezek a bejegyzések egy felhasználóról szólnak: a profil változása, és a 2FA visszaállítása
 * (`mfa_factors`, 9b. feladat). A sor azonosítója itt a felhasználóé.
 */
const USER_TABLES = new Set(['profiles', 'mfa_factors']);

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
 * Kiről vagy miről szól a bejegyzés? Ha egy felhasználóról (pl. profil), a neve (ha nincs
 * neve, az azonosítója eleje), más táblánál a sor azonosítója, az egysoros tábláknál semmi.
 */
export function auditSubject(entry: AuditEntry): string | null {
  if (USER_TABLES.has(entry.table)) {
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

  it('a 2FA visszaállításánál is a felhasználó neve', () => {
    const entry = makeEntry({
      table: 'mfa_factors',
      oldData: { display_name: 'Napsugár', two_factor: true },
      newData: { display_name: 'Napsugár', two_factor: false },
    });

    expect(auditSubject(entry)).toBe('Napsugár');
    expect(auditChanges(entry)).toEqual([{ field: 'two_factor', from: true, to: false }]);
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
    case 'mfa_factors':
      return t('admin.auditLog.tables.twoFactor');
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
    case 'two_factor':
      return t('admin.auditLog.fields.twoFactor');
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

  it('a host-műveleteket is olvashatóan mutatja (9b. feladat)', async () => {
    const services = adminServices([
      // Az admin visszaállította Napsugár 2FA-ját
      makeAuditEntry({
        id: 1,
        actorId: 'admin-1',
        actorName: 'Hajnal',
        table: 'mfa_factors',
        oldData: { display_name: 'Napsugár', two_factor: true },
        newData: { display_name: 'Napsugár', two_factor: false },
      }),
      // Az admin letiltotta
      makeAuditEntry({
        id: 2,
        actorId: 'admin-1',
        actorName: 'Hajnal',
        oldData: { id: 'host-1', role: 'host', display_name: 'Napsugár', is_active: true },
        newData: { id: 'host-1', role: 'host', display_name: 'Napsugár', is_active: false },
      }),
    ]);

    await renderWithProviders(<AuditLogScreen />, { services });

    expect(await screen.findByText('Kétlépcsős azonosítás: Napsugár')).toBeTruthy();
    expect(screen.getByText('2FA beállítva: igen → nem')).toBeTruthy();
    expect(screen.getByText('Profil: Napsugár')).toBeTruthy();
    expect(screen.getByText('Aktív: igen → nem')).toBeTruthy();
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
  /** Aktív-e a fiók. A letiltott munkatárs nem léphet be (9b. feladat). */
  isActive: boolean;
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

### `src/features/profile/data/supabaseProfileRepository.ts`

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
        .select('id, role, display_name, is_active')
        .eq('id', userId)
        // 0 sor esetén null-t ad (a `.single()` hibát dobna)
        .maybeSingle();
      if (error) {
        throw fromPostgrestError(error, status);
      }
      return data
        ? {
            id: data.id,
            role: data.role,
            displayName: data.display_name,
            isActive: data.is_active,
          }
        : null;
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
      data: { id: 'u1', role: 'anonymous', display_name: 'Csendes Bagoly', is_active: true },
      error: null,
      status: 200,
    });

    await expect(repository.getProfile('u1')).resolves.toEqual({
      id: 'u1',
      role: 'anonymous',
      displayName: 'Csendes Bagoly',
      isActive: true,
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
 * Belépés után ellenőrzi, hogy a fiók tényleg munkatársi-e (host vagy admin), és nincs-e
 * letiltva. Ha nem munkatársi (pl. az admin elfelejtette beállítani a szerepkört), vagy az admin
 * letiltotta, kijelentkezik, és `AppError('FORBIDDEN')`-t dob (`not_staff` vagy
 * `account_disabled`): egy ilyen fiók ne kerüljön az anonim felhasználók közé.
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
      if (!profile.isActive) {
        await auth.signOut();
        throw new AppError('FORBIDDEN', 'account_disabled');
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
  | 'accountDisabled'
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
        return error.message === 'account_disabled' ? 'accountDisabled' : 'notStaff';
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

  it('letiltott munkatársnál kijelentkezik, és szól', async () => {
    // Az admin letiltotta a hostot (9b. feladat)
    const account = makeStaffAccount({
      profile: makeProfile({
        id: 'host-1',
        role: 'host',
        displayName: 'Napsugár',
        isActive: false,
      }),
    });
    const services = createFakeServices({ staff: [account] });
    await renderWithProviders(<StaffLoginScreen />, { services });

    await signIn('host@aura.test', 'jelszo-12345');

    expect(await screen.findByText(/A fiókodat az admin letiltotta/)).toBeTruthy();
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
 * - `loading`: még nem tudjuk (induláskor ilyenkor a splash látszik), vagy épp kijelentkezünk;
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
  // Az admin letiltotta ezt a munkatársat (9b. feladat): őt is kijelentkeztetjük. Ha épp most
  // lépett be, a belépési képernyő meg is írja, miért (useStaffSignIn).
  const accountDisabled =
    session.status === 'signedIn' &&
    profile.data != null &&
    isStaffRole(profile.data.role) &&
    !profile.data.isActive;

  useEffect(() => {
    if (accountMissing || accountDisabled) {
      void auth.signOut();
    }
  }, [accountMissing, accountDisabled, auth]);

  switch (session.status) {
    case 'loading':
      return { status: 'loading' };
    case 'unreachable':
      return { status: 'error', retry };
    case 'signedOut':
      return { status: 'onboarding' };
    case 'signedIn':
      if (profile.data) {
        const { role, displayName, isActive } = profile.data;
        // Munkatárs: csak 2FA-val (aal2) léphet tovább. Nevet az admin ad neki, nem az onboarding.
        // A karbantartás rá nem vonatkozik: így az admin ki is tudja kapcsolni.
        if (isStaffRole(role)) {
          // Letiltva: amíg a kijelentkezés tart, nem lép tovább (a belépési képernyő marad)
          if (!isActive) {
            return { status: 'loading' };
          }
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

  it('az admin letiltotta a munkatársat: kijelentkezik, és onboarding jön', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ role: 'host', displayName: 'Napsugár', isActive: false }),
      aal: 'aal2',
    });

    const { result } = await renderHookWithProviders(() => useAppGate(), { services });

    await waitFor(() => {
      expect(result.current.status).toBe('onboarding');
    });
    expect(services.auth.signOut).toHaveBeenCalledTimes(1);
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

### `src/features/host-management/domain/HostManagement.ts`

```ts
import { AppError } from '@/core/errors/AppError';

/** Egy host az admin hostlistájában. */
export type HostAccount = {
  id: string;
  /** Ezzel lép be (csak az admin látja) */
  email: string;
  displayName: string;
  /** Letiltott hostnál `false`: nem léphet be, és semmihez nem fér hozzá */
  isActive: boolean;
  /** Be van-e már állítva a hitelesítő appja (2FA) */
  twoFactorEnabled: boolean;
  /** Mikor jött létre (ISO formátumú időpont) */
  createdAt: string;
  /** Mikor lépett be utoljára. `null`, ha még soha */
  lastSignInAt: string | null;
};

/** Egy új host adatai: a név és az e-mail-cím már egységesítve (lásd newHost.ts). */
export type NewHost = {
  displayName: string;
  email: string;
  /** A kezdő jelszó (az app generálja, az admin adja át a hostnak) */
  password: string;
};

/**
 * Miért nem jött létre az új host? A név problémáit a profil `DisplayNameError`-ja jelzi
 * (ugyanazok, mint a névváltoztatásnál), ez a többi.
 */
export type NewHostProblem = 'emailInvalid' | 'emailTaken' | 'weakPassword';

/** A szerver elutasította az új host e-mail-címét vagy jelszavát. */
export class NewHostError extends AppError {
  readonly problem: NewHostProblem;

  constructor(problem: NewHostProblem, originalError?: unknown) {
    super('VALIDATION', problem, originalError);
    this.name = 'NewHostError';
    this.problem = problem;
  }
}

/**
 * A hostok kezelése az admin dashboardon. Csak az admin teheti meg, 2FA-val: másnál a szerver
 * elutasítja (`AppError('FORBIDDEN')`). Minden módosítás bekerül a naplóba.
 */
export interface HostManagement {
  /** A hostok, az aktívak elöl, név szerint */
  listHosts(): Promise<HostAccount[]>;
  /**
   * Új host létrehozása, az azonosítójával tér vissza. Elutasított adatnál `NewHostError`-t
   * (e-mail-cím, jelszó) vagy `DisplayNameError`-t (név) dob.
   */
  createHost(host: NewHost): Promise<string>;
  /** Letiltás (minden eszközén kijelentkezik) vagy újraaktiválás */
  setActive(hostId: string, active: boolean): Promise<void>;
  /** A 2FA visszaállítása: minden eszközén kijelentkezik, és újra beállítja a hitelesítő appot */
  resetTwoFactor(hostId: string): Promise<void>;
}

// A HostManagement felvétele az app szolgáltatásai közé (lásd core/di/ServiceProvider.tsx)
declare module '@/core/di/ServiceProvider' {
  interface Services {
    hosts: HostManagement;
  }
}
```

### `src/features/host-management/domain/newHost.ts`

```ts
/**
 * Az új host adatainak szabályai: a kezdő jelszó és az e-mail-cím. (A név szabályai a
 * profilban vannak: `validateDisplayName`.)
 */

/**
 * A kezdő jelszó jelei: kisbetűk és számjegyek, a könnyen összetéveszthetők (i, l, o, 0)
 * nélkül. Pontosan 32 jel, így egy véletlen bájtból torzítás nélkül választhatunk (256 / 32).
 */
const PASSWORD_ALPHABET = 'abcdefghjkmnpqrstuvwxyz123456789';
const PASSWORD_DIGITS = '123456789';
const PASSWORD_LETTERS = 'abcdefghjkmnpqrstuvwxyz';

/** 4 csoport, csoportonként 4 jel (pl. `kx7q-m3vh-9twp-ra4e`): 80 bitnyi véletlen. */
const PASSWORD_GROUPS = 4;
const PASSWORD_GROUP_LENGTH = 4;

/**
 * Véletlen kezdő jelszó egy új hostnak, pl. `kx7q-m3vh-9twp-ra4e`. Könnyű felolvasni és
 * begépelni, és megfelel a szerver szabályának (legalább 12 karakter, betű és szám is).
 *
 * @param randomBytes véletlen bájtok forrása: az appban az `expo-crypto` `getRandomBytes`-a
 *   (kriptográfiailag biztonságos), a tesztben egy kiszámítható változat
 */
export function generateHostPassword(randomBytes: (count: number) => Uint8Array): string {
  const length = PASSWORD_GROUPS * PASSWORD_GROUP_LENGTH;
  // A végén két tartalék bájt, ha javítani kell (lásd lent)
  const bytes = randomBytes(length + 2);
  const pick = (from: string, index: number) => from[(bytes[index] ?? 0) % from.length] ?? '';

  const chars = Array.from({ length }, (_, index) => pick(PASSWORD_ALPHABET, index));

  // A szerver betűt ÉS számot is kér. Ha véletlenül csak az egyik lett, egy jelet kicserélünk.
  const hasDigit = chars.some((char) => PASSWORD_DIGITS.includes(char));
  const hasLetter = chars.some((char) => PASSWORD_LETTERS.includes(char));
  const position = (bytes[length] ?? 0) % length;
  if (!hasDigit) {
    chars[position] = pick(PASSWORD_DIGITS, length + 1);
  } else if (!hasLetter) {
    chars[position] = pick(PASSWORD_LETTERS, length + 1);
  }

  const groups = [];
  for (let start = 0; start < length; start += PASSWORD_GROUP_LENGTH) {
    groups.push(chars.slice(start, start + PASSWORD_GROUP_LENGTH).join(''));
  }
  return groups.join('-');
}

/** Miért nem jó az e-mail-cím? */
export type EmailProblem = 'required' | 'invalid';

export type EmailCheck = { ok: true; email: string } | { ok: false; problem: EmailProblem };

/**
 * Durva formai ellenőrzés: van benne `@`, előtte és utána is valami, és a végén egy pont után
 * a tartomány (pl. `.hu`). A pontos ellenőrzést a szerver végzi.
 */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Az e-mail-cím ellenőrzése. Ha jó, kisbetűsítve, a szélein a szóközök nélkül adja vissza. */
export function validateEmail(raw: string): EmailCheck {
  const email = raw.trim().toLowerCase();
  if (!email) {
    return { ok: false, problem: 'required' };
  }
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return { ok: false, problem: 'invalid' };
  }
  return { ok: true, email };
}
```

### `src/features/host-management/domain/newHost.test.ts`

```ts
import { generateHostPassword, validateEmail } from './newHost';

/** Kiszámítható „véletlen” bájtok: a megadott értékeket ismétli. */
function bytesOf(...values: number[]) {
  return (count: number) =>
    Uint8Array.from({ length: count }, (_, index) => values[index % values.length] ?? 0);
}

describe('generateHostPassword', () => {
  it('4 × 4 jel kötőjellel, csak kisbetű és számjegy', () => {
    const password = generateHostPassword(bytesOf(0, 7, 23, 31, 9));

    expect(password).toMatch(/^[a-z1-9]{4}-[a-z1-9]{4}-[a-z1-9]{4}-[a-z1-9]{4}$/);
  });

  it('a bájtokból egyenletesen választ (a 32 jel közül)', () => {
    // 0 → 'a', 31 → '9', 32 → újra 'a' (a maradékos osztás miatt)
    expect(generateHostPassword(bytesOf(0, 31, 32, 63))).toBe('a9a9-a9a9-a9a9-a9a9');
  });

  it('ha véletlenül egy szám sem lett, egy jelet számra cserél', () => {
    const password = generateHostPassword(bytesOf(0));

    expect(password).toBe('1aaa-aaaa-aaaa-aaaa');
  });

  it('ha véletlenül csak számok lettek, egy jelet betűre cserél', () => {
    // A 23 a „1” helye a jelkészletben: minden jel szám lenne
    const password = generateHostPassword(bytesOf(23));

    expect(password).toMatch(/[a-z]/);
    expect(password).toMatch(/[1-9]/);
  });

  it('megfelel a szerver jelszószabályának: legalább 12 karakter, betű és szám is', () => {
    for (let seed = 0; seed < 50; seed += 1) {
      const password = generateHostPassword(bytesOf(seed, seed * 7 + 3, seed * 13 + 5));
      expect(password.length).toBeGreaterThanOrEqual(12);
      expect(password).toMatch(/[a-z]/);
      expect(password).toMatch(/[1-9]/);
    }
  });
});

describe('validateEmail', () => {
  it('a jó címet kisbetűsítve, szóközök nélkül adja vissza', () => {
    expect(validateEmail('  Hajnal@Aura.TEST ')).toEqual({ ok: true, email: 'hajnal@aura.test' });
  });

  it('üres címnél: required', () => {
    expect(validateEmail('   ')).toEqual({ ok: false, problem: 'required' });
  });

  it.each(['hajnal', 'hajnal@', '@aura.test', 'hajnal@aura', 'haj nal@aura.test'])(
    'formailag hibás cím: %s',
    (email) => {
      expect(validateEmail(email)).toEqual({ ok: false, problem: 'invalid' });
    },
  );
});
```

### `src/features/host-management/data/supabaseHostManagement.ts`

```ts
import type { SupabaseClient } from '@supabase/supabase-js';

import { DisplayNameError, type DisplayNameProblem } from '@/features/profile/domain/displayName';
import type { Database } from '@/infrastructure/supabase/database.types';
import { fromFunctionsError, fromPostgrestError } from '@/infrastructure/supabase/errors';

import {
  type HostAccount,
  type HostManagement,
  NewHostError,
  type NewHostProblem,
} from '../domain/HostManagement';

/** Az `admin_hosts` függvény egy sora, ahogy a szervertől jön. */
type HostRow = Database['public']['Functions']['admin_hosts']['Returns'][number];

/** Az `admin-create-host` Edge Function hibakódjai → a mi problémakódjaink. */
const NEW_HOST_PROBLEMS: Record<string, NewHostProblem> = {
  email_invalid: 'emailInvalid',
  email_taken: 'emailTaken',
  weak_password: 'weakPassword',
};

const DISPLAY_NAME_PROBLEMS: Record<string, DisplayNameProblem> = {
  display_name_invalid: 'invalid',
  display_name_reserved: 'reserved',
  display_name_taken: 'taken',
};

/**
 * Egy host az app fogalmaira fordítva. A generált típus szerint minden mező kötelező, de a
 * név és az utolsó belépés lehet üres, ezért ott `??` áll.
 */
function toHostAccount(row: HostRow): HostAccount {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name ?? '',
    isActive: row.is_active,
    twoFactorEnabled: row.two_factor_enabled,
    createdAt: row.created_at,
    lastSignInAt: row.last_sign_in_at ?? null,
  };
}

/**
 * A HostManagement megvalósítása Supabase-zel.
 *
 * - A lista, a letiltás és a 2FA visszaállítása szerveroldali függvény (RPC): mindegyik maga
 *   ellenőrzi, hogy admin hívja-e, 2FA-val (ha nem: 403, abból `AppError('FORBIDDEN')`).
 * - Az új host az `admin-create-host` Edge Function: a fiók létrehozásához a Supabase titkos
 *   kulcsa kell, ami nem lehet az appban.
 */
export function createSupabaseHostManagement(supabase: SupabaseClient<Database>): HostManagement {
  return {
    async listHosts() {
      const { data, error, status } = await supabase.rpc('admin_hosts');
      if (error) {
        throw fromPostgrestError(error, status);
      }
      return data.map(toHostAccount);
    },

    async createHost(host) {
      const { data, error } = await supabase.functions.invoke<{ id: string }>('admin-create-host', {
        body: host,
      });
      if (error || !data) {
        const appError = await fromFunctionsError(error);
        const problem = NEW_HOST_PROBLEMS[appError.message];
        if (problem) {
          throw new NewHostError(problem, appError);
        }
        const nameProblem = DISPLAY_NAME_PROBLEMS[appError.message];
        if (nameProblem) {
          throw new DisplayNameError(nameProblem, appError);
        }
        throw appError;
      }
      return data.id;
    },

    async setActive(hostId, active) {
      const { error, status } = await supabase.rpc('admin_set_host_active', {
        host_id: hostId,
        active,
      });
      if (error) {
        throw fromPostgrestError(error, status);
      }
    },

    async resetTwoFactor(hostId) {
      const { error, status } = await supabase.rpc('admin_reset_host_two_factor', {
        host_id: hostId,
      });
      if (error) {
        throw fromPostgrestError(error, status);
      }
    },
  };
}
```

### `src/features/host-management/data/supabaseHostManagement.test.ts`

```ts
import {
  FunctionsFetchError,
  FunctionsHttpError,
  type SupabaseClient,
} from '@supabase/supabase-js';

import { AppError } from '@/core/errors/AppError';
import { DisplayNameError } from '@/features/profile/domain/displayName';
import type { Database } from '@/infrastructure/supabase/database.types';

import { NewHostError } from '../domain/HostManagement';
import { createSupabaseHostManagement } from './supabaseHostManagement';

/** A Supabase válaszának alakja: adat VAGY hiba, és az állapotkód. */
type FakeResponse = {
  data: unknown;
  error: unknown;
  status?: number;
};

/**
 * Egy „ál” Supabase kliens, ami mindig a megadott választ adja (az `rpc` és a
 * `functions.invoke` is). Hogy a szerver tényleg csak az adminnak válaszol, azt a pgTAP és a
 * Deno tesztek ellenőrzik; itt csak az átalakítást.
 */
function fakeSupabase(response: FakeResponse) {
  const client = {
    rpc: jest.fn(async () => response),
    functions: { invoke: jest.fn(async () => response) },
  };
  return {
    client,
    hosts: createSupabaseHostManagement(client as unknown as SupabaseClient<Database>),
  };
}

/** Az Edge Function hibaválasza: állapotkód és `{ error: '<kód>' }`. */
function functionError(status: number, code: string) {
  return new FunctionsHttpError({ status, json: async () => ({ error: code }) });
}

const NEW_HOST = {
  displayName: 'Hajnal',
  email: 'hajnal@aura.test',
  password: 'kx7q-m3vh-9twp-ra4e',
};

describe('supabaseHostManagement', () => {
  it('listHosts: az adatbázis oszlopait az app fogalmaira fordítja', async () => {
    const { client, hosts } = fakeSupabase({
      data: [
        {
          id: 'host-1',
          email: 'host@aura.test',
          display_name: 'Napsugár',
          is_active: true,
          two_factor_enabled: false,
          created_at: '2026-12-01T10:00:00+00:00',
          last_sign_in_at: null,
        },
      ],
      error: null,
      status: 200,
    });

    await expect(hosts.listHosts()).resolves.toEqual([
      {
        id: 'host-1',
        email: 'host@aura.test',
        displayName: 'Napsugár',
        isActive: true,
        twoFactorEnabled: false,
        createdAt: '2026-12-01T10:00:00+00:00',
        lastSignInAt: null,
      },
    ]);
    expect(client.rpc).toHaveBeenCalledWith('admin_hosts');
  });

  it('listHosts: ha nem admin hívja (403), FORBIDDEN kódú AppError', async () => {
    const { hosts } = fakeSupabase({
      data: null,
      error: { message: 'forbidden', code: '42501' },
      status: 403,
    });

    await expect(hosts.listHosts()).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('createHost: az Edge Functiont hívja, és az új host azonosítóját adja', async () => {
    const { client, hosts } = fakeSupabase({ data: { id: 'new-host' }, error: null });

    await expect(hosts.createHost(NEW_HOST)).resolves.toBe('new-host');
    expect(client.functions.invoke).toHaveBeenCalledWith('admin-create-host', { body: NEW_HOST });
  });

  it.each([
    [409, 'email_taken', 'emailTaken'],
    [400, 'email_invalid', 'emailInvalid'],
    [400, 'weak_password', 'weakPassword'],
  ])('createHost: %i %s → NewHostError(%s)', async (status, code, problem) => {
    const { hosts } = fakeSupabase({ data: null, error: functionError(status, code) });

    const error = await hosts.createHost(NEW_HOST).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(NewHostError);
    expect(error).toMatchObject({ problem });
  });

  it.each([
    [409, 'display_name_taken', 'taken'],
    [400, 'display_name_reserved', 'reserved'],
    [400, 'display_name_invalid', 'invalid'],
  ])('createHost: %i %s → DisplayNameError(%s)', async (status, code, problem) => {
    const { hosts } = fakeSupabase({ data: null, error: functionError(status, code) });

    const error = await hosts.createHost(NEW_HOST).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(DisplayNameError);
    expect(error).toMatchObject({ problem });
  });

  it('createHost: ha nem admin hívja, FORBIDDEN; hálózati hibánál NETWORK', async () => {
    const forbidden = fakeSupabase({ data: null, error: functionError(403, 'forbidden') });
    await expect(forbidden.hosts.createHost(NEW_HOST)).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });

    const offline = fakeSupabase({
      data: null,
      error: new FunctionsFetchError(new TypeError('Network request failed')),
    });
    const error = await offline.hosts.createHost(NEW_HOST).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ code: 'NETWORK' });
  });

  it('setActive és resetTwoFactor: a megfelelő függvényt hívja a host azonosítójával', async () => {
    const { client, hosts } = fakeSupabase({ data: null, error: null, status: 204 });

    await hosts.setActive('host-1', false);
    await hosts.resetTwoFactor('host-1');

    expect(client.rpc).toHaveBeenNthCalledWith(1, 'admin_set_host_active', {
      host_id: 'host-1',
      active: false,
    });
    expect(client.rpc).toHaveBeenNthCalledWith(2, 'admin_reset_host_two_factor', {
      host_id: 'host-1',
    });
  });

  it('setActive: a szerver hibáját AppError-rá alakítja', async () => {
    const { hosts } = fakeSupabase({
      data: null,
      error: { message: 'forbidden', code: '42501' },
      status: 403,
    });

    await expect(hosts.setActive('host-1', true)).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
});
```

### `src/features/host-management/application/hostQueries.ts`

```ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useServices } from '@/core/di/ServiceProvider';
import { adminKeys } from '@/features/admin/application/adminQueries';

import type { NewHost } from '../domain/HostManagement';

/** A hostok lekérdezéseinek kulcsai a gyorsítótárban. */
export const hostKeys = {
  all: ['hosts'] as const,
  list: () => ['hosts', 'list'] as const,
};

/**
 * A hostok listája. A `staleTime: 0` miatt a képernyő minden megnyitásakor frissül (közben a
 * legutóbbi lista látszik): pl. ha egy host közben beállította a 2FA-ját.
 */
export function useHosts() {
  const { hosts } = useServices();
  return useQuery({
    queryKey: hostKeys.list(),
    queryFn: () => hosts.listHosts(),
    staleTime: 0,
  });
}

/**
 * Egy host-művelet után a hostok listája és az Áttekintés számai elavulnak: újratöltjük őket.
 * A művelet addig „folyamatban” marad, amíg az új lista meg nem jön, így a gombok nem
 * nyomhatók újra a régi állapotra.
 *
 * Hiba után is frissítünk (`onSettled`): ha pl. a hálózat a válasz előtt szakadt meg, a művelet
 * a szerveren mégis megtörténhetett.
 */
function useRefreshHosts() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: hostKeys.all }),
      queryClient.invalidateQueries({ queryKey: adminKeys.overview() }),
    ]);
}

/** Új host létrehozása (az admin-create-host Edge Function). Az új host azonosítóját adja. */
export function useCreateHost() {
  const { hosts } = useServices();
  const refresh = useRefreshHosts();
  return useMutation({
    mutationFn: (host: NewHost) => hosts.createHost(host),
    onSettled: refresh,
  });
}

/** Host letiltása (minden eszközén kijelentkezik) vagy újraaktiválása. */
export function useSetHostActive() {
  const { hosts } = useServices();
  const refresh = useRefreshHosts();
  return useMutation({
    mutationFn: ({ hostId, active }: { hostId: string; active: boolean }) =>
      hosts.setActive(hostId, active),
    onSettled: refresh,
  });
}

/** A 2FA visszaállítása (a host minden eszközén kijelentkezik). A host azonosítóját kéri. */
export function useResetHostTwoFactor() {
  const { hosts } = useServices();
  const refresh = useRefreshHosts();
  return useMutation({
    mutationFn: (hostId: string) => hosts.resetTwoFactor(hostId),
    onSettled: refresh,
  });
}
```

### `src/test-utils/fakeServices.ts`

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
import {
  type HostAccount,
  type NewHost,
  NewHostError,
} from '@/features/host-management/domain/HostManagement';
import { DisplayNameError } from '@/features/profile/domain/displayName';
import type { Profile } from '@/features/profile/domain/Profile';

/** Egy tesztprofil. Alapból egy anonim felhasználó, akinek már van neve. */
export function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: 'user-1',
    role: 'anonymous',
    displayName: 'Csendes Bagoly',
    isActive: true,
    ...overrides,
  };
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

/** Egy host (2FA nélkül), a tesztekben ezzel lehet belépni. Az admin hostlistájában is látszik. */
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
  /**
   * Munkatársi fiókok, amelyekkel e-mail-címmel és jelszóval be lehet lépni. A hostok az admin
   * hostlistájában is megjelennek, és az admin újakat is létrehozhat (9b. feladat).
   */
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
  // A munkatársi fiókok (az admin újakat is létrehozhat)
  const staffAccounts = [...staff];
  // Ki mikor lépett be utoljára jelszóval
  const lastSignIns = new Map<string, string>();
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

  /** Egy host profilja, vagy hiba, ha nincs ilyen host (mint a szerveren). */
  function requireHost(hostId: string): Profile {
    const host = profiles.get(hostId);
    if (host?.role !== 'host') {
      throw new AppError('UNKNOWN', 'host_not_found');
    }
    return host;
  }

  /** Egy bejegyzés a napló elejére (a valódi szerveren triggerek és függvények írják). */
  function writeAuditEntry(
    actor: SessionUser,
    entry: Pick<AuditEntry, 'table' | 'recordId' | 'oldData' | 'newData'>,
  ) {
    auditEntries.unshift(
      makeAuditEntry({
        id: (auditEntries[0]?.id ?? 0) + 1,
        createdAt: new Date().toISOString(),
        actorId: actor.id,
        actorName: profiles.get(actor.id)?.displayName ?? null,
        action: 'UPDATE',
        ...entry,
      }),
    );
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
      profiles.set(id, { id, role: 'anonymous', displayName: null, isActive: true });
      setCurrentUser({ id, aal: 'aal1' });
      return id;
    }),
    signInWithPassword: jest.fn(async (email: string, password: string) => {
      const account = staffAccounts.find(
        (item) => item.email === email && item.password === password,
      );
      if (!account) {
        throw new AppError('UNAUTHORIZED', 'invalid_credentials');
      }
      lastSignIns.set(account.profile.id, new Date().toISOString());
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
      const hosts = all.filter((profile) => profile.role === 'host');
      return {
        activeHosts: hosts.filter((host) => host.isActive).length,
        inactiveHosts: hosts.filter((host) => !host.isActive).length,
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
      writeAuditEntry(user, {
        table: 'app_settings',
        recordId: 'true',
        oldData: { id: true, maintenance_mode: before.maintenanceMode },
        newData: { id: true, maintenance_mode: settings.maintenanceMode },
      });
      return settings;
    }),
  };

  const hosts = {
    listHosts: jest.fn(async (): Promise<HostAccount[]> => {
      requireAdmin();
      return (
        staffAccounts
          .map((account) => profiles.get(account.profile.id) ?? account.profile)
          .filter((profile) => profile.role === 'host')
          .map((profile) => ({
            id: profile.id,
            email: staffAccounts.find((account) => account.profile.id === profile.id)?.email ?? '',
            displayName: profile.displayName ?? '',
            isActive: profile.isActive,
            twoFactorEnabled: verifiedFactors.has(profile.id),
            createdAt: '2026-12-01T10:00:00Z',
            lastSignInAt: lastSignIns.get(profile.id) ?? null,
          }))
          // Az aktívak elöl, név szerint (mint a szerveren)
          .sort(
            (a, b) =>
              Number(b.isActive) - Number(a.isActive) || a.displayName.localeCompare(b.displayName),
          )
      );
    }),
    createHost: jest.fn(async ({ displayName, email, password }: NewHost) => {
      const admin = requireAdmin();
      if (staffAccounts.some((account) => account.email === email)) {
        throw new NewHostError('emailTaken');
      }
      if (RESERVED_NAMES.includes(displayName.toLowerCase())) {
        throw new DisplayNameError('reserved');
      }
      const nameTaken = [...profiles.values()].some(
        (other) => other.displayName?.toLowerCase() === displayName.toLowerCase(),
      );
      if (nameTaken) {
        throw new DisplayNameError('taken');
      }
      const profile: Profile = {
        id: `host-${nextUserNumber++}`,
        role: 'host',
        displayName,
        isActive: true,
      };
      profiles.set(profile.id, profile);
      staffAccounts.push({ email, password, profile });
      writeAuditEntry(admin, {
        table: 'profiles',
        recordId: profile.id,
        oldData: { id: profile.id, role: 'anonymous', display_name: null },
        newData: { id: profile.id, role: 'host', display_name: displayName },
      });
      return profile.id;
    }),
    setActive: jest.fn(async (hostId: string, active: boolean) => {
      const admin = requireAdmin();
      const host = requireHost(hostId);
      profiles.set(hostId, { ...host, isActive: active });
      writeAuditEntry(admin, {
        table: 'profiles',
        recordId: hostId,
        oldData: { id: hostId, display_name: host.displayName, is_active: host.isActive },
        newData: { id: hostId, display_name: host.displayName, is_active: active },
      });
    }),
    resetTwoFactor: jest.fn(async (hostId: string) => {
      const admin = requireAdmin();
      const host = requireHost(hostId);
      if (!verifiedFactors.delete(hostId)) {
        throw new AppError('UNKNOWN', 'two_factor_not_enabled');
      }
      writeAuditEntry(admin, {
        table: 'mfa_factors',
        recordId: hostId,
        oldData: { display_name: host.displayName, two_factor: true },
        newData: { display_name: host.displayName, two_factor: false },
      });
    }),
  };

  return {
    auth,
    twoFactor,
    profiles: profileRepository,
    admin,
    appSettings,
    hosts,
  } satisfies Services;
}

export type FakeServices = ReturnType<typeof createFakeServices>;
```

### `src/app/_layout.tsx`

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
import { createSupabaseHostManagement } from '@/features/host-management/data/supabaseHostManagement';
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
  hosts: createSupabaseHostManagement(supabase),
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

### `src/features/host-management/ui/HostsScreen.tsx`

```tsx
import { Alert, StyleSheet, View } from 'react-native';

import { errorMessage, formatDateTime, useLanguage, useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Button, Card, LoadState, Screen } from '@/shared/ui';

import { useHosts, useResetHostTwoFactor, useSetHostActive } from '../application/hostQueries';
import type { HostAccount } from '../domain/HostManagement';

export type HostsScreenProps = {
  /** Az „Új host” képernyő megnyitása */
  onAddHost: () => void;
};

/**
 * Az admin dashboard „Hostok” szekciója: a hostok listája, és rajtuk a műveletek (a 2FA
 * visszaállítása, letiltás, újraaktiválás). Új hostot külön képernyőn lehet létrehozni.
 *
 * A veszélyes műveletek (2FA visszaállítása, letiltás) előtt rákérdez. Minden művelet
 * bekerül a naplóba (a szerver teszi).
 */
export function HostsScreen({ onAddHost }: HostsScreenProps) {
  const { t } = useTranslation();
  const hosts = useHosts();
  const setActive = useSetHostActive();
  const resetTwoFactor = useResetHostTwoFactor();

  if (!hosts.data) {
    return (
      <Screen edges={['bottom', 'left', 'right']}>
        <LoadState error={hosts.error} onRetry={hosts.refetch} retrying={hosts.isFetching} />
      </Screen>
    );
  }

  /** Egy új művelet előtt az előző hibaüzenete eltűnik. */
  const start = (action: () => void) => {
    setActive.reset();
    resetTwoFactor.reset();
    action();
  };

  const confirmResetTwoFactor = (host: HostAccount) => {
    const name = host.displayName;
    Alert.alert(
      t('hosts.resetConfirm.title', { name }),
      t('hosts.resetConfirm.message', { name }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('hosts.resetConfirm.confirm'),
          style: 'destructive',
          onPress: () => start(() => resetTwoFactor.mutate(host.id)),
        },
      ],
    );
  };

  const confirmDeactivate = (host: HostAccount) => {
    const name = host.displayName;
    Alert.alert(
      t('hosts.deactivateConfirm.title', { name }),
      t('hosts.deactivateConfirm.message', { name }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('hosts.deactivateConfirm.confirm'),
          style: 'destructive',
          onPress: () => start(() => setActive.mutate({ hostId: host.id, active: false })),
        },
      ],
    );
  };

  // Az újraaktiválás nem veszélyes: nem kérdezünk rá
  const reactivate = (host: HostAccount) =>
    start(() => setActive.mutate({ hostId: host.id, active: true }));

  // Melyik host melyik műveletére várunk (a gombjai addig nem nyomhatók)
  const busyWith = (host: HostAccount): HostCardBusy => {
    if (resetTwoFactor.isPending && resetTwoFactor.variables === host.id) {
      return 'twoFactor';
    }
    if (setActive.isPending && setActive.variables.hostId === host.id) {
      return 'active';
    }
    return null;
  };

  const actionError = setActive.error ?? resetTwoFactor.error;

  return (
    // Fölül nem kell biztonsági sáv: a fejléc (a „vissza” nyíllal) már helyet hagy
    <Screen scroll edges={['bottom', 'left', 'right']}>
      <AppText color="textSecondary">{t('hosts.intro')}</AppText>
      <Button title={t('hosts.add')} onPress={onAddHost} />

      {actionError ? (
        <AppText color="danger" accessibilityRole="alert">
          {errorMessage(t, actionError)}
        </AppText>
      ) : null}

      {hosts.data.length === 0 ? (
        <AppText color="textSecondary" align="center">
          {t('hosts.empty')}
        </AppText>
      ) : null}

      {hosts.data.map((host) => (
        <HostCard
          key={host.id}
          host={host}
          busy={busyWith(host)}
          onResetTwoFactor={() => confirmResetTwoFactor(host)}
          onDeactivate={() => confirmDeactivate(host)}
          onReactivate={() => reactivate(host)}
        />
      ))}
    </Screen>
  );
}

/** Melyik művelet fut éppen a hoston (vagy egyik sem). */
type HostCardBusy = 'twoFactor' | 'active' | null;

type HostCardProps = {
  host: HostAccount;
  busy: HostCardBusy;
  onResetTwoFactor: () => void;
  onDeactivate: () => void;
  onReactivate: () => void;
};

/** Egy host: név, állapot, e-mail-cím, 2FA, utolsó belépés, és a műveletek gombjai. */
function HostCard({ host, busy, onResetTwoFactor, onDeactivate, onReactivate }: HostCardProps) {
  const { t } = useTranslation();
  const language = useLanguage();
  const styles = useThemedStyles(createStyles);

  // A képernyőolvasó a gombbal együtt a host nevét is felolvassa („Letiltás: Napsugár”)
  const label = (action: string) => `${action}: ${host.displayName}`;

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <AppText variant="bodyStrong" style={styles.name}>
          {host.displayName}
        </AppText>
        <AppText variant="label" color={host.isActive ? 'success' : 'danger'}>
          {host.isActive ? t('hosts.active') : t('hosts.inactive')}
        </AppText>
      </View>
      <AppText color="textSecondary" selectable>
        {host.email}
      </AppText>
      <AppText color={host.twoFactorEnabled ? 'text' : 'warning'}>
        {host.twoFactorEnabled ? t('hosts.twoFactorOn') : t('hosts.twoFactorOff')}
      </AppText>
      <AppText variant="caption" color="textSecondary">
        {host.lastSignInAt
          ? t('hosts.lastSignIn', { date: formatDateTime(host.lastSignInAt, language) })
          : t('hosts.neverSignedIn')}
      </AppText>

      <View style={styles.actions}>
        {host.twoFactorEnabled ? (
          <Button
            title={t('hosts.resetTwoFactor')}
            accessibilityLabel={label(t('hosts.resetTwoFactor'))}
            variant="secondary"
            loading={busy === 'twoFactor'}
            disabled={busy !== null}
            onPress={onResetTwoFactor}
          />
        ) : null}
        {host.isActive ? (
          <Button
            title={t('hosts.deactivate')}
            accessibilityLabel={label(t('hosts.deactivate'))}
            variant="danger"
            loading={busy === 'active'}
            disabled={busy !== null}
            onPress={onDeactivate}
          />
        ) : (
          <Button
            title={t('hosts.reactivate')}
            accessibilityLabel={label(t('hosts.reactivate'))}
            variant="secondary"
            loading={busy === 'active'}
            disabled={busy !== null}
            onPress={onReactivate}
          />
        )}
      </View>
    </Card>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    card: {
      gap: theme.spacing.xs,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    name: {
      flex: 1,
    },
    actions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.sm,
    },
  });
```

### `src/features/host-management/ui/HostsScreen.test.tsx`

```tsx
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';

import { AppError } from '@/core/errors/AppError';
import { createFakeServices, makeProfile, makeStaffAccount } from '@/test-utils/fakeServices';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { HostsScreen } from './HostsScreen';

/** Egy admin 2FA-val, és két host: Napsugár (aktív, 2FA-val) és Henrik (letiltva). */
function adminServices() {
  return createFakeServices({
    signedInAs: makeProfile({ id: 'admin-1', role: 'admin', displayName: 'Hajnal' }),
    aal: 'aal2',
    staff: [
      makeStaffAccount({ twoFactor: true }),
      makeStaffAccount({
        email: 'henrik@aura.test',
        profile: makeProfile({
          id: 'host-2',
          role: 'host',
          displayName: 'Henrik',
          isActive: false,
        }),
      }),
    ],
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

describe('HostsScreen', () => {
  beforeEach(() => {
    // A valódi Alert a tesztben nem jelenne meg: csak azt figyeljük, mivel hívták
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('megmutatja a hostokat: név, állapot, e-mail-cím, 2FA, utolsó belépés', async () => {
    await renderWithProviders(<HostsScreen onAddHost={jest.fn()} />, {
      services: adminServices(),
    });

    expect(await screen.findByText('Napsugár')).toBeTruthy();
    expect(screen.getByText('host@aura.test')).toBeTruthy();
    expect(screen.getByText('2FA: beállítva')).toBeTruthy();
    expect(screen.getByText('Henrik')).toBeTruthy();
    expect(screen.getByText('Letiltva')).toBeTruthy();
    expect(screen.getByText('2FA: még nincs beállítva')).toBeTruthy();
    expect(screen.getAllByText('Még nem lépett be')).toHaveLength(2);
  });

  it('a 2FA visszaállítása előtt rákérdez, utána a host 2FA nélkül látszik', async () => {
    const services = adminServices();
    await renderWithProviders(<HostsScreen onAddHost={jest.fn()} />, { services });

    await fireEvent.press(
      await screen.findByRole('button', { name: '2FA visszaállítása: Napsugár' }),
    );

    expect(Alert.alert).toHaveBeenCalledWith(
      'Visszaállítod Napsugár 2FA-ját?',
      expect.stringContaining('minden telefonon kijelentkezik'),
      expect.any(Array),
    );
    expect(services.hosts.resetTwoFactor).not.toHaveBeenCalled();

    await pressAlertButton('Visszaállítás');

    expect(services.hosts.resetTwoFactor).toHaveBeenCalledWith('host-1');
    await waitFor(() => {
      expect(screen.getAllByText('2FA: még nincs beállítva')).toHaveLength(2);
    });
    expect(screen.queryByRole('button', { name: '2FA visszaállítása: Napsugár' })).toBeNull();
  });

  it('a letiltás előtt rákérdez; az újraaktiválás rákérdezés nélkül megy', async () => {
    const services = adminServices();
    await renderWithProviders(<HostsScreen onAddHost={jest.fn()} />, { services });

    await fireEvent.press(await screen.findByRole('button', { name: 'Letiltás: Napsugár' }));
    expect(Alert.alert).toHaveBeenCalledWith(
      'Letiltod Napsugár fiókját?',
      expect.any(String),
      expect.any(Array),
    );
    await pressAlertButton('Letiltás');

    expect(services.hosts.setActive).toHaveBeenCalledWith('host-1', false);
    await screen.findByRole('button', { name: 'Újraaktiválás: Napsugár' });

    jest.mocked(Alert.alert).mockClear();
    await fireEvent.press(screen.getByRole('button', { name: 'Újraaktiválás: Henrik' }));

    expect(Alert.alert).not.toHaveBeenCalled();
    expect(services.hosts.setActive).toHaveBeenLastCalledWith('host-2', true);
    await screen.findByRole('button', { name: 'Letiltás: Henrik' });
  });

  it('ha a megerősítést elveti, nem történik semmi', async () => {
    const services = adminServices();
    await renderWithProviders(<HostsScreen onAddHost={jest.fn()} />, { services });

    await fireEvent.press(await screen.findByRole('button', { name: 'Letiltás: Napsugár' }));
    await pressAlertButton('Mégse');

    expect(services.hosts.setActive).not.toHaveBeenCalled();
  });

  it('ha a művelet nem sikerül, hibaüzenet jön', async () => {
    const services = adminServices();
    services.hosts.setActive.mockRejectedValueOnce(new AppError('NETWORK', 'Nincs internet'));
    await renderWithProviders(<HostsScreen onAddHost={jest.fn()} />, { services });

    await fireEvent.press(await screen.findByRole('button', { name: 'Újraaktiválás: Henrik' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/Nem érjük el a szervert/);
    // Henrik továbbra is letiltva látszik
    expect(screen.getByText('Letiltva')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Újraaktiválás: Henrik' })).toBeTruthy();
  });

  it('az „Új host” gomb megnyitja a létrehozást', async () => {
    const onAddHost = jest.fn();
    await renderWithProviders(<HostsScreen onAddHost={onAddHost} />, {
      services: adminServices(),
    });

    await fireEvent.press(await screen.findByRole('button', { name: 'Új host' }));

    expect(onAddHost).toHaveBeenCalledTimes(1);
  });

  it('host nélkül ezt is megírja', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ id: 'admin-1', role: 'admin', displayName: 'Hajnal' }),
      aal: 'aal2',
    });
    await renderWithProviders(<HostsScreen onAddHost={jest.fn()} />, { services });

    expect(await screen.findByText(/Még nincs host/)).toBeTruthy();
  });

  it('ha nem admin nyitja meg, a szerver elutasítja', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ id: 'host-1', role: 'host', displayName: 'Napsugár' }),
      aal: 'aal2',
    });
    await renderWithProviders(<HostsScreen onAddHost={jest.fn()} />, { services });

    expect(await screen.findByText('Ehhez nincs jogosultságod.')).toBeTruthy();
  });
});
```

### `src/features/host-management/ui/NewHostScreen.tsx`

```tsx
import { getRandomBytes } from 'expo-crypto';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  DISPLAY_NAME_MAX_LENGTH,
  DISPLAY_NAME_MIN_LENGTH,
  DisplayNameError,
  type DisplayNameProblem,
  validateDisplayName,
} from '@/features/profile/domain/displayName';
import { errorMessage, useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Button, Card, Screen, TextField } from '@/shared/ui';

import { useCreateHost } from '../application/hostQueries';
import { type NewHost, NewHostError } from '../domain/HostManagement';
import { type EmailProblem, generateHostPassword, validateEmail } from '../domain/newHost';

export type NewHostScreenProps = {
  /** Vissza a hostok listájához (a létrehozás után, a „Kész” gombra) */
  onDone: () => void;
};

/** Az e-mail-cím problémája: az app (üres, hibás) vagy a szerver szerint (foglalt). */
type EmailFieldProblem = EmailProblem | 'taken';

const NAME_LIMITS = { min: DISPLAY_NAME_MIN_LENGTH, max: DISPLAY_NAME_MAX_LENGTH };

/** Új, véletlen kezdő jelszó (kriptográfiailag biztonságos véletlennel). */
function newPassword() {
  return generateHostPassword(getRandomBytes);
}

/**
 * Új host létrehozása: név, e-mail-cím, és egy véletlen kezdő jelszó, amit az app generál.
 * Siker után megmutatja az adatokat, amelyeket az admin átad a hostnak (a jelszót utána már
 * nem látja).
 *
 * Az adatokat beküldés előtt az app is ellenőrzi (azonnali visszajelzés), de a végső szó a
 * szerveré (foglalt e-mail-cím vagy név, a jelszószabály).
 */
export function NewHostScreen({ onDone }: NewHostScreenProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const create = useCreateHost();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState(newPassword);
  const [nameProblem, setNameProblem] = useState<DisplayNameProblem | null>(null);
  const [emailProblem, setEmailProblem] = useState<EmailFieldProblem | null>(null);
  const [created, setCreated] = useState<NewHost | null>(null);

  if (created) {
    return <CreatedHost host={created} onDone={onDone} />;
  }

  const submit = () => {
    const name = validateDisplayName(displayName);
    const mail = validateEmail(email);
    setNameProblem(name.ok ? null : name.problem);
    setEmailProblem(mail.ok ? null : mail.problem);
    if (!name.ok || !mail.ok) {
      return;
    }
    const host: NewHost = { displayName: name.name, email: mail.email, password };
    create.mutate(host, {
      onSuccess: () => setCreated(host),
      onError: (error) => {
        // A szerver elutasította a nevet vagy az e-mail-címet: a mező alatt jelezzük
        if (error instanceof DisplayNameError) {
          setNameProblem(error.problem);
        } else if (error instanceof NewHostError && error.problem === 'emailTaken') {
          setEmailProblem('taken');
        } else if (error instanceof NewHostError && error.problem === 'emailInvalid') {
          setEmailProblem('invalid');
        }
      },
    });
  };

  // A mezőkhöz nem köthető hiba (pl. nincs internet, vagy túl gyenge a jelszó) a gomb fölött
  let generalError: string | null = null;
  if (create.error instanceof NewHostError && create.error.problem === 'weakPassword') {
    generalError = t('hosts.new.errors.weakPassword');
  } else if (
    create.error &&
    !(create.error instanceof DisplayNameError) &&
    !(create.error instanceof NewHostError)
  ) {
    generalError = errorMessage(t, create.error);
  }

  const emailErrors: Record<EmailFieldProblem, string> = {
    required: t('hosts.new.errors.emailRequired'),
    invalid: t('hosts.new.errors.emailInvalid'),
    taken: t('hosts.new.errors.emailTaken'),
  };

  return (
    // Fölül nem kell biztonsági sáv: a fejléc (a „vissza” nyíllal) már helyet hagy
    <Screen scroll edges={['bottom', 'left', 'right']}>
      <AppText color="textSecondary">{t('hosts.new.intro')}</AppText>

      <TextField
        label={t('hosts.new.name')}
        value={displayName}
        onChangeText={(text) => {
          setDisplayName(text);
          setNameProblem(null);
        }}
        error={
          nameProblem ? t(`profile.displayName.errors.${nameProblem}`, NAME_LIMITS) : undefined
        }
        helperText={t('profile.displayName.helper', NAME_LIMITS)}
        maxLength={DISPLAY_NAME_MAX_LENGTH}
        autoCapitalize="words"
        autoCorrect={false}
        autoComplete="off"
        importantForAutofill="no"
        returnKeyType="next"
        editable={!create.isPending}
      />

      <TextField
        label={t('hosts.new.email')}
        value={email}
        onChangeText={(text) => {
          setEmail(text);
          setEmailProblem(null);
        }}
        error={emailProblem ? emailErrors[emailProblem] : undefined}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        // Nem a saját címed: a telefon ne ajánlja fel
        autoComplete="off"
        importantForAutofill="no"
        returnKeyType="done"
        editable={!create.isPending}
      />

      <Card style={styles.password}>
        <AppText variant="label" color="textSecondary">
          {t('hosts.new.password')}
        </AppText>
        <AppText variant="bodyStrong" selectable style={styles.passwordText}>
          {password}
        </AppText>
        <Button
          title={t('hosts.new.rollPassword')}
          accessibilityLabel={t('hosts.new.rollPasswordLabel')}
          variant="ghost"
          disabled={create.isPending}
          onPress={() => {
            setPassword(newPassword());
            create.reset();
          }}
        />
        <AppText variant="caption" color="textSecondary">
          {t('hosts.new.handOver')}
        </AppText>
      </Card>

      {generalError ? (
        <AppText color="danger" accessibilityRole="alert">
          {generalError}
        </AppText>
      ) : null}

      <Button
        title={t('hosts.new.submit')}
        size="lg"
        fullWidth
        loading={create.isPending}
        onPress={submit}
      />
    </Screen>
  );
}

type CreatedHostProps = { host: NewHost; onDone: () => void };

/** A létrehozás után: az adatok, amelyeket az admin átad az új hostnak. */
function CreatedHost({ host, onDone }: CreatedHostProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);

  return (
    <Screen scroll edges={['bottom', 'left', 'right']}>
      <Card style={styles.created}>
        <AppText variant="heading" accessibilityRole="header">
          {t('hosts.new.created', { name: host.displayName })}
        </AppText>
        <AppText color="textSecondary">{t('hosts.new.createdIntro')}</AppText>
        <View style={styles.detail}>
          <AppText variant="label" color="textSecondary">
            {t('hosts.new.email')}
          </AppText>
          <AppText variant="bodyStrong" selectable>
            {host.email}
          </AppText>
        </View>
        <View style={styles.detail}>
          <AppText variant="label" color="textSecondary">
            {t('hosts.new.password')}
          </AppText>
          <AppText variant="bodyStrong" selectable style={styles.passwordText}>
            {host.password}
          </AppText>
        </View>
        <AppText variant="caption" color="textSecondary">
          {t('hosts.new.handOver')}
        </AppText>
      </Card>
      <Button title={t('hosts.new.done')} size="lg" fullWidth onPress={onDone} />
    </Screen>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    password: {
      gap: theme.spacing.xs,
      alignItems: 'flex-start',
    },
    passwordText: {
      // Széthúzott betűk: könnyebb felolvasni és begépelni
      letterSpacing: 1.5,
    },
    created: {
      gap: theme.spacing.md,
    },
    detail: {
      gap: theme.spacing.xxs,
    },
  });
```

### `src/features/host-management/ui/NewHostScreen.test.tsx`

```tsx
import { fireEvent, screen } from '@testing-library/react-native';

import { AppError } from '@/core/errors/AppError';
import { createFakeServices, makeProfile, makeStaffAccount } from '@/test-utils/fakeServices';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { NewHostError } from '../domain/HostManagement';
import { NewHostScreen } from './NewHostScreen';

/** Egy admin 2FA-val. A „szerveren” már van egy host (Napsugár, host@aura.test). */
function adminServices() {
  return createFakeServices({
    signedInAs: makeProfile({ id: 'admin-1', role: 'admin', displayName: 'Hajnal' }),
    aal: 'aal2',
    staff: [makeStaffAccount()],
  });
}

/** A generált kezdő jelszó, ahogy a képernyőn látszik (pl. `kx7q-m3vh-9twp-ra4e`). */
const PASSWORD_PATTERN = /^[a-z1-9]{4}-[a-z1-9]{4}-[a-z1-9]{4}-[a-z1-9]{4}$/;
const shownPassword = () => screen.getByText(PASSWORD_PATTERN).props.children as string;

const nameField = () => screen.getByLabelText('Név');
const emailField = () => screen.getByLabelText('E-mail-cím');
const pressCreate = () => fireEvent.press(screen.getByRole('button', { name: 'Host létrehozása' }));

async function fillIn(name: string, email: string) {
  await fireEvent.changeText(nameField(), name);
  await fireEvent.changeText(emailField(), email);
}

describe('NewHostScreen', () => {
  it('véletlen kezdő jelszót mutat, és kérésre újat ad', async () => {
    await renderWithProviders(<NewHostScreen onDone={jest.fn()} />, {
      services: adminServices(),
    });

    const first = shownPassword();
    await fireEvent.press(screen.getByRole('button', { name: 'Másik véletlen jelszó' }));

    expect(shownPassword()).not.toBe(first);
  });

  it('üres vagy hibás adatnál szól, és nem küldi el', async () => {
    const services = adminServices();
    await renderWithProviders(<NewHostScreen onDone={jest.fn()} />, { services });

    await pressCreate();
    expect(screen.getByText('Legalább 3 karakter legyen.')).toBeTruthy();
    expect(screen.getByText('Add meg az e-mail-címet.')).toBeTruthy();

    await fillIn('Hajnal', 'hajnal@aura');
    await pressCreate();
    expect(screen.getByText('Ez nem érvényes e-mail-cím.')).toBeTruthy();

    expect(services.hosts.createHost).not.toHaveBeenCalled();
  });

  it('létrehozza a hostot, és megmutatja az átadandó adatokat', async () => {
    const services = adminServices();
    const onDone = jest.fn();
    await renderWithProviders(<NewHostScreen onDone={onDone} />, { services });
    const password = shownPassword();

    await fillIn('  Hajnal   Csillag ', ' Hajnal@Aura.test ');
    await pressCreate();

    expect(await screen.findByText('✅ Hajnal Csillag létrejött')).toBeTruthy();
    expect(services.hosts.createHost).toHaveBeenCalledWith({
      displayName: 'Hajnal Csillag',
      email: 'hajnal@aura.test',
      password,
    });
    expect(screen.getByText('hajnal@aura.test')).toBeTruthy();
    expect(screen.getByText(password)).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Kész' }));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('a szerver szerint foglalt e-mail-címet és nevet a mező alatt jelzi', async () => {
    await renderWithProviders(<NewHostScreen onDone={jest.fn()} />, {
      services: adminServices(),
    });

    await fillIn('Hajnal', 'host@aura.test');
    await pressCreate();
    expect(await screen.findByText('Ezzel az e-mail-címmel már van fiók.')).toBeTruthy();

    await fillIn('Napsugár', 'hajnal@aura.test');
    await pressCreate();
    expect(await screen.findByText(/Ezt a nevet már valaki használja/)).toBeTruthy();
  });

  it('a túl gyenge jelszót és a hálózati hibát a gomb fölött jelzi', async () => {
    const services = adminServices();
    services.hosts.createHost
      .mockRejectedValueOnce(new NewHostError('weakPassword'))
      .mockRejectedValueOnce(new AppError('NETWORK', 'Nincs internet'));
    await renderWithProviders(<NewHostScreen onDone={jest.fn()} />, { services });

    await fillIn('Hajnal', 'hajnal@aura.test');
    await pressCreate();
    expect(await screen.findByRole('alert')).toHaveTextContent(/túl gyengének találta/);

    await pressCreate();
    expect(await screen.findByRole('alert')).toHaveTextContent(/Nem érjük el a szervert/);
  });
});
```

### `src/features/host-management/ui/hostsSection.ts`

```ts
import type { DashboardSection } from '@/features/admin/ui/DashboardSection';

/** Az admin dashboard „Hostok” szekciója: új host, letiltás, a 2FA visszaállítása. */
export const hostsSection: DashboardSection = {
  id: 'hosts',
  href: '/staff/admin/hosts',
  icon: '👥',
  title: (t) => t('hosts.title'),
  description: (t) => t('hosts.description'),
};
```

### `src/app/staff/admin/index.tsx`

```tsx
import { Stack, useRouter } from 'expo-router';

import { auditLogSection, overviewSection } from '@/features/admin/ui/adminSections';
import { AdminDashboardScreen } from '@/features/admin/ui/AdminDashboardScreen';
import type { DashboardSection } from '@/features/admin/ui/DashboardSection';
import { appSettingsSection } from '@/features/app-settings/ui/appSettingsSection';
import { hostsSection } from '@/features/host-management/ui/hostsSection';
import { useTranslation } from '@/shared/i18n';

/**
 * A dashboard szekciói, ebben a sorrendben (Registry minta). Új szekció: a feature leírja a
 * sajátját (DashboardSection), kap egy útvonalat ebben a mappában, és bekerül ide egy sorral.
 */
const SECTIONS: readonly DashboardSection[] = [
  overviewSection,
  hostsSection,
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

### `src/app/staff/admin/hosts/index.tsx`

```tsx
import { Stack, useRouter } from 'expo-router';

import { HostsScreen } from '@/features/host-management/ui/HostsScreen';
import { useTranslation } from '@/shared/i18n';

/** Útvonal: aura://staff/admin/hosts – a „Hostok” szekció. */
export default function AdminHostsRoute() {
  const router = useRouter();
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ title: t('hosts.title') }} />
      <HostsScreen onAddHost={() => router.push('/staff/admin/hosts/new')} />
    </>
  );
}
```

### `src/app/staff/admin/hosts/new.tsx`

```tsx
import { Stack, useRouter } from 'expo-router';

import { NewHostScreen } from '@/features/host-management/ui/NewHostScreen';
import { useTranslation } from '@/shared/i18n';

/** Útvonal: aura://staff/admin/hosts/new – új host létrehozása. */
export default function AdminNewHostRoute() {
  const router = useRouter();
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ title: t('hosts.new.title') }} />
      <NewHostScreen onDone={() => router.back()} />
    </>
  );
}
```

### `src/features/navigation/ui/AppNavigator.test.tsx`

```tsx
import { act, fireEvent, waitFor } from '@testing-library/react-native';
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
import { StaffLoginScreen } from '@/features/staff/ui/StaffLoginScreen';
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
  'staff/admin/hosts/index': page('hostok'),
  'staff/admin/hosts/new': page('új host'),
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

    // A szekciók almappái (pl. a Hostok) is ugyanígy nyílnak
    await act(() => router.push('/staff/admin/hosts/new'));
    await expectScreen('/staff/admin/hosts/new', 'új host');
  });

  it('a host nem nyithatja meg az admin dashboardot, mélylinkkel sem', async () => {
    const services = createFakeServices({ signedInAs: makeProfile({ role: 'host' }), aal: 'aal2' });
    await startApp(services, '/staff/admin/overview');

    await expectScreen('/staff', 'munkatársi kezdőképernyő');

    await act(() => router.push('/staff/admin'));
    await expectScreen('/staff', 'munkatársi kezdőképernyő');

    // Az almappák is védettek: a host nem hozhat létre hostot
    await act(() => router.push('/staff/admin/hosts/new'));
    await expectScreen('/staff', 'munkatársi kezdőképernyő');
  });

  it('karbantartás alatt az anonim felhasználó a karbantartás képernyőt látja, a Beállításokat elérheti', async () => {
    const services = createFakeServices({ signedInAs: makeProfile(), maintenanceMode: true });
    await startApp(services);

    await expectScreen('/maintenance', 'karbantartás');

    await act(() => router.push('/settings'));
    await expectScreen('/settings', 'beállítások');
  });

  it('letiltott host: a belépés után sem jut tovább, és a belépésnél megtudja, miért', async () => {
    const services = createFakeServices({
      staff: [
        makeStaffAccount({
          twoFactor: true,
          profile: makeProfile({
            id: 'host-1',
            role: 'host',
            displayName: 'Napsugár',
            isActive: false,
          }),
        }),
      ],
    });
    // A valódi kijelentkezés nem azonnali (a telefon tárolójából töröl): itt is várjon egy kicsit
    const signOut = services.auth.signOut.getMockImplementation();
    services.auth.signOut.mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
      await signOut?.();
    });
    // Itt a valódi belépési képernyő kell: azt nézzük, hogy a hibaüzenete megjelenik-e
    await renderRouter(
      { ...routes, 'staff/login': StaffLoginScreen },
      { initialUrl: '/staff/login', wrapper: createTestProviders({ services }) },
    );

    await fireEvent.changeText(screen.getByLabelText('E-mail-cím'), 'host@aura.test');
    await fireEvent.changeText(screen.getByLabelText('Jelszó'), 'jelszo-12345');
    await fireEvent.press(screen.getByRole('button', { name: 'Belépés' }));

    expect(await screen.findByText(/A fiókodat az admin letiltotta/)).toBeTruthy();
    expect(screen).toHavePathname('/staff/login');
    expect(services.auth.signOut).toHaveBeenCalled();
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

| Feature           | Tartalom                                                                                 | Feladat     |
| ----------------- | ---------------------------------------------------------------------------------------- | ----------- |
| `design-showcase` | Fejlesztői nézet az alap komponensekről                                                  | 2.          |
| `settings`        | Beállítások képernyő, a rejtett belépés (7 koppintás a verziószámra)                     | 4., 7., 8.  |
| `auth`            | Bejelentkezés, munkamenet (`SessionProvider`, `useSession`), 2FA (`TwoFactorService`)    | 7., 8.      |
| `profile`         | Profil, felhasználónév, véletlen álnév, névváltoztatás                                   | 7., 9b.     |
| `onboarding`      | Első indítás: névválasztás, hibaképernyő                                                 | 7.          |
| `staff`           | Munkatársi belépés, a 2FA beállítása és kódja, munkatársi kezdőképernyő, kijelentkezés   | 8., 9., 9b. |
| `navigation`      | Ki mit láthat: a „kapuőr” (`useAppGate`), a navigáció (`AppNavigator`, `AdminNavigator`) | 7., 8., 9.  |
| `admin`           | Admin dashboard: a szekciók listája (`DashboardSection`), Áttekintés, Napló              | 9., 9b.     |
| `app-settings`    | Az app beállításai (`useAppSettings`), karbantartási mód és képernyő                     | 9.          |
| `host-management` | Admin dashboard „Hostok”: lista, új host, letiltás, a 2FA visszaállítása                 | 9b.         |
```

### `src/infrastructure/README.md`

```markdown
# infrastructure

Külső rendszerek **technikai** beállítása és illesztése (Adapter minta):

- `storage/` – tárolás a telefonon – 4., 5. feladat
  - `keyValueStorage` – egyszerű kulcs–érték tár (expo-sqlite) a beállításokhoz
  - `secureSessionStorage` – titkosított tár a bejelentkezési munkamenethez (AES-256-GCM, a kulcs a Keychainben / Keystore-ban)
- `supabase/` – a Supabase kliens, a generált adatbázis-típusok (`npm run db:types`) és a fejlesztői kapcsolat-ellenőrzés – 5. feladat
  - `errors.ts` – a Supabase hibáit (adat, bejelentkezés, Edge Function) az app saját hibatípusára (`AppError`) fordítja – 7., 9b. feladat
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

A backend „forráskódja”: az adatbázis szerkezete, a jogosultsági tesztek és az Edge Function-ök.

- `config.jsonc` – a helyi Supabase beállításai – 5. feladat (anonim belépés: 7., 2FA, jelszószabály, regisztrációs hook: 8., Edge Function-ök: 9b. feladat)
- `migrations/` – az adatbázis szerkezete, időrendben (SQL) – 6. feladattól
- `tests/database/` – pgTAP tesztek: ki mit láthat és módosíthat – 6. feladattól
  - `00_security_baseline` – minden táblára és függvényre érvényes alapszabályok
- `functions/` – Edge Function-ök (Deno, TypeScript) – 9b. feladattól
  - `admin-create-host` – új host létrehozása az admin dashboardról

**Egy már feltöltött (a felhőbe `db push`-olt) migrációt soha ne módosíts.**
Ha javítani kell, írj egy új migrációt.

## Gyakori parancsok

| Parancs                                         | Mit csinál?                                                                        |
| ----------------------------------------------- | ---------------------------------------------------------------------------------- |
| `npx supabase migration new <név>`              | Új, üres migrációs fájl a `migrations/` mappában                                   |
| `npx supabase db push`                          | Csak a még hiányzó migrációkat futtatja le a helyi adatbázison. Az adatok maradnak |
| `npx supabase db reset`                         | A helyi adatbázist újraépíti az összes migrációból. **A helyi adatok törlődnek**   |
| `npx supabase test db`                          | Lefuttatja a teszteket a helyi adatbázison                                         |
| `npx supabase issues --severity warning`        | Biztonsági és teljesítmény-figyelmeztetések a helyi adatbázisra                    |
| `npm run db:types`                              | Frissíti az app TypeScript típusait (`database.types.ts`)                          |
| `npm run functions:check`                       | Az Edge Function ellenőrzése Denóval: lint, típusok, tesztek                       |
| `npx supabase db push --remote`                 | Feltölti a felhős projektbe a még hiányzó migrációkat. Csak a `main` ágról         |
| `npx supabase functions deploy <név> --use-api` | Feltölti a felhős projektbe az Edge Functiont. Csak a `main` ágról                 |

## Fiókok

- **Magától csak anonim fiók jöhet létre.** Minden más regisztrációt a
  `public.hook_before_user_created` Auth hook elutasít (8. feladat). A `config.jsonc`-ban az
  `enable_signup` ezért marad `true`: kikapcsolva az anonim belépést is letiltaná.
- **Új host:** az admin dashboardon, **Hostok** → **Új host** (9b. feladat). A **Send
  invitation** (meghívó e-mail) nem működik: azt a hook elutasítja.
- **Az admin fiókja** (csak egy lehet): Studio / Dashboard → Authentication → Users → **Add
  user** → **Create new user** (Auto Confirm), majd a szerepkör SQL-lel:
  `update public.profiles set role = 'admin', display_name = '…' where id = '…';`
- **Elveszett hitelesítő app:** egy hostnál az admin dashboardon, **Hostok** → **2FA
  visszaállítása**. Az adminnál SQL-lel (a következő belépéskor újra beállítja):
  `delete from auth.mfa_factors where user_id = '…';`
- **Karbantartási mód kikapcsolása SQL-ből** (ha az appból nem megy):
  `update public.app_settings set maintenance_mode = false;`

## Admin-függvények

Az admin dashboard adatait szerveroldali függvények (RPC) adják, pl. `admin_overview()`,
`admin_audit_log()` (9. feladat), `admin_hosts()` (9b. feladat). Mindegyik így kezdődik:
`perform private.require_admin();`. Ez `forbidden` hibát dob (az app HTTP 403-at kap), ha a
hívó nem aktív admin, vagy nincs 2FA-ja.

Lehetőleg a hívó jogaival fussanak (ne `security definer`-rel): így az RLS rájuk is érvényes.
Kivétel, ha olyat kell elérniük, amit az RLS az adminnak sem enged (a hostok függvényei: az
`auth` séma e-mail-címei, 2FA-faktorai és munkamenetei). Ilyenkor a függvény legyen kicsi, és
csak arra hasson, amire kell (pl. csak hostra, `role = 'host'`).

## Edge Function-ök

Kis TypeScript programok, amelyek a Supabase szerverén futnak (Deno), és megkapják a projekt
titkos kulcsát (`SUPABASE_SECRET_KEYS`). Ezért csak arra valók, amihez ez a kulcs kell (pl. új
fiók jelszóval): ami SQL-lel megoldható, az inkább adatbázis-függvény legyen.

- **Új függvény:** `npx supabase functions new <név> --auth user`. A CLI a `config.jsonc`-ba is
  felveszi. A helyi Supabase-t utána újra kell indítani (`npm run supabase:stop`, majd `start`).
- **Felépítés:** az `index.ts` csak összeköt (`withSupabase`), a logika egy külön fájlban van,
  ami a külvilágot paraméterként kapja. Így a Deno tesztek (`*.test.ts`) „ál” változattal
  futtatják.
- **Jogosultság:** a `withSupabase({ auth: 'user' })` csak érvényes belépőjegyet enged át. Hogy
  a hívó MIT tehet, azt mindig az adatbázis döntse el (a hívó nevében hívott függvénnyel,
  `ctx.supabase`), MIELŐTT a titkos kulccsal (`ctx.supabaseAdmin`) bármi történik.
- **Hibák:** a válasz törzse `{ "error": "<gépi kód>" }`, a megfelelő HTTP állapotkóddal. A
  naplóba (`console.error`) személyes adat (e-mail, jelszó) nem kerülhet.
- **Ellenőrzés:** `npm run functions:check`. A CI is lefuttatja (`functions` feladat).
- **Helyben** a `http://127.0.0.1:54321/functions/v1/<név>` címen futnak, a helyi Supabase
  része. A legelső hívás lassabb (letölti a csomagokat).

## Ellenőrzőlista új táblához

1. `alter table … enable row level security;`
2. `revoke all on table … from anon, authenticated, service_role;` – a tábla „nulláról” indul.
3. Célzott `grant`, csak az `authenticated` szerepkörnek, és csak amit az app tényleg használ.
   Íráshoz oszlopszintű `grant update (oszlop, …)`.
4. RLS szabály (policy) minden engedélyezett műveletre. Admin-művelethez:
   `(select private.is_admin()) and (select private.has_aal2())`. Host-művelethez is kell a
   `(select private.has_aal2())` (a 2FA minden munkatársnak kötelező), és az, hogy a host
   aktív (`is_active`): a letiltott host semmihez ne férjen hozzá.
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

- [ ] `deno --version`: 2-essel kezdődik, és a VS Code-ban fent van a Deno bővítmény.
- [ ] `npm run validate`: végig zöld, **`Test Suites: 55 passed`**, **`Tests: 333 passed`**.
- [ ] `npm run functions:check`: **`ok | 10 passed`**.
- [ ] `npx supabase test db`: **`Files=7, Tests=99`**, **`Result: PASS`**.
- [ ] A Studióban a `select * from public.admin_hosts();` hibát ad: `forbidden`.
- [ ] Az admin dashboardon ott a **Hostok** szekció; létrehoztál egy hostot, be is léptél vele (2FA-val), és a Naplóban ott a kinevezése a te neveddel.
- [ ] A 2FA visszaállítása és a letiltás előtt az app rákérdez; mindkettő a Naplóba kerül; a letiltott host nem tud belépni („A fiókodat az admin letiltotta”); az újraaktiválás után újra igen.
- [ ] A Pull Requesten **mindhárom** CI-ellenőrzés zöld: `validate`, `database` és `functions`.
- [ ] Az ág be van olvasztva a `main`-be, és helyben törölve van.
- [ ] A felhős `aura-dev` projektben fent van a migráció (`npx supabase migration list --remote`: hat migráció) és az Edge Function (`npx supabase functions list`: `admin-create-host`).

---

## 7. Commit üzenetek összefoglalója

```text
docs: add task 09b admin hosts and record host management decisions
chore: set up deno for edge functions
feat: add host management functions
feat: add the admin-create-host edge function
feat: add host texts and show host changes in the audit log
feat: add host management service and block disabled staff
feat: add hosts and new host screens
feat: open the hosts section from the admin dashboard
docs: describe host management and edge functions
Merge pull request #10 from .../feature/admin-hosts     ← a GitHub készíti
```

---

## 8. Gyakori hibák és megoldásuk

| Tünet                                                                                                           | Ok                                                                                                                   | Megoldás                                                                                                                                                                                                |
| --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| _„deno : The term 'deno' is not recognized …”_ (vagy `npm run functions:check`: _„'deno' is not recognized …”_) | A telepítés után a VS Code még a régi beállításokkal (PATH) fut                                                      | Zárd be, és nyisd meg újra a VS Code-ot (minden ablakát). Ha így sem megy: indítsd újra a gépet                                                                                                         |
| A VS Code-ban piros aláhúzás a `supabase/functions` fájljaiban: _„Cannot find module '@supabase/server'”_       | Nincs fent (vagy még nem indult el) a Deno bővítmény                                                                 | Telepítsd a **Deno** bővítményt (denoland), majd **Ctrl+Shift+P** → **Developer: Reload Window**. Az `npm run functions:check` eredménye a mérvadó                                                      |
| `npm test`: _„Cannot find module '@std/assert'”_ a `createHost.test.ts`-ben                                     | A Jest is futtatná a Deno tesztet: a `package.json`-ból hiányzik a `testPathIgnorePatterns`                          | Másold be újra a `package.json`-t (5. fejezet)                                                                                                                                                          |
| `npm run typecheck`: hibák a `supabase/functions/…` fájlokban                                                   | A `tsconfig.json`-ból hiányzik az `exclude`                                                                          | Másold be újra a `tsconfig.json`-t                                                                                                                                                                      |
| Commitnál: _„File ignored because of a matching ignore pattern”_                                                | A commit előtti ellenőrzés (lint-staged) az ESLintnek a Deno fájlokat is odaadja, az pedig jelzi, hogy kihagyja őket | Ez csak figyelmeztetés, a commit létrejön. A Deno fájlokat az `npm run functions:check` ellenőrzi                                                                                                       |
| `npm run validate` (vagy `format:check`): _„Code style issues found … supabase/config.jsonc”_                   | A `config.jsonc` végén maradt a CLI által beírt, másképp formázott `"functions"` blokk                               | Cseréld le a blokkot a [módosítás](#supabaseconfigjsonc-módosítás) szerint, vagy futtasd: `npx prettier --write supabase/config.jsonc`                                                                  |
| `npm run functions:check`: _„error: JSR package manifest … failed to load”_ vagy _„Import … failed”_            | Az első futás letölti a csomagokat, ehhez internet kell                                                              | Ellenőrizd az internetet, és futtasd újra                                                                                                                                                               |
| A próbahívás vagy az app: _„Function not found”_ (404)                                                          | A helyi Supabase még a függvény nélkül fut                                                                           | `npm run supabase:stop`, majd `npm run supabase:start`. Nézd meg, hogy a `config.jsonc` végén ott a `"functions"` blokk                                                                                 |
| Új hostnál: _„Nem érjük el a szervert …”_, pedig minden fut                                                     | Az Edge Function első hívása (hidegindítás) több mint 10 mp-ig tartott, az app feladta                               | Lépj vissza: a host lehet, hogy mégis létrejött (a lista frissül). Ha nem, próbáld újra: a második hívás már gyors. Legközelebb a 4. lépés próbahívásával melegítsd be                                  |
| Új hostnál: _„Ehhez nincs jogosultságod.”_                                                                      | A szerver szerint nem 2FA-val belépett, aktív admin hívja                                                            | Lásd a 9. feladat ugyanilyen hibáját: a Studióban ellenőrizd a szerepkört és az `is_active`-ot, majd lépj be újra                                                                                       |
| `npx supabase test db`: _„function public.admin_hosts() does not exist”_                                        | A migráció nem futott le a helyi adatbázison                                                                         | `npx supabase db push`, majd újra `npx supabase test db`                                                                                                                                                |
| `typecheck` (vagy `git push`): _„Argument of type '"/staff/admin/hosts/new"' is not assignable …”_              | A `.expo/types/router.d.ts` még nem ismeri az új útvonalakat                                                         | Indítsd el egyszer az `npx expo start`-ot, várd meg a QR-kódot, állítsd le (Ctrl+C), és futtasd újra a `typecheck`-et                                                                                   |
| A 2FA visszaállítása után a host telefonján még működik az app                                                  | A már kiadott belépőjegye legfeljebb egy óráig érvényes (csak megújítani nem tudja)                                  | Ez a várt működés. Ha sürgős (pl. ellopott telefon): **Letiltás** (az RLS azonnal elzárja az adatokat), és csak az új telefonnal **Újraaktiválás**                                                      |
| `npx supabase functions deploy …`: hiba a csomagolásnál, vagy _„Unsupported lockfile version”_                  | A gépeden készült egy `deno.lock`, vagy a felhő csomagolója nem érte el a csomagokat                                 | Nézd meg, hogy a `deno.json`-ban ott a `"lock": false`, és nincs `deno.lock` a függvény mappájában (ha van, töröld). Futtasd újra. Ha a `--use-api` nem megy, próbáld nélküle (a Docker Desktop fusson) |
| `npm run supabase:start`: _„ImagePrepullError … postgrest … not found”_                                         | Egy `--remote` parancs a felhős projekt verzióját a `supabase/.temp/rest-version` fájlba írta                        | Töröld a `supabase/.temp/rest-version` fájlt, és indítsd újra. A `.temp` mappa nincs a gitben, a CI-t nem érinti                                                                                        |

---

## 9. Mit tanultál?

- Mi az az **Edge Function**, mikor kell (csak ha a titkos kulcs nélkülözhetetlen), és hogyan hozod létre, teszteled és töltöd fel.
- Hogyan dönt a jogosultságról **egy helyen az adatbázis**, akkor is, ha a műveletet egy Edge Function végzi: előbb a hívó nevében kérdez, csak utána használja a titkos kulcsot.
- Hogyan lesz egy szerveroldali program **tesztelhető**: a logika a külvilágot paraméterként kapja, a teszt „ál” változatot ad neki.
- Mi az a **kompenzáló lépés**, és miért kell, ha egy művelet több rendszeren át, több lépésben történik.
- Mikor indokolt a **`SECURITY DEFINER`**, és hogyan lehet biztonságosan használni (kicsi, csak egy szerepkörre hat, az elején ellenőriz, és teszt őrzi).
- Mitől **jelentkezik ki** valaki valójában (a munkamenet törlésétől), és miért nem elég ehhez a jelszó vagy a 2FA törlése.
- Hogyan ad egy app **erős, mégis könnyen átadható** kezdő jelszót, kriptográfiailag biztonságos véletlenből.

---

## ➡️ Következő feladat előnézete: 10. `feature/host-directory`

Az anonim felhasználó felől folytatjuk: végre lesz kinek írni.

- **hostlista** az anonim felhasználóknak: az aktív hostok, névvel (a letiltott hostok nem látszanak);
- **hostprofil:** egy rövid bemutatkozás, amit a host maga ír meg;
- **beszélgetés indítása:** az első adatbázis-táblák a beszélgetésekhez (`conversations`, `conversation_members`) és a `start_direct_conversation` függvény: csak anonim indíthat, csak aktív host felé;
- a host-szabályok az adatbázisban **aktív hostot és 2FA-t** kérnek (a mostani letiltás itt kap igazi súlyt).

> Szólj, ha végeztél (vagy elakadtál), és jöhet a 10. feladat!
