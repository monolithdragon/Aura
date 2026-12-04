# 5. feladat – Supabase backend: helyi környezet, felhőprojekt, kliens (`feature/supabase-setup`)

|                       |                                                                 |
| --------------------- | --------------------------------------------------------------- |
| **Git ág**            | `feature/supabase-setup`                                        |
| **Előző feladat**     | 4. `feature/settings-shell` ✅                                  |
| **Következő feladat** | 6. `feature/database-schema`                                    |
| **Becsült idő**       | 4–6 óra (ebből kb. 1 óra a Docker és a Supabase első letöltése) |
| **Nehézség**          | ⭐⭐⭐☆☆                                                        |

---

## 1. Cél és miért

Az Aura kap egy **backendet**: adatbázist, bejelentkezést, fájltárat és valós idejű csatornát. Ebben a feladatban még nem építünk rá funkciót, hanem **biztonságosan bekötjük**, hogy a 6. feladattól minden erre épülhessen.

A feladat végére:

- ✅ a gépeden fut a **helyi Supabase** a Docker Desktopban: adatbázis, bejelentkezés, fájltár, valós idejű csatorna és a **Studio** kezelőfelület. Ingyenes, és bármikor újraépíthető;
- ✅ létrejön a **felhős fejlesztői projekt** (`aura-dev`) **Frankfurtban** (EU, GDPR), és a Supabase CLI össze van kötve vele;
- ✅ az app ismeri a Supabase címét és **nyilvános kulcsát**, és **el sem indul**, ha véletlenül a titkos kulcsot másolnád be;
- ✅ a bejelentkezési munkamenet **titkosítva** kerül majd a telefonra (AES-256-GCM, a kulcs a telefon kulcstárában);
- ✅ van **Supabase kliens**, az adatbázisból **generált TypeScript típusokkal**;
- ✅ fejlesztés közben az app **induláskor ellenőrzi** a kapcsolatot, és a terminálba írja, ha valami nem stimmel;
- ✅ a telefon (Expo Go) és az emulátor is **magától** eléri a gépeden futó Supabase-t.

**Miért most?** Innentől minden feladat (bejelentkezés, chat, csoportok) a szerverre épül. Az alapot most egyszer, gondosan rakjuk le. Ha a kulcsok kezelése vagy a munkamenet tárolása rossz lenne, azt később minden feature-ben javítani kellene.

> 💬 **A meghozott döntések** (az [ARCHITECTURE.md 3. fejezetébe](../ARCHITECTURE.md#3-meghozott-döntések) négy új sor került):
>
> - **Helyi Supabase a fejlesztéshez, mellette egy felhős fejlesztői projekt.** Az app fejlesztés közben a helyihez kapcsolódik. Az összevetés a [3. fejezetben](#miért-helyi-supabase-a-három-lehetőség) van.
> - **A munkamenet titkosítva kerül a telefonra.** A munkamenettel a beszélgetések is elérhetők, az admin munkamenete pedig az adományszámlát is védi. Az összevetés: [3. fejezet](#miért-titkosítjuk-a-munkamenetet-a-három-lehetőség).
> - **Az appba csak a nyilvános kulcs kerül.** Az env ellenőrzés elutasítja a titkos (`sb_secret_…`) és a régi formátumú kulcsot.
> - **Új tábla nem érhető el automatikusan az appból.** Minden táblához kifejezett engedély (`GRANT`) és RLS szabály kell. Ezt a 6. feladat építi fel, a helyi és a felhős projekt ugyanígy működik.
> - **A Supabase CLI verziója rögzítve van (3.5.0).** Mindenki ugyanazt használja, a frissítés tudatos lépés.

---

## 2. Előfeltételek

- A **4. feladat kész**, és be van olvasztva a `main`-be.
- `npm run validate` a `main` ágon zöld: **`Tests: 82 passed`** (16 tesztfájl).
- Van **GitHub fiókod** (ezzel lépsz be a Supabase-be).
- **Rendszergazdai jogod** van a gépen (a Docker Desktop telepítéséhez), és kb. **15 GB szabad hely**.
- Ha telefonon tesztelsz: a telefon és a gép **ugyanazon az otthoni Wi-Fin** van.
- Van egy **jelszókezelőd** (pl. Bitwarden) vagy más biztonságos helyed az adatbázis jelszavának.

> 💡 A Docker Desktophoz **WSL 2** kell. Nálad ez már megvan (Ubuntu 24.04). Ha ellenőriznéd: `wsl --status`.

Új program: **Docker Desktop**. Új npm csomagok: **supabase** (a CLI, csak fejlesztéshez), **@supabase/supabase-js**, **expo-crypto**, **expo-secure-store**.

---

## 3. Háttértudás (röviden)

| Fogalom                           | Magyarázat                                                                                                                                                                                               |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Supabase**                      | Kész backend: Postgres adatbázis, bejelentkezés (Auth), fájltár (Storage), valós idejű csatorna (Realtime) és szerveroldali függvények (Edge Functions). Nyílt forráskódú, ezért a gépeden is futtatható |
| **Docker / konténer**             | A Docker programokat elszigetelt „dobozokban” (konténerekben) futtat. A helyi Supabase kb. tíz konténer: egy az adatbázis, egy a bejelentkezés, egy a Studio stb.                                        |
| **Docker Desktop, WSL 2**         | A Docker Windowsos változata. A konténerek egy kis Linuxban futnak, ezt a WSL 2 (Windows Subsystem for Linux) adja                                                                                       |
| **Supabase CLI**                  | Parancssori eszköz: elindítja a helyi Supabase-t, összeköt a felhős projekttel, és később a migrációkat is kezeli. Nálunk npm csomag, ezért `npx supabase …` vagy `npm run supabase:…` a parancs         |
| **Helyi és felhős projekt**       | A **helyi** a gépeden fut, csak neked. A **felhős** (`aura-dev`) a Supabase szerverén, Frankfurtban. Ugyanaz a szoftver, a CLI mindkettőt kezeli                                                         |
| **Studio**                        | A Supabase webes kezelőfelülete: táblák, adatok, felhasználók, SQL-szerkesztő. Helyben: `http://127.0.0.1:54323`                                                                                         |
| **Nyilvános kulcs (publishable)** | `sb_publishable_…` kezdetű. Bekerül az appba, és ez **rendben van**: önmagában semmihez nem ad jogot, az adatot az RLS szabályok védik                                                                   |
| **Titkos kulcs (secret)**         | `sb_secret_…` kezdetű. **Minden** jogot megad, az RLS-t is megkerüli. Csak szerveren lehet (Edge Function), az appba és a gitbe **soha**                                                                 |
| **Project ref**                   | A felhős projekt 20 kisbetűs azonosítója (pl. `abcdefghijklmnopqrst`). A címe is ebből áll: `https://<project-ref>.supabase.co`                                                                          |
| **Munkamenet (session)**          | A bejelentkezés „emléke” a telefonon: egy rövid életű belépőjegy (**access token**, 1 óra) és egy megújító jegy (**refresh token**). A kliens magától megújítja                                          |
| **AES-256-GCM**                   | Bevált, gyors titkosítási eljárás 256 bites kulccsal. A „GCM” azt is észreveszi, ha valaki belepiszkált a titkosított adatba                                                                             |
| **Keychain / Keystore**           | A telefon beépített, hardveresen védett kulcstára (iOS: Keychain, Android: Keystore). Az **expo-secure-store** ezt használja                                                                             |
| **Típusgenerálás**                | A CLI az adatbázis szerkezetéből TypeScript típusokat ír (`database.types.ts`). Így a TypeScript ismeri a táblákat és oszlopokat. Egyelőre üres, a 6. feladattól telik meg                               |
| **Data API**                      | Az a felület, amin az app a táblákat eléri (`supabase.from('tabla')`). Nálunk egy tábla csak kifejezett engedéllyel (`GRANT`) érhető el rajta                                                            |
| **Metro cím (`hostUri`)**         | Annak a gépnek a címe, ahonnan a telefon az appot tölti (az `npx expo start` írja ki: `exp://192.168.1.23:8081`). Erre építve éri el a telefon a helyi Supabase-t is                                     |

### Hogyan áll össze?

**Az appban:**

```mermaid
flowchart LR
  FEAT["Feature-ök data rétege<br/>(7. feladattól)"] --> CL["supabase kliens<br/>client.ts"]
  CL -->|"HTTP(S)"| SB[("Supabase<br/>helyi vagy felhős")]
  CL -->|"munkamenet mentése"| ENC["secureSessionStorage<br/>AES-256-GCM"]
  ENC -->|"titkosított szöveg"| KV[("expo-sqlite<br/>a telefonon")]
  ENC -->|"titkosító kulcs"| KS[("Keychain / Keystore<br/>expo-secure-store")]
  CFG["env ellenőrzés<br/>(.env.local)"] --> CL
```

**A fejlesztői környezet:**

```mermaid
flowchart LR
  subgraph PC["A géped"]
    DOCKER["Docker Desktop<br/>helyi Supabase<br/>:54321 API · :54323 Studio"]
    METRO["Metro<br/>npx expo start · :8081"]
    CLI["Supabase CLI<br/>npx supabase …"]
  end
  PHONE["Telefon / emulátor<br/>(Expo Go)"] -->|"app letöltése"| METRO
  PHONE -->|"192.168.x.x:54321"| DOCKER
  CLI --> DOCKER
  CLI -->|"link · később: db push"| CLOUD[("Felhős projekt<br/>aura-dev · Frankfurt")]
```

1. Fejlesztés közben az app a **helyi** Supabase-hez kapcsolódik. A `.env.local`-ban egy sorcserével átállítható a **felhősre**.
2. A kliens a bejelentkezési munkamenetet a **titkosított tárba** menti. A titkosított szöveg az expo-sqlite-ba kerül (ugyanoda, ahol a téma és a nyelv van), a kulcs a telefon kulcstárába.
3. A CLI a gépeden kezeli a helyi Supabase-t, és össze van kötve a felhős projekttel. A 6. feladattól ezzel töltjük fel a felhőbe az adatbázis szerkezetét.

### Miért helyi Supabase? (a három lehetőség)

|                                   | A) Csak felhős projekt                          | **B) Helyi Supabase + felhős projekt ✅**         | C) Helyi + több felhős környezet (dev, staging, éles), CI-ból |
| --------------------------------- | ----------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------- |
| Telepítés                         | Nincs (csak egy fiók)                           | Docker Desktop (egyszer)                          | Docker + több projekt + CI titkok                             |
| Hibás migráció                    | A közös adatbázisban javítod, kézzel            | `supabase db reset`: másodpercek alatt tiszta lap | Mint B                                                        |
| Jogosultsági tesztek (6. feladat) | Az élő adatbázison futnának                     | Helyben, bármikor                                 | Helyben és a CI-ban                                           |
| Ingyenes keret, szüneteltetés     | Fogy, egy hét tétlenség után a projekt elalszik | A helyit nem érinti                               | Több ingyenes projekt kellene (csak 2 lehet)                  |
| Mikor jó?                         | Gyors kísérlethez                               | **Most:** egy fejlesztő, valódi munkafolyamat     | Éles indulás körül (31. feladat)                              |

### Miért titkosítjuk a munkamenetet? (a három lehetőség)

|                                 | A) Titkosítás nélkül (az Expo útmutatója) | **B) AES-256-GCM, kulcs a kulcstárban ✅**                                  | C) Teljes adatbázis-titkosítás (SQLCipher)       |
| ------------------------------- | ----------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------ |
| Ha valaki hozzáfér a fájlokhoz* | A belépőjegy olvasható, a fiók átvehető   | Csak értelmetlen szöveget lát, a kulcs a hardveres kulcstárban van          | Mint B                                           |
| Expo Go-ban fut?                | ✅                                        | ✅                                                                          | ❌ Saját build kell (17. feladat)                |
| Munka                           | 0                                         | Egy kis adapter + tesztek (ebben a feladatban)                              | Build-beállítás, és minden helyi adatra kiterjed |
| Mikor jó?                       | Ha a munkamenet nem ér sokat              | **Most:** lelki beszélgetések, és az admin fiókja az adományszámlát is védi | Ha később minden helyi adatot titkosítani kell   |

\* Pl. rootolt vagy jailbreakelt telefon, ellopott és feltört eszköz, vagy egy titkosítatlan biztonsági mentés.

> 💡 **Miért nem tesszük az egész munkamenetet egyenesen a kulcstárba?** A kulcstár kis adatra való: egyes iOS-verziók a kb. 2 KB-nál nagyobb értéket elutasították, a Supabase munkamenete pedig gyakran nagyobb ennél. Ezért csak a 32 bájtos **kulcs** kerül a kulcstárba, a titkosított munkamenet az expo-sqlite-ba. A Supabase saját útmutatója is ezt a felosztást mutatja be.

### Négy tudnivaló, ami nem magától értetődő

**1. A 127.0.0.1 a telefonon a telefon.** A `supabase start` ezt a címet írja ki: `http://127.0.0.1:54321`. A 127.0.0.1 mindig „ez a gép”. A számítógépen ez a számítógép, a telefonon viszont maga a telefon, és ott nem fut Supabase. A megoldás: a telefon a Metro szervert már eléri (`exp://192.168.1.23:8081`), mert onnan tölti le az appot. A Supabase ugyanazon a gépen fut, csak másik porton. Ezért az app fejlesztés közben a 127.0.0.1-et **magától** kicseréli a Metro címére (`devServerUrl.ts`). A `.env.local`-ba így mindig az kerülhet, amit a CLI kiír.

**2. A nyilvános kulcs tényleg nyilvános.** Bárki kiolvashatja az appból, és ez így van rendjén. Az adatot nem a kulcs titkossága védi, hanem az adatbázis szabályai (RLS, 6. feladat). A titkos kulcs viszont mindenhez hozzáfér. Ha az appba kerülne, bárki minden adatot elolvashatna. Ezért az env ellenőrzés a `sb_secret_` kezdetű kulccsal **el sem indítja** az appot.

**3. PowerShell-csapda: a `>` jel.** A Windows PowerShell 5.1 a `parancs > fájl` kimenetét **UTF-16** kódolással menti, amit a TypeScript nem tud olvasni. Ezért a típusgenerálás egy npm szkript (`npm run db:types`): az npm a `cmd`-ben futtatja, ami nem alakítja át a kódolást.

**4. A felhős ingyenes projekt egy hét tétlenség után elalszik.** Ilyenkor a Supabase e-mailt küld, és a projekt a Dashboardon egy kattintással (_Restore project_) visszaállítható. A helyi Supabase-t ez nem érinti, ezért fejlesztéshez az az alap.

---

## 4. Lépésről lépésre

> 💡 Minden parancsot a **VS Code termináljában** futtass, az `Aura` mappában (kivéve, ahol mást írok). A fájlok teljes tartalma az [5. fejezetben](#5-fájlok-részletezése) van. Mindig **másold be az egészet**, ne gépeld újra.

### 1. lépés – Új ág és a feladatleírás

```powershell
git switch main
git pull
git switch -c feature/supabase-setup
git add docs
git commit -m "docs: add task 05 supabase setup and record backend decisions"
```

Az első commit ezt a feladatleírást és az `ARCHITECTURE.md` változásait menti: a négy új döntést, a frissített kulcsnevet a biztonsági fejezetben, két új kockázatot és két új szót a szójegyzékben.

### 2. lépés – A Docker Desktop telepítése

> **Miért kell?** A helyi Supabase kb. tíz konténerben fut, ezeket a Docker Desktop indítja el. A telepítés egyszeri.

1. Telepítsd a Docker Desktopot:

   ```powershell
   winget install --exact --id Docker.DockerDesktop --accept-package-agreements --accept-source-agreements
   ```

   A Windows rákérdez, engedélyezed-e a módosítást (rendszergazdai jog): **Igen**. Ha a `winget` nem működik, töltsd le innen: [docker.com/products/docker-desktop](https://www.docker.com/products/docker-desktop/) → _Download for Windows – AMD64_.

2. Ha a telepítő kérdez, a **„Use WSL 2 instead of Hyper-V (recommended)”** maradjon bepipálva.
3. A végén **indítsd újra a gépet.** Ez nem elhagyható: a telepítő felvesz a `docker-users` csoportba, és ez csak új bejelentkezés után él.
4. Indítsd el a **Docker Desktopot** a Start menüből:
   - fogadd el a _Docker Subscription Service Agreement_-et (magáncélra ingyenes);
   - a bejelentkezést kihagyhatod (_Skip_ / _Continue without signing in_), a kérdőívet is;
   - várd meg, amíg a bal alsó sarokban zölden ez áll: **Engine running**.
5. **Settings** (fogaskerék) → **General**:
   - a _Use the WSL 2 based engine_ legyen bepipálva (alapból az);
   - a _Start Docker Desktop when you sign in to your computer_ ízlés szerint. Ha kikapcsolod, fejlesztés előtt mindig indítsd el kézzel. Kikapcsolva kevesebb memóriát foglal, amikor nem fejlesztesz.
6. Nyiss egy **új** terminált a VS Code-ban (a régi még nem ismeri a `docker` parancsot), és ellenőrizd:

   ```powershell
   docker --version
   docker run --rm hello-world
   ```

   Az elsőre a verziót írja ki (pl. `Docker version 29.x`), a másodikra pár sor után ezt: **`Hello from Docker!`**

Ebben a lépésben nincs commit.

### 3. lépés – A Supabase CLI és a helyi beállítás

```powershell
npm install --save-dev --save-exact supabase@3.5.0
npx supabase --version
npx supabase init
```

- A `--save-exact` miatt a `package.json`-ba pontosan `"supabase": "3.5.0"` kerül (`^` nélkül). Így a CLI csak akkor frissül, ha te frissíted.
- A `--version` ezt írja ki: `3.5.0`. (Az `npm notice run …` sorok csak tájékoztatók.)
- Ha az `init` megkérdezi, kérsz-e VS Code- vagy Deno-beállításokat, válaszolj `N`-nel (nem kell).
- Az `init` végén: `Finished supabase init.` Utána egy tipp jön egy kísérleti, „gyorsabb” helyi változatról. **Ezt ne futtasd**, mi a bevált, alapértelmezett változatot használjuk.

Az `init` két fájlt hoz létre: `supabase/config.jsonc` (a helyi Supabase beállításai, megjegyzésekkel) és `supabase/.gitignore`. A `supabase/.temp` mappát is létrehozza, de az nem kerül a gitbe.

Most jön három módosítás:

1. **`supabase/config.jsonc`**: két helyen írj át egy-egy értéket ([5. fejezet](#supabaseconfigjsonc-módosítás)). Az egyik kikapcsolja a naplógyűjtőt (Windowson e nélkül nem indulna el), a másik kikapcsolja a táblák automatikus API-elérését.
2. **`package.json`**: négy új szkript és a `lint-staged` bővítése ([5. fejezet](#packagejson-módosítás)).
3. Formázd meg a generált beállítást (a CI formázásellenőrzése enélkül hibát jelezne):

   ```powershell
   npx prettier --write supabase/config.jsonc
   ```

> 💡 A VS Code a `config.jsonc`-ben kiegészítést és magyarázatot ad (a fájl első sora, a `$schema` miatt). Vidd az egeret egy beállítás fölé.

```powershell
git add package.json package-lock.json supabase
git commit -m "chore: add supabase cli and local dev config"
```

A `git status` előtte csak a `supabase/config.jsonc`-t és a `supabase/.gitignore`-t mutatja a mappából, a `.temp`-et nem.

### 4. lépés – A helyi Supabase első indítása

A Docker Desktop fusson (_Engine running_). Utána:

```powershell
npm run supabase:start
```

**Az első indítás hosszú** (5–20 perc): a Docker letölti a Supabase részeit (több GB). A későbbi indítások 10–30 másodpercesek. A végén ilyesmit látsz (a kulcsok a te gépeden mások):

```text
Started supabase local development setup.

Studio  | http://127.0.0.1:54323
Mailpit | http://127.0.0.1:54324
MCP     | http://127.0.0.1:54321/mcp

Project URL    | http://127.0.0.1:54321
REST           | http://127.0.0.1:54321/rest/v1
GraphQL        | http://127.0.0.1:54321/graphql/v1
Edge Functions | http://127.0.0.1:54321/functions/v1

URL | postgresql://postgres:postgres@127.0.0.1:54322/postgres

Publishable | sb_publishable_...
Secret      | sb_secret_...
```

| Sor             | Mire jó?                                                                                                  |
| --------------- | --------------------------------------------------------------------------------------------------------- |
| **Studio**      | A kezelőfelület. Nyisd meg a böngészőben: a _Table Editor_ még üres, ez így rendben van                   |
| **Mailpit**     | A helyben „elküldött” e-mailek postafiókja (a 8. feladatban a staff meghívóknál kell)                     |
| **Project URL** | Ez kerül az app `.env.local`-jába (`EXPO_PUBLIC_SUPABASE_URL`, [6. lépés](#6-lépés--környezeti-változók)) |
| **URL**         | Az adatbázis közvetlen címe. Az app nem használja, a CLI és az adatbázis-eszközök igen                    |
| **Publishable** | A nyilvános kulcs. Ez kerül az app `.env.local`-jába (`EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`)             |
| **Secret**      | A titkos kulcs. Az appba **soha**. Ebben a feladatban nem is kell                                         |

Ha később kellenek az adatok: `npm run supabase:status`.

**Windows tűzfal:** ha felugrik egy ablak, hogy a tűzfal letiltotta a _Docker Desktop Backend_ egyes funkcióit, engedélyezd, de **csak a magánhálózatokon** (_Private networks_). Erre azért van szükség, hogy a telefon elérje a gépet.

**Leállítás:** `npm run supabase:stop`. Az adatok megmaradnak, a következő `npm run supabase:start` ott folytatja. Fejlesztés előtt mindig indítsd el, utána nyugodtan állítsd le.

> ⚠️ **Csak otthoni hálózaton.** A helyi Supabase alapjelszavakkal fut, és a Wi-Fi hálózatodról is elérhető. Otthon ez rendben van. Nyilvános Wi-Fin (kávézó, vonat) állítsd le: `npm run supabase:stop`. Valódi, személyes adat soha ne kerüljön bele.

Ebben a lépésben nincs commit.

### 5. lépés – A felhős projekt (Frankfurt) és a CLI összekötése

**a) A projekt létrehozása**

1. Nyisd meg a [supabase.com](https://supabase.com) oldalt → **Start your project** → **Continue with GitHub**.
2. Ha kéri, hozz létre egy **szervezetet** (organization): név pl. `Aura`, típus _Personal_, csomag **Free**. Bankkártya nem kell.
3. **New project**:
   - **Name:** `aura-dev`
   - **Database password:** kattints a _Generate a password_ gombra, és **mentsd el a jelszókezelődbe**. A b) pontban és a 6. feladatban kell. ⚠️ Ne írd a `.env.local`-ba, se a kódba!
   - **Region:** **Frankfurt** (_Central EU_, `eu-central-1`). Ha csak kontinenst kínál fel (_Europe_), nyisd le a pontos választást, és ott válaszd a Frankfurtot.
   - Ha a **Security** részben ilyen kapcsolókat látsz: _Enable Data API_ ✅ maradjon bekapcsolva; _Automatically expose new tables and functions_ ❌ legyen **kikapcsolva** (ugyanez van a helyi `config.jsonc`-ben is); ha van _automatic RLS_ vagy hasonló kapcsoló, az ✅ legyen bekapcsolva. A többit hagyd alapértéken.
   - **Create new project**, és várj 1–2 percet, amíg elkészül.
4. **A Postgres verzió ellenőrzése:** bal oldalt **SQL Editor** → írd be: `select version();` → **Run**. Az eredmény elején `PostgreSQL 17.…` álljon, mert a `config.jsonc` `"major_version": 17` értéke ehhez igazodik. Ha más a szám, lásd a [Gyakori hibákat](#8-gyakori-hibák-és-megoldásuk).
5. **Jegyezd fel az adatokat** (a jelszókezelőbe vagy egy jegyzetbe, ezek nem titkosak):
   - Fent a **Connect** gomb → a mobilos fül (_Mobile frameworks_) → **Expo React Native**: itt látod az `EXPO_PUBLIC_SUPABASE_URL` (`https://<project-ref>.supabase.co`) és az `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_…`) értékét.
   - Ha a Connect ablak máshogy néz ki: a kulcs a **Project Settings → API Keys** oldalon van (_Publishable key_).
   - A **project ref** a cím közepén van, és a **Project Settings → General** oldalon is (_Project ID_): 20 kisbetű.

**b) A CLI összekötése a projekttel**

```powershell
npx supabase login
```

Megnyílik a böngésző. Engedélyezd a hozzáférést, majd térj vissza a terminálba: jelzi, hogy sikerült. (A belépés a Windows hitelesítőadat-kezelőjébe mentődik, nem a projektbe.)

```powershell
npx supabase link --project-ref <project-ref>
```

A `<project-ref>` helyére a saját 20 betűs azonosítód kerül (a `<` `>` jelek nélkül). Az adatbázis jelszavát kéri: másold be (gépelés közben nem látszik), majd Enter. A végén: `Finished supabase link.`

```powershell
npx supabase projects list
```

A listában ott van az `aura-dev`, és a _LINKED_ oszlopban egy **●** jelzi, hogy ehhez van kötve a projekt.

> A `link` csak a `supabase/.temp` mappába ír, ami nem kerül a gitbe. Ebben a lépésben nincs commit.

### 6. lépés – Környezeti változók

Cseréld le, illetve hozd létre ezeket (mind az [5. fejezetben](#5-fájlok-részletezése)):

- `src/core/config/envSchema.ts` – két új változó, a titkos kulcs elleni védelem, éles buildben csak `https://`;
- `src/core/config/envSchema.test.ts` – 4 új teszt;
- `src/core/config/env.ts` – a két új változó átadása;
- `jest.setup.ts` – a tesztek kitalált Supabase-értékei;
- `.env.example` – a minta a két új változóval.

Utána töltsd ki a **saját `.env.local`-odat** ([5. fejezet](#envlocal-nem-kerül-a-gitbe)): a helyi értékeket a 4. lépés kimenetéből (vagy `npm run supabase:status`), a felhősöket az 5. lépésből, megjegyzésként.

```powershell
npm test
```

Elvárt: **`Tests: 86 passed`** (16 tesztfájl).

```powershell
git add src/core/config jest.setup.ts .env.example
git commit -m "feat: validate supabase environment variables"
```

> A `git status` a `.env.local`-t nem mutatja, mert a `.gitignore` kizárja. Így is kell lennie.

**Próbáld ki a biztonsági hálót:** a `.env.local`-ban írd át a kulcs elejét `sb_secret_`-re, és indítsd el az appot (`npx expo start --clear`). Az app piros hibaképernyővel áll meg: _„Hibás környezeti beállítás (.env): … Ez a TITKOS (secret) kulcs! …”_. Állítsd vissza az eredeti kulcsot.

### 7. lépés – Titkosított munkamenet-tár

```powershell
npx expo install expo-crypto expo-secure-store
```

Elvárt verziók (a `package.json`-ban): `expo-crypto` **~58.0.9**, `expo-secure-store` **~58.0.3**.

A végén a már ismert üzenet jön:

```text
Cannot automatically write to dynamic config at: app.config.ts
Add the following to your Expo config
{ "plugins": [ "expo-secure-store" ] }
```

Az `app.json` `"plugins"` listájának **végére** (az `"expo-sqlite"` után) vedd fel: `"expo-secure-store"` ([5. fejezet](#appjson-módosítás)).

> **Mit csinál ez a plugin?** Androidon kizárja a kulcstár adatait az automatikus Google-mentésből. Egy másik telefonra visszaállítva ezeket úgysem lehetne visszafejteni, mert a hardveres kulcsok nem költöznek. (Ilyenkor a mi tárunk a visszafejthetetlen munkamenetet törli, és az app úgy indul, mintha nem lett volna bejelentkezve.) Az Expo Go a plugint figyelmen kívül hagyja, a kulcstár ott is működik.

Hozd létre az új fájlokat ([5. fejezet](#5-fájlok-részletezése)):

- `src/infrastructure/storage/encryptedStorage.ts` – a titkosított tár logikája (natív modulok nélkül);
- `src/infrastructure/storage/encryptedStorage.test.ts` – 8 teszt;
- `src/infrastructure/storage/secureSessionStorage.ts` – az expo-crypto és az expo-secure-store bekötése.

```powershell
npm test
```

Elvárt: **`Tests: 94 passed`** (17 tesztfájl).

```powershell
git add package.json package-lock.json app.json src/infrastructure/storage
git commit -m "feat: store the auth session encrypted on the device"
```

### 8. lépés – Supabase kliens és generált típusok

```powershell
npx expo install @supabase/supabase-js
```

Elvárt verzió: `@supabase/supabase-js` **2.x** (pl. `^2.120.0`). Plugin üzenet most nincs.

> A Supabase saját útmutatója a `react-native-url-polyfill` csomagot is telepítteti. **Nálunk nem kell:** az Expo SDK 58 beépítve tartalmazza a `URL`-t. Az Expo útmutatója ezért ki is hagyja.

**Típusgenerálás.** A helyi Supabase fusson (`npm run supabase:status`), majd:

```powershell
npm run db:types
```

Ez létrehozza az `src/infrastructure/supabase/database.types.ts` fájlt. Néhány tucat sor, és a `public` séma még üres (`[_ in never]: never`), mert nincs egy táblánk sem. A 6. feladattól minden migráció után újra lefuttatod.

> ⚠️ Ezt a fájlt **soha ne szerkeszd kézzel**: a következő `npm run db:types` felülírja. És ne futtasd a `npx supabase gen types … > fájl` parancsot közvetlenül a PowerShellben (lásd a [3. fejezet 3. pontját](#négy-tudnivaló-ami-nem-magától-értetődő)).

A generált fájlt az ESLint ne ellenőrizze: az `eslint.config.js`-ben bővítsd az `ignores` sort ([5. fejezet](#eslintconfigjs-módosítás)).

Hozd létre az új fájlokat ([5. fejezet](#5-fájlok-részletezése)):

- `src/infrastructure/supabase/devServerUrl.ts` – a 127.0.0.1 → Metro cím csere fejlesztés közben;
- `src/infrastructure/supabase/devServerUrl.test.ts` – 5 teszt;
- `src/infrastructure/supabase/config.ts` – a végleges cím és kulcs;
- `src/infrastructure/supabase/client.ts` – maga a kliens.

```powershell
npm run typecheck
npm test
```

Elvárt: a `typecheck` hiba nélkül lefut, és **`Tests: 99 passed`** (18 tesztfájl).

```powershell
git add package.json package-lock.json eslint.config.js src/infrastructure/supabase
git commit -m "feat: add supabase client with generated database types"
```

### 9. lépés – Kapcsolat-ellenőrzés induláskor, és kipróbálás

Hozd létre, illetve cseréld le ezeket ([5. fejezet](#5-fájlok-részletezése)):

- `src/infrastructure/supabase/healthCheck.ts` – a szerver és a titkosított tár ellenőrzése;
- `src/infrastructure/supabase/healthCheck.test.ts` – 7 teszt;
- `src/infrastructure/supabase/devDiagnostics.ts` – az eredmény kiírása a terminálba;
- `src/app/_layout.tsx` – fejlesztés közben induláskor lefuttatja az ellenőrzést.

```powershell
npm test
```

Elvárt: **`Tests: 106 passed`** (19 tesztfájl).

**Kipróbálás a helyi Supabase-szel:**

1. A helyi Supabase fusson (`npm run supabase:status`).
2. `npx expo start --clear`, majd nyisd meg az appot a telefonon (Expo Go) vagy az emulátoron (`a`).
3. A terminálban ezt látod (a sorok eleje kicsit eltérhet):

   ```text
   [INFO] [RootLayout] Az alkalmazás elindult { appEnv: 'development' }
   [INFO] [Supabase] A szerver elérhető: http://192.168.1.23:54321
   [INFO] [Supabase] A titkosított munkamenet-tár működik
   [INFO] [Supabase] Mentett munkamenet: nincs
   ```

   Az IP-cím a gépedé: ugyanaz, mint a Metro címében (`exp://192.168.1.23:8081`). A „Mentett munkamenet: nincs” rendben van, a bejelentkezés a 7. feladatban jön.

4. **Leállítás próbája:** egy második terminálban `npm run supabase:stop`, majd a Metro terminálban `r` (újratöltés). Most ezt kapod: _„A szerver nem érhető el. Fut a Docker Desktop és a helyi Supabase (npm run supabase:start)?”_. Az appban egy sárga figyelmeztetés is megjelenhet alul (csak fejlesztés közben). Az app tovább működik. Indítsd újra: `npm run supabase:start`.

**Kipróbálás a felhős projekttel:**

1. A `.env.local`-ban tedd a `#` jelet a két helyi sor elé, és vedd ki a két felhős sor elől.
2. Állítsd le a Metrót (`Ctrl+C`), és indítsd újra: `npx expo start --clear`. (A `--clear` kell, különben a régi érték maradhat bent.)
3. A terminálban: _„A szerver elérhető: https://<project-ref>.supabase.co”_.
4. Állítsd vissza a `.env.local`-t a helyi értékekre, és indítsd újra a Metrót `--clear`-rel.

```powershell
git add src/infrastructure/supabase src/app/_layout.tsx
git commit -m "feat: check the backend connection on startup in development"
```

### 10. lépés – A mappa leírása

Cseréld le az `src/infrastructure/README.md` tartalmát ([5. fejezet](#srcinfrastructurereadmemd)).

```powershell
git add src/infrastructure/README.md
git commit -m "docs: describe supabase folder and encrypted session storage"
```

### 11. lépés – Végső ellenőrzés és beolvasztás

```powershell
npm run validate
```

**Mindennek zöldnek kell lennie** (`Tests: 106 passed`, 19 tesztfájl). Utána nézd végig a [Definition of Done](#6-ellenőrzés--definition-of-done) listát.

Feltöltés és Pull Request:

```powershell
git push -u origin feature/supabase-setup
```

1. A GitHubon nyiss egy **Pull Requestet** (`feature/supabase-setup` → `main`).
2. Várd meg, amíg a **CI zöld** lesz. (A CI-nak nem kell Supabase: a tesztek a `jest.setup.ts` kitalált értékeivel futnak.)
3. Kattints a _Merge pull request_ gombra.

Utána helyben:

```powershell
git switch main
git pull
git branch -d feature/supabase-setup
```

---

## 5. Fájlok részletezése

### A projekt szerkezete a feladat végén

Csak az új (🆕) és a módosított (✏️) fájlok:

```text
Aura/
├── docs/
│   ├── ARCHITECTURE.md                         ✏️ (új döntések, kockázatok, szavak)
│   └── tasks/05-supabase-setup.md              🆕 (ez a fájl)
├── src/
│   ├── app/
│   │   └── _layout.tsx                         ✏️ (induláskori ellenőrzés)
│   ├── core/config/
│   │   ├── env.ts                              ✏️
│   │   ├── envSchema.test.ts                   ✏️
│   │   └── envSchema.ts                        ✏️
│   └── infrastructure/
│       ├── README.md                           ✏️
│       ├── storage/
│       │   ├── encryptedStorage.test.ts        🆕
│       │   ├── encryptedStorage.ts             🆕
│       │   └── secureSessionStorage.ts         🆕
│       └── supabase/
│           ├── client.ts                       🆕
│           ├── config.ts                       🆕
│           ├── database.types.ts               🆕 (generált: npm run db:types)
│           ├── devDiagnostics.ts               🆕
│           ├── devServerUrl.test.ts            🆕
│           ├── devServerUrl.ts                 🆕
│           ├── healthCheck.test.ts             🆕
│           └── healthCheck.ts                  🆕
├── supabase/
│   ├── .gitignore                              🆕 (generált: supabase init)
│   └── config.jsonc                            🆕 (generált, két módosítással)
├── .env.example                                ✏️
├── .env.local                                  ✏️ (nem kerül a gitbe)
├── app.json                                    ✏️ (expo-secure-store plugin)
├── eslint.config.js                            ✏️ (a generált típusok kizárása)
├── jest.setup.ts                               ✏️
├── package.json                                ✏️ (csomagok, szkriptek, lint-staged)
└── package-lock.json                           ✏️
```

**Import konvenció** (ugyanaz, mint eddig):

- Az `infrastructure`-nek nincs kirakata, onnan a fájlt közvetlenül importáljuk: `@/infrastructure/supabase/client`.
- Mappán belül relatívan: `import { supabaseConfig } from './config'`.
- A típusokat `import type`-pal hozzuk be: `import type { Database } from './database.types'`. Így a lefordított appba nem kerül belőlük semmi.

---

### `package.json` módosítás

A csomagokat az `npm install` és az `npx expo install` írja be, azokat ne kézzel vedd fel. Elvárt állapot a `dependencies`-ben (ábécérendben, a többi sor között):

```json
"@supabase/supabase-js": "^2.120.0",
"expo-crypto": "~58.0.9",
"expo-secure-store": "~58.0.3",
```

és a `devDependencies`-ben:

```json
"supabase": "3.5.0",
```

**Kézzel** ezt a kettőt módosítsd. A `"scripts"` részben a `"validate"` sor után vedd fel a négy új szkriptet:

```json
"validate": "npm run typecheck && npm run lint && npm run format:check && npm test",
"supabase:start": "supabase start",
"supabase:stop": "supabase stop",
"supabase:status": "supabase status",
"db:types": "supabase gen types --lang=typescript --schema public > src/infrastructure/supabase/database.types.ts && prettier --write src/infrastructure/supabase/database.types.ts",
"prepare": "husky"
```

A `"lint-staged"` részben a második mintába kerüljön be a `jsonc` is (így commitkor a `config.jsonc` is formázódik):

```json
"lint-staged": {
  "*.{ts,tsx,js,jsx}": [
    "eslint --fix",
    "prettier --write"
  ],
  "*.{json,jsonc,md,yml,yaml}": [
    "prettier --write"
  ]
}
```

| Szkript           | Mit csinál?                                                                                                                                      |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `supabase:start`  | Elindítja a helyi Supabase-t (a Docker Desktopnak futnia kell)                                                                                   |
| `supabase:stop`   | Leállítja. Az adatok megmaradnak                                                                                                                 |
| `supabase:status` | Kiírja a címeket és a kulcsokat                                                                                                                  |
| `db:types`        | A helyi adatbázisból legenerálja a TypeScript típusokat, majd megformázza őket. A `--schema public` miatt csak a mi sémánk típusai kerülnek bele |

---

### `app.json` módosítás

A `"plugins"` lista vége:

```json
      "expo-sqlite",
      "expo-secure-store"
    ],
```

---

### `supabase/config.jsonc` módosítás

A fájlt az `npx supabase init` hozta létre (kb. 500 sor). **Két helyen** módosíts. A VS Code-ban `Ctrl+F`-fel keresd meg a sorokat.

**1. Az `"api"` részben** (a fájl elején) ezt a megjegyzésbe tett sort:

```jsonc
// "auto_expose_new_tables": true,
```

cseréld erre a két sorra:

```jsonc
    // Aura: a felhős projekthez igazodva KI van kapcsolva. Minden új táblához kifejezett GRANT kell (6. feladat).
    "auto_expose_new_tables": false,
```

**2. A fájl vége felé**, a felső szintű `"analytics"` részben (**nem** a `"storage"` alatti, azonos nevű `"analytics"`-ben, ott már `false` van):

```jsonc
  "analytics": {
    "enabled": true,
```

legyen ez:

```jsonc
  "analytics": {
    // Aura: kikapcsolva. Windowson a naplógyűjtő (vector) külön Docker-beállítás nélkül nem indul el,
    // és így kevesebb memóriát használ a helyi Supabase.
    "enabled": false,
```

> A felső szintű `"analytics"` közvetlenül az `"edge_runtime"` rész után jön, és van benne egy `"port": 54327` sor. Erről ismered fel.
>
> A `"project_id"` értéke a mappa neve (`"Aura"`), ezt hagyd így. A Docker ezzel nevezi el a konténereket (pl. `supabase_db_Aura`).

---

### `eslint.config.js` módosítás

Az `ignores` sor a fájl elején:

```js
  {
    // A generált fájlokat nem ellenőrizzük: azokat nem mi írjuk (npm run db:types)
    ignores: ['dist/*', '.expo/*', 'coverage/*', 'src/infrastructure/supabase/database.types.ts'],
  },
```

---

### `.env.example`

```bash
# Másold le .env.local néven, és töltsd ki a saját értékeiddel.
# ⚠️ Minden EXPO_PUBLIC_ kezdetű érték bekerül az appba – titkot SOHA ne írj ide!

# Az alkalmazás környezete: development | preview | production
EXPO_PUBLIC_APP_ENV=development

# Supabase – a helyi értékeket az `npm run supabase:status` írja ki (Project URL, Publishable).
# A felhős projekt értékei: Supabase Dashboard → Connect.
EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
# A titkos kulcs (sb_secret_…) és az adatbázis jelszava SOHA nem kerülhet ebbe a fájlba!
```

---

### `.env.local` (nem kerül a gitbe)

Ez a **te** fájlod, a saját értékeiddel. A minta:

```bash
EXPO_PUBLIC_APP_ENV=development

# Helyi Supabase (npm run supabase:status → Project URL, Publishable)
EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_<a te helyi kulcsod>

# Felhős fejlesztői projekt (aura-dev). Váltás: tedd a # jelet a fenti két sor elé,
# vedd ki az alábbi kettő elől, majd: npx expo start --clear
# EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
# EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_<a felhős kulcs>
```

> A `<…>` részek helyére a saját értékeid kerülnek, a `<` `>` jelek nélkül. Egy változó egyszerre csak egyszer legyen aktív (`#` nélkül).

---

### `jest.setup.ts`

```ts
/**
 * Jest beállítás – minden tesztfájl előtt lefut (package.json → jest.setupFiles).
 */

/**
 * A Jest nem olvassa be a .env.local fájlt (a CI-ban nincs is ilyen), ezért a tesztek
 * környezetét itt adjuk meg. E nélkül az env.ts-t importáló kód hibát dobna.
 * A Supabase értékei csak kitaláltak: a tesztek soha nem hívják a valódi szervert.
 */
process.env.EXPO_PUBLIC_APP_ENV = 'development';
process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:54321';
process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_jest';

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

---

### `src/core/config/envSchema.ts`

```ts
import { z } from 'zod';

import { AppError } from '@/core/errors/AppError';

/** A Supabase nyilvános kulcsának eleje. Ez az egyetlen kulcs, ami az appba kerülhet. */
const PUBLISHABLE_KEY_PREFIX = 'sb_publishable_';
/** A Supabase TITKOS kulcsának eleje. Ez soha nem kerülhet az appba! */
const SECRET_KEY_PREFIX = 'sb_secret_';

/**
 * A környezeti változók sémája – itt sorolunk fel minden változót, amit az app használ.
 *
 * ⚠️ Minden EXPO_PUBLIC_ kezdetű változó bekerül az alkalmazás kódjába,
 * így bárki kiolvashatja. Titkos kulcsot SOHA ne tegyél ide!
 */
export const envSchema = z
  .object({
    EXPO_PUBLIC_APP_ENV: z.enum(['development', 'preview', 'production']),

    /** A Supabase címe. Helyben: http://127.0.0.1:54321, a felhőben: https://<azonosító>.supabase.co */
    EXPO_PUBLIC_SUPABASE_URL: z.url({
      protocol: /^https?$/,
      error: 'Érvényes http:// vagy https:// cím kell (pl. http://127.0.0.1:54321).',
    }),

    /** A Supabase NYILVÁNOS kulcsa (sb_publishable_…). */
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z
      .string()
      // A biztonsági háló: ha valaki véletlenül a titkos kulcsot másolná be, az app el sem indul
      .refine((key) => !key.startsWith(SECRET_KEY_PREFIX), {
        error: 'Ez a TITKOS (secret) kulcs! Az appba csak a nyilvános (sb_publishable_…) kerülhet.',
        abort: true,
      })
      .refine((key) => key.startsWith(PUBLISHABLE_KEY_PREFIX), {
        error: 'A nyilvános kulcs sb_publishable_ kezdetű (a Supabase-ben: Publishable key).',
      }),
  })
  // Éles appban a forgalom csak titkosított (https) kapcsolaton mehet
  .refine(
    (env) =>
      env.EXPO_PUBLIC_APP_ENV !== 'production' ||
      env.EXPO_PUBLIC_SUPABASE_URL.startsWith('https://'),
    {
      error: 'Éles (production) buildben csak https:// cím lehet.',
      path: ['EXPO_PUBLIC_SUPABASE_URL'],
    },
  );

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

> **Mi az `abort: true`?** Ha az első ellenőrzés elbukik (titkos kulcs), a második (`sb_publishable_` előtag) már le sem fut. Így csak egy, a lényeget mondó hibaüzenetet kapsz, nem kettőt.

---

### `src/core/config/envSchema.test.ts`

```ts
import { AppError } from '@/core/errors/AppError';

import { parseEnv } from './envSchema';

/** Egy érvényes, helyi fejlesztői beállítás – a tesztek ebből indulnak ki. */
const VALID_ENV = {
  EXPO_PUBLIC_APP_ENV: 'development',
  EXPO_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_teszt',
};

describe('parseEnv', () => {
  it('érvényes beállítást elfogad', () => {
    expect(parseEnv(VALID_ENV)).toEqual(VALID_ENV);
  });

  it('hiányzó változónál AppError-t dob', () => {
    expect(() => parseEnv({})).toThrow(AppError);
  });

  it('ismeretlen környezetnévnél hibát dob, és megnevezi a hibás változót', () => {
    expect(() => parseEnv({ ...VALID_ENV, EXPO_PUBLIC_APP_ENV: 'staging' })).toThrow(
      /EXPO_PUBLIC_APP_ENV/,
    );
  });

  it('érvénytelen Supabase címnél hibát dob', () => {
    expect(() => parseEnv({ ...VALID_ENV, EXPO_PUBLIC_SUPABASE_URL: '127.0.0.1:54321' })).toThrow(
      /EXPO_PUBLIC_SUPABASE_URL/,
    );
  });

  it('a titkos (secret) kulcsot elutasítja, és figyelmeztet', () => {
    expect(() =>
      parseEnv({ ...VALID_ENV, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_abc' }),
    ).toThrow(/TITKOS/);
  });

  it('a régi formátumú (JWT) kulcsot elutasítja', () => {
    expect(() =>
      parseEnv({
        ...VALID_ENV,
        EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'eyJhbGciOiJIUzI1NiJ9.e30.x',
      }),
    ).toThrow(/sb_publishable_/);
  });

  it('éles buildben csak https címet fogad el', () => {
    expect(() => parseEnv({ ...VALID_ENV, EXPO_PUBLIC_APP_ENV: 'production' })).toThrow(/https/);
    expect(
      parseEnv({
        ...VALID_ENV,
        EXPO_PUBLIC_APP_ENV: 'production',
        EXPO_PUBLIC_SUPABASE_URL: 'https://abcdefgh.supabase.co',
      }).EXPO_PUBLIC_APP_ENV,
    ).toBe('production');
  });
});
```

---

### `src/core/config/env.ts`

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
  EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
});
```

---

### `src/infrastructure/storage/encryptedStorage.ts`

```ts
import { createLogger } from '@/core/logger/logger';

import type { KeyValueStorage } from './keyValueStorage';

const logger = createLogger('encryptedStorage');

/**
 * Aszinkron kulcs–érték tár: a metódusok Promise-t adnak vissza.
 * A Supabase ilyen alakú tárba menti a bejelentkezési munkamenetet.
 */
export type AsyncKeyValueStorage = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
};

/** A titkosító kulcs biztonságos tárolója (a telefonon: iOS Keychain / Android Keystore). */
export type SecretStore = {
  get: (name: string) => Promise<string | null>;
  set: (name: string, value: string) => Promise<void>;
};

/** Titkosítás és visszafejtés egy kulccsal (a telefonon: AES-256-GCM). */
export type Cipher = {
  generateKey: () => Promise<string>;
  encrypt: (plaintext: string, key: string) => Promise<string>;
  decrypt: (ciphertext: string, key: string) => Promise<string>;
};

export type EncryptedStorageDeps = {
  /** Ide kerül a titkosított szöveg (a telefonon: expo-sqlite). */
  storage: KeyValueStorage;
  /** Ide kerül a titkosító kulcs. */
  secretStore: SecretStore;
  cipher: Cipher;
  /** A titkosító kulcs neve a `secretStore`-ban. */
  keyName: string;
};

/**
 * Titkosított tárat készít: minden értéket titkosítva ment a `storage`-ba, a kulcsot
 * pedig külön, a `secretStore`-ban tartja. A kulcs az első mentéskor jön létre.
 *
 * A függőségeket paraméterként kapja (Dependency Injection), ezért a teszt egyszerű,
 * memóriában működő változatokat adhat át neki – telefon és natív modulok nélkül.
 */
export function createEncryptedStorage({
  storage,
  secretStore,
  cipher,
  keyName,
}: EncryptedStorageDeps): AsyncKeyValueStorage {
  let keyPromise: Promise<string> | null = null;

  /**
   * Betölti a kulcsot, vagy ha még nincs, létrehozza. Az eredményt megjegyzi, így egyszerre
   * érkező hívások sem hozhatnak létre két különböző kulcsot (a második felülírná az elsőt).
   */
  function getOrCreateKey(): Promise<string> {
    keyPromise ??= (async () => {
      const existing = await secretStore.get(keyName);
      if (existing !== null) {
        return existing;
      }
      const created = await cipher.generateKey();
      await secretStore.set(keyName, created);
      return created;
    })().catch((error: unknown) => {
      // Hiba esetén nem jegyezzük meg a sikertelen próbát: a következő hívás újra megpróbálja
      keyPromise = null;
      throw error;
    });
    return keyPromise;
  }

  return {
    async getItem(key) {
      const encrypted = storage.getItem(key);
      if (encrypted === null) {
        return null;
      }

      // Ha a kulcstár nem érhető el, a hiba továbbmegy, és a mentett adat megmarad
      const secret = await getOrCreateKey();
      try {
        return await cipher.decrypt(encrypted, secret);
      } catch (error) {
        // Elveszett a kulcs (pl. biztonsági mentésből visszaállított telefon), vagy sérült az adat:
        // ezt már soha nem lehet visszafejteni, ezért töröljük. Az app úgy megy tovább, mintha
        // nem lett volna mentett munkamenet.
        logger.warn('A mentett adat nem fejthető vissza, ezért töröljük', { key, error });
        storage.removeItem(key);
        return null;
      }
    },

    async setItem(key, value) {
      const secret = await getOrCreateKey();
      storage.setItem(key, await cipher.encrypt(value, secret));
    },

    async removeItem(key) {
      storage.removeItem(key);
    },
  };
}
```

> **Mikor töröljük a mentett adatot, és mikor nem?**
>
> - **Töröljük**, ha a visszafejtés nem sikerül. Ez akkor történik, ha a kulcs elveszett, vagy az adat sérült. Az ilyen adatot már soha nem lehet visszafejteni, fölösleges megtartani.
> - **Nem töröljük**, ha maga a kulcstár nem érhető el (pl. egy pillanatnyi rendszerhiba). Ilyenkor a hiba továbbmegy, és a munkamenet megmarad a következő próbálkozásra. Különben egy átmeneti hiba miatt az anonim felhasználó elveszítené a beszélgetéseit (7. feladat).

---

### `src/infrastructure/storage/encryptedStorage.test.ts`

```ts
import { createEncryptedStorage, type Cipher, type SecretStore } from './encryptedStorage';
import type { KeyValueStorage } from './keyValueStorage';

const KEY_NAME = 'teszt.kulcs';

/** Memóriában tároló kulcs–érték tár (a valódi az expo-sqlite). */
function createMemoryStorage(): KeyValueStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

/** Memóriában tároló kulcstár (a valódi az expo-secure-store). */
function createMemorySecretStore(): SecretStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    get: async (name) => data.get(name) ?? null,
    set: async (name, value) => {
      data.set(name, value);
    },
  };
}

/**
 * Teszthez készült „titkosítás”: a szöveg elé írja a kulcsot. Nem biztonságos, de
 * pontosan úgy viselkedik, mint a valódi: rossz kulccsal a visszafejtés hibát dob.
 */
function createFakeCipher(): Cipher & { generateKey: jest.Mock } {
  let counter = 0;
  return {
    generateKey: jest.fn(async () => `kulcs-${++counter}`),
    encrypt: async (plaintext, key) => `${key}|${plaintext}`,
    decrypt: async (ciphertext, key) => {
      const prefix = `${key}|`;
      if (!ciphertext.startsWith(prefix)) {
        throw new Error('Hibás kulcs');
      }
      return ciphertext.slice(prefix.length);
    },
  };
}

function setup() {
  const storage = createMemoryStorage();
  const secretStore = createMemorySecretStore();
  const cipher = createFakeCipher();
  const encrypted = createEncryptedStorage({ storage, secretStore, cipher, keyName: KEY_NAME });
  return { storage, secretStore, cipher, encrypted };
}

describe('createEncryptedStorage', () => {
  it('a mentett értéket visszaadja, de a tárba csak titkosítva kerül', async () => {
    const { storage, encrypted } = setup();

    await encrypted.setItem('munkamenet', 'titkos-token');

    expect(await encrypted.getItem('munkamenet')).toBe('titkos-token');
    expect(storage.data.get('munkamenet')).not.toBe('titkos-token');
  });

  it('nem létező kulcsra null-t ad', async () => {
    const { encrypted } = setup();

    expect(await encrypted.getItem('nincs-ilyen')).toBeNull();
  });

  it('a titkosító kulcsot az első mentéskor hozza létre, és a kulcstárba teszi', async () => {
    const { secretStore, cipher, encrypted } = setup();

    await encrypted.setItem('a', '1');
    await encrypted.setItem('b', '2');

    expect(cipher.generateKey).toHaveBeenCalledTimes(1);
    expect(secretStore.data.get(KEY_NAME)).toBe('kulcs-1');
  });

  it('egyszerre érkező mentéseknél is csak EGY kulcs jön létre', async () => {
    const { cipher, encrypted } = setup();

    await Promise.all([encrypted.setItem('a', '1'), encrypted.setItem('b', '2')]);

    expect(cipher.generateKey).toHaveBeenCalledTimes(1);
    expect(await encrypted.getItem('a')).toBe('1');
    expect(await encrypted.getItem('b')).toBe('2');
  });

  it('a már meglévő kulcsot használja (pl. az app újraindítása után)', async () => {
    const { storage, secretStore, cipher, encrypted } = setup();
    await encrypted.setItem('munkamenet', 'token');

    // „Újraindítás”: új tár-példány ugyanazokkal az adatokkal
    const restarted = createEncryptedStorage({ storage, secretStore, cipher, keyName: KEY_NAME });

    expect(await restarted.getItem('munkamenet')).toBe('token');
    expect(cipher.generateKey).toHaveBeenCalledTimes(1);
  });

  it('ha a kulcs elveszett, a visszafejthetetlen adatot törli, és null-t ad', async () => {
    const { storage, secretStore, cipher, encrypted } = setup();
    await encrypted.setItem('munkamenet', 'token');

    // Pl. biztonsági mentésből visszaállított telefon: az adat megvan, a kulcs nincs
    secretStore.data.clear();
    const restored = createEncryptedStorage({ storage, secretStore, cipher, keyName: KEY_NAME });
    // A figyelmeztetést „elnyeljük”, hogy ne szemetelje a teszt kimenetét – de ellenőrizzük
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});

    expect(await restored.getItem('munkamenet')).toBeNull();
    expect(storage.data.has('munkamenet')).toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);

    warn.mockRestore();
  });

  it('ha a kulcstár nem érhető el, hibát jelez, és NEM törli a mentett adatot', async () => {
    const { storage, secretStore, cipher, encrypted } = setup();
    await encrypted.setItem('munkamenet', 'token');

    const brokenStore: SecretStore = {
      get: async () => {
        throw new Error('A kulcstár nem érhető el');
      },
      set: secretStore.set,
    };
    const locked = createEncryptedStorage({
      storage,
      secretStore: brokenStore,
      cipher,
      keyName: KEY_NAME,
    });

    await expect(locked.getItem('munkamenet')).rejects.toThrow('A kulcstár nem érhető el');
    expect(storage.data.has('munkamenet')).toBe(true);
  });

  it('a törlés eltávolítja az értéket', async () => {
    const { encrypted } = setup();
    await encrypted.setItem('munkamenet', 'token');

    await encrypted.removeItem('munkamenet');

    expect(await encrypted.getItem('munkamenet')).toBeNull();
  });
});
```

> A teszt **valódi titkosítás nélkül** fut: a `createEncryptedStorage` a függőségeit paraméterként kapja, így a teszt egyszerű, memóriában működő változatokat ad át neki. Ez a SOLID **D** betűje (Dependency Inversion) a gyakorlatban: a logika az interfésztől függ, nem az expo-cryptótól.

---

### `src/infrastructure/storage/secureSessionStorage.ts`

```ts
import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

import { createEncryptedStorage, type Cipher, type SecretStore } from './encryptedStorage';
import { keyValueStorage } from './keyValueStorage';

/** A titkosító kulcs neve a kulcstárban. ⚠️ Ne nevezd át: a régi néven mentett kulcs elveszne. */
const SESSION_KEY_NAME = 'aura.session-key';

/**
 * Adapter az expo-secure-store köré: a titkosító kulcs az iOS Keychainbe, illetve az
 * Android Keystore által védett tárba kerül. Az AFTER_FIRST_UNLOCK miatt a kulcs akkor is
 * olvasható, ha a telefon le van zárva (de a bekapcsolása óta egyszer már feloldották).
 * Így a háttérben futó munkamenet-frissítés sem akad el.
 */
const secureKeyStore: SecretStore = {
  get: (name) => SecureStore.getItemAsync(name),
  set: (name, value) =>
    SecureStore.setItemAsync(name, value, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK }),
};

/**
 * Adapter az expo-crypto köré: AES-256-GCM titkosítás. A GCM azt is észreveszi, ha valaki
 * belepiszkált a titkosított adatba (ilyenkor a visszafejtés hibát dob).
 * A kulcsot hexadecimális szövegként, a titkosított adatot base64 szövegként tároljuk.
 */
const aesGcmCipher: Cipher = {
  generateKey: async () => {
    const key = await AESEncryptionKey.generate();
    return key.encoded('hex');
  },
  encrypt: async (plaintext, keyHex) => {
    const key = await AESEncryptionKey.import(keyHex, 'hex');
    const sealed = await aesEncryptAsync(new TextEncoder().encode(plaintext), key);
    return sealed.combined('base64');
  },
  decrypt: async (ciphertext, keyHex) => {
    const key = await AESEncryptionKey.import(keyHex, 'hex');
    const bytes = await aesDecryptAsync(AESSealedData.fromCombined(ciphertext), key);
    return new TextDecoder().decode(bytes);
  },
};

/**
 * Titkosított tár a bejelentkezési munkamenethez (Supabase). A titkosított adat az
 * expo-sqlite tárba kerül, a kulcs a telefon kulcstárába.
 */
export const secureSessionStorage = createEncryptedStorage({
  storage: keyValueStorage,
  secretStore: secureKeyStore,
  cipher: aesGcmCipher,
  keyName: SESSION_KEY_NAME,
});
```

> **Miért nincs ehhez teszt?** Ez a fájl csak „összedugja” a natív modulokat. Azok a tesztkörnyezetben nem futnak, a logika pedig már tesztelve van (`encryptedStorage.test.ts`). Hogy a telefonon tényleg működik, azt a 9. lépés induláskori ellenőrzése mutatja meg: _„A titkosított munkamenet-tár működik”_.

---

### `src/infrastructure/supabase/database.types.ts` (generált)

**Ezt nem kell bemásolnod:** az `npm run db:types` hozza létre ([8. lépés](#8-lépés--supabase-kliens-és-generált-típusok)). Tájékoztatásul, az eleje kb. így néz ki:

```ts
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // ...
  public: {
    Tables: {
      [_ in never]: never;
    };
    // ... Views, Functions, Enums, CompositeTypes – mind üres
  };
};

// ... utána segédtípusok: Tables<'tabla'>, TablesInsert<'tabla'>, Enums<'enum'> stb.
```

A `[_ in never]: never` azt jelenti: „itt nincs semmi”. A 6. feladat első migrációja után itt jelennek meg a táblák.

---

### `src/infrastructure/supabase/devServerUrl.ts`

```ts
/** A „saját gép” címei. A telefonon ezek a telefont jelentik, nem a számítógépet! */
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost']);

/** IPv4 cím, pl. 192.168.1.23 */
const IPV4_PATTERN = /^\d{1,3}(\.\d{1,3}){3}$/;

/**
 * Fejlesztéshez: a helyi Supabase címét (http://127.0.0.1:54321) a telefon számára is
 * elérhetővé teszi.
 *
 * A gond: a 127.0.0.1 mindig „ez a gép”. A számítógépen ez a számítógép, a telefonon
 * viszont maga a telefon – ott nem fut Supabase. A megoldás: a Metro szerver címét
 * (amit az `npx expo start` ír ki, pl. 192.168.1.23:8081) a telefon már eléri, mert onnan
 * tölti le az appot. A Supabase ugyanazon a gépen fut, csak másik porton (54321).
 *
 * @param url A Supabase címe a .env.local-ból.
 * @param metroHostUri A Metro szerver címe (`Constants.expoConfig.hostUri`), pl. „192.168.1.23:8081”.
 * @returns A telefonról is elérhető cím. A felhős címhez (https://….supabase.co) nem nyúl.
 */
export function resolveDevServerUrl(url: string, metroHostUri: string | undefined): string {
  if (!metroHostUri) {
    return url;
  }

  const { hostname } = new URL(url);
  if (!LOOPBACK_HOSTS.has(hostname)) {
    return url;
  }

  const metroHost = metroHostUri.split(':')[0] ?? '';
  // Csak IP-címre cserélünk. Tunnel módban (npx expo start --tunnel) a Metro címe egy
  // internetes név, azon keresztül a helyi Supabase nem érhető el.
  if (!IPV4_PATTERN.test(metroHost)) {
    return url;
  }

  return url.replace(hostname, metroHost);
}
```

---

### `src/infrastructure/supabase/devServerUrl.test.ts`

```ts
import { resolveDevServerUrl } from './devServerUrl';

const LOCAL_URL = 'http://127.0.0.1:54321';

describe('resolveDevServerUrl', () => {
  it('a 127.0.0.1-et a Metro szerver IP-címére cseréli (a port marad)', () => {
    expect(resolveDevServerUrl(LOCAL_URL, '192.168.1.23:8081')).toBe('http://192.168.1.23:54321');
  });

  it('a localhost-ot is lecseréli', () => {
    expect(resolveDevServerUrl('http://localhost:54321', '10.0.0.5:8081')).toBe(
      'http://10.0.0.5:54321',
    );
  });

  it('a felhős címhez nem nyúl', () => {
    const cloudUrl = 'https://abcdefgh.supabase.co';
    expect(resolveDevServerUrl(cloudUrl, '192.168.1.23:8081')).toBe(cloudUrl);
  });

  it('ha nincs Metro cím (pl. éles build), nem változtat', () => {
    expect(resolveDevServerUrl(LOCAL_URL, undefined)).toBe(LOCAL_URL);
  });

  it('tunnel módban (nem IP-cím) nem változtat', () => {
    expect(resolveDevServerUrl(LOCAL_URL, 'abc-anonymous-8081.exp.direct')).toBe(LOCAL_URL);
  });
});
```

---

### `src/infrastructure/supabase/config.ts`

```ts
import Constants from 'expo-constants';

import { env } from '@/core/config/env';

import { resolveDevServerUrl } from './devServerUrl';

/**
 * A Supabase elérése: cím és nyilvános kulcs.
 * Fejlesztés közben a helyi címet a telefon számára is elérhetővé alakítjuk (lásd devServerUrl.ts).
 */
export const supabaseConfig = {
  url: __DEV__
    ? resolveDevServerUrl(env.EXPO_PUBLIC_SUPABASE_URL, Constants.expoConfig?.hostUri)
    : env.EXPO_PUBLIC_SUPABASE_URL,
  publishableKey: env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
};
```

> Az `__DEV__` csak fejlesztés közben igaz. Éles buildben a cím változtatás nélkül megy tovább, és ott az env ellenőrzés amúgy is csak `https://` címet enged.

---

### `src/infrastructure/supabase/client.ts`

```ts
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import { secureSessionStorage } from '@/infrastructure/storage/secureSessionStorage';

import { supabaseConfig } from './config';
import type { Database } from './database.types';

/**
 * Az app egyetlen Supabase kliense.
 *
 * A `<Database>` a generált adatbázis-típusokat kapcsolja be: így a TypeScript ismeri a
 * táblákat és oszlopokat (`npm run db:types` frissíti őket).
 *
 * ⚠️ Képernyők és komponensek NE importálják közvetlenül – csak a feature-ök data rétege.
 */
export const supabase = createClient<Database>(supabaseConfig.url, supabaseConfig.publishableKey, {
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

> **Mi az a `lock`, amit régebbi példákban látsz?** A régebbi React Native-es útmutatók `lock: processLock` beállítást is adtak. A mostani supabase-js maga kezeli az egyszerre érkező token-megújításokat, a `processLock` elavult (deprecated), ezért kihagyjuk.

---

### `src/infrastructure/supabase/healthCheck.ts`

```ts
import type { AsyncKeyValueStorage } from '@/infrastructure/storage/encryptedStorage';

/** Ennyi ideig várunk a szerver válaszára. */
const TIMEOUT_MS = 5000;

/**
 * A szerver-ellenőrzés eredménye:
 * - `ok`: elérhető, és elfogadja a kulcsot;
 * - `invalid-key`: elérhető, de a kulcs hibás;
 * - `unreachable`: nem érhető el (nem fut, rossz cím, tűzfal, nincs internet);
 * - `error`: elérhető, de hibát jelzett.
 */
export type ServerStatus = 'ok' | 'invalid-key' | 'unreachable' | 'error';

/**
 * Megnézi, elérhető-e a Supabase, és elfogadja-e a nyilvános kulcsot.
 * Az Auth szolgáltatás állapotjelzőjét kérdezi le, ehhez nem kell adatbázistábla.
 * Soha nem dob hibát: minden eredmény egy `ServerStatus`.
 */
export async function checkServer(
  url: string,
  publishableKey: string,
  fetchFn: typeof fetch = fetch,
): Promise<ServerStatus> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetchFn(`${url}/auth/v1/health`, {
      headers: { apikey: publishableKey },
      signal: controller.signal,
    });
    if (response.ok) {
      return 'ok';
    }
    if (response.status === 401 || response.status === 403) {
      return 'invalid-key';
    }
    return 'error';
  } catch {
    return 'unreachable';
  } finally {
    clearTimeout(timer);
  }
}

/** A próbaérték kulcsa: a valódi munkamenettel nem ütközik. */
const PROBE_KEY = 'aura.diagnostics';
const PROBE_VALUE = 'ok';

/**
 * Kipróbálja a titkosított tárat: elment egy próbaértéket, visszaolvassa, majd törli.
 * Soha nem dob hibát: `true`, ha minden lépés sikerült.
 */
export async function checkEncryptedStorage(storage: AsyncKeyValueStorage): Promise<boolean> {
  try {
    await storage.setItem(PROBE_KEY, PROBE_VALUE);
    const value = await storage.getItem(PROBE_KEY);
    await storage.removeItem(PROBE_KEY);
    return value === PROBE_VALUE;
  } catch {
    return false;
  }
}
```

---

### `src/infrastructure/supabase/healthCheck.test.ts`

```ts
import type { AsyncKeyValueStorage } from '@/infrastructure/storage/encryptedStorage';

import { checkEncryptedStorage, checkServer } from './healthCheck';

const URL = 'http://127.0.0.1:54321';
const KEY = 'sb_publishable_teszt';

/** Egy „hamis” fetch, ami a megadott állapotkóddal válaszol. */
function respondWith(status: number) {
  return jest.fn(async () => new Response(null, { status })) as unknown as jest.Mock & typeof fetch;
}

describe('checkServer', () => {
  it('az Auth állapotjelzőjét kérdezi, a nyilvános kulccsal', async () => {
    const fetchFn = respondWith(200);

    await checkServer(URL, KEY, fetchFn);

    expect(fetchFn).toHaveBeenCalledWith(
      'http://127.0.0.1:54321/auth/v1/health',
      expect.objectContaining({ headers: { apikey: KEY } }),
    );
  });

  it('200-as válasznál ok', async () => {
    expect(await checkServer(URL, KEY, respondWith(200))).toBe('ok');
  });

  it('401-es válasznál hibás kulcs', async () => {
    expect(await checkServer(URL, KEY, respondWith(401))).toBe('invalid-key');
  });

  it('500-as válasznál hiba', async () => {
    expect(await checkServer(URL, KEY, respondWith(500))).toBe('error');
  });

  it('ha a kérés el sem jut a szerverig, nem érhető el', async () => {
    const fetchFn = jest.fn(async () => {
      throw new TypeError('Network request failed');
    }) as unknown as typeof fetch;

    expect(await checkServer(URL, KEY, fetchFn)).toBe('unreachable');
  });
});

describe('checkEncryptedStorage', () => {
  it('működő tárnál true, és nem hagy maga után adatot', async () => {
    const data = new Map<string, string>();
    const storage: AsyncKeyValueStorage = {
      getItem: async (key) => data.get(key) ?? null,
      setItem: async (key, value) => {
        data.set(key, value);
      },
      removeItem: async (key) => {
        data.delete(key);
      },
    };

    expect(await checkEncryptedStorage(storage)).toBe(true);
    expect(data.size).toBe(0);
  });

  it('hibás tárnál false', async () => {
    const storage: AsyncKeyValueStorage = {
      getItem: async () => null,
      setItem: async () => {
        throw new Error('A kulcstár nem érhető el');
      },
      removeItem: async () => {},
    };

    expect(await checkEncryptedStorage(storage)).toBe(false);
  });
});
```

---

### `src/infrastructure/supabase/devDiagnostics.ts`

```ts
import { createLogger } from '@/core/logger/logger';
import { secureSessionStorage } from '@/infrastructure/storage/secureSessionStorage';

import { supabase } from './client';
import { supabaseConfig } from './config';
import { checkEncryptedStorage, checkServer, type ServerStatus } from './healthCheck';

const logger = createLogger('Supabase');

/** Mit írjunk ki az egyes szerver-állapotoknál? */
const SERVER_MESSAGES: Record<ServerStatus, string> = {
  ok: 'A szerver elérhető',
  'invalid-key':
    'A szerver elérhető, de nem fogadja el a kulcsot. Ellenőrizd az EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY értékét',
  unreachable:
    'A szerver nem érhető el. Fut a Docker Desktop és a helyi Supabase (npm run supabase:start)?',
  error: 'A szerver hibát jelzett. Nézd meg a Docker Desktopban a Supabase konténereket',
};

/**
 * Fejlesztői ellenőrzés induláskor: elérhető-e a Supabase, működik-e a titkosított
 * munkamenet-tár, és van-e mentett munkamenet. Az eredmény a terminálban látszik.
 * Csak fejlesztés közben fut (a hívása `if (__DEV__)` mögött van). Soha nem dob hibát.
 */
export async function logSupabaseDiagnostics(): Promise<void> {
  const { url, publishableKey } = supabaseConfig;

  const server = await checkServer(url, publishableKey);
  const log = server === 'ok' ? logger.info : logger.warn;
  log(`${SERVER_MESSAGES[server]}: ${url}`);

  const storageWorks = await checkEncryptedStorage(secureSessionStorage);
  if (storageWorks) {
    logger.info('A titkosított munkamenet-tár működik');
  } else {
    logger.error('A titkosított munkamenet-tár NEM működik');
  }

  const { data, error } = await supabase.auth.getSession();
  if (error) {
    logger.warn('A mentett munkamenet nem olvasható', { code: error.code });
  } else {
    logger.info(`Mentett munkamenet: ${data.session ? 'van' : 'nincs'}`);
  }
}
```

> 🔒 A naplóba a szerver **címe** kerül, a kulcs és a munkamenet tartalma **soha**. Hiba esetén is csak a hibakódot írjuk ki.

---

### `src/app/_layout.tsx`

```tsx
import { Stack } from 'expo-router';

import { env } from '@/core/config/env';
import { createLogger } from '@/core/logger/logger';
import { logSupabaseDiagnostics } from '@/infrastructure/supabase/devDiagnostics';
import { I18nProvider } from '@/shared/i18n';
import { ThemeProvider, useTheme } from '@/shared/theme';

const logger = createLogger('RootLayout');

logger.info('Az alkalmazás elindult', { appEnv: env.EXPO_PUBLIC_APP_ENV });

// Fejlesztés közben induláskor ellenőrizzük a backend-kapcsolatot (az eredmény a terminálban látszik)
if (__DEV__) {
  void logSupabaseDiagnostics();
}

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

> A `void` jelzi, hogy szándékosan nem várjuk meg az ellenőrzés végét: az app közben nyugodtan elindul.
>
> Az `src/app/_layout.tsx` a **kompozíciós gyökér**: itt szabad közvetlenül az `infrastructure`-ből importálni.

---

### `src/infrastructure/README.md`

```markdown
# infrastructure

Külső rendszerek **technikai** beállítása és illesztése (Adapter minta):

- `storage/` – tárolás a telefonon – 4., 5. feladat
  - `keyValueStorage` – egyszerű kulcs–érték tár (expo-sqlite) a beállításokhoz
  - `secureSessionStorage` – titkosított tár a bejelentkezési munkamenethez (AES-256-GCM, a kulcs a Keychainben / Keystore-ban)
- `supabase/` – a Supabase kliens, a generált adatbázis-típusok (`npm run db:types`) és a fejlesztői kapcsolat-ellenőrzés – 5. feladat
- ML Kit, LiveKit, push értesítések – később

**Szabály:** képernyők és komponensek nem importálnak innen közvetlenül –
csak a feature-ök `data/` rétege, a store-ok mentése (Zustand `persist`) és a
kompozíciós gyökér (DI, `src/app/_layout.tsx`).

**A `database.types.ts`-t soha ne szerkeszd kézzel:** az `npm run db:types` minden
futáskor felülírja.
```

---

## 6. Ellenőrzés / Definition of Done

Akkor vagy kész, ha **minden** pont teljesül:

- [ ] A Docker Desktop fut, és a `docker run --rm hello-world` kiírja: _Hello from Docker!_
- [ ] Az `npm run supabase:start` hiba nélkül elindul, és a Studio megnyílik: `http://127.0.0.1:54323`.
- [ ] A felhős `aura-dev` projekt **Frankfurtban** van, és az `npx supabase projects list` a _LINKED_ oszlopban ●-val jelöli.
- [ ] Az adatbázis jelszava a jelszókezelődben van, és **sehol** a projektben.
- [ ] A titkos kulccsal (`sb_secret_…`) az app nem indul el, és a hibaüzenet megmondja, miért (kipróbáltad, majd visszaállítottad).
- [ ] Induláskor a terminálban megjelenik: _A szerver elérhető: http://192.168.…:54321_, _A titkosított munkamenet-tár működik_, _Mentett munkamenet: nincs_ (telefonon vagy emulátoron).
- [ ] Leállított helyi Supabase-nél a terminál figyelmeztet (_A szerver nem érhető el …_), de az app nem omlik össze.
- [ ] A felhős értékekre váltva: _A szerver elérhető: https://….supabase.co_. Utána visszaállítottad a helyire.
- [ ] A `.env.local` nincs a gitben: `git ls-files .env.local` nem ír ki semmit.
- [ ] A `supabase/.temp` nincs a gitben: `git ls-files supabase` csak a `supabase/.gitignore`-t és a `supabase/config.jsonc`-t írja ki.
- [ ] `npm run validate`: végig zöld, `Tests: 106 passed, 106 total` (19 tesztfájl).
- [ ] A CI zöld a Pull Requesten.
- [ ] Az ág be van olvasztva a `main`-be, és helyben törölve van.

---

## 7. Commit üzenetek összefoglalója

```text
docs: add task 05 supabase setup and record backend decisions
chore: add supabase cli and local dev config
feat: validate supabase environment variables
feat: store the auth session encrypted on the device
feat: add supabase client with generated database types
feat: check the backend connection on startup in development
docs: describe supabase folder and encrypted session storage
Merge pull request #5 from .../feature/supabase-setup     ← a GitHub készíti
```

---

## 8. Gyakori hibák és megoldásuk

| Tünet                                                                                                                   | Ok                                                                                                   | Megoldás                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ----------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| _„docker: The term 'docker' is not recognized …”_                                                                       | A terminál a telepítés előtt nyílt meg                                                               | Nyiss új terminált, vagy indítsd újra a VS Code-ot                                                                                                                                                                                                                                                                                                                                                                                             |
| _„You are not allowed to use Docker, you must be in the 'docker-users' group”_                                          | A csoporttagság csak új bejelentkezés után él                                                        | Indítsd újra a gépet (vagy jelentkezz ki és be)                                                                                                                                                                                                                                                                                                                                                                                                |
| A Docker Desktop nem indul: _„WSL needs updating”_ vagy _„Virtualization support not detected”_                         | Elavult WSL, vagy ki van kapcsolva a virtualizáció                                                   | `wsl --update` (rendszergazdai PowerShellben), majd újraindítás. A virtualizáció nálad be van kapcsolva, ez csak más gépen fordulhat elő                                                                                                                                                                                                                                                                                                       |
| `supabase start`: _„failed to inspect service: … dockerDesktopLinuxEngine … The system cannot find the file specified”_ | Nem fut a Docker Desktop                                                                             | Indítsd el, várd meg az _Engine running_ feliratot, és futtasd újra                                                                                                                                                                                                                                                                                                                                                                            |
| `supabase start`: _„supabase_vector_… container is not ready: unhealthy”_                                               | A felső szintű `"analytics"` nincs kikapcsolva a `config.jsonc`-ben                                  | `"enabled": false` ([5. fejezet](#supabaseconfigjsonc-módosítás)), majd `npm run supabase:stop` és `npm run supabase:start`                                                                                                                                                                                                                                                                                                                    |
| `supabase start`: _„… port is already allocated”_                                                                       | Egy másik helyi Supabase (vagy más program) foglalja a portot                                        | `npx supabase stop --all`, majd újra `npm run supabase:start`                                                                                                                                                                                                                                                                                                                                                                                  |
| `supabase link` figyelmeztet, hogy a helyi és a felhős adatbázis verziója eltér                                         | A felhős projekt nem Postgres 17-tel készült                                                         | Írd át a `config.jsonc`-ben a `"major_version"`-t a felhős számra, majd `npx supabase stop --no-backup` és `npm run supabase:start` (a helyi adatbázis üresen újraépül, most még nincs benne semmi)                                                                                                                                                                                                                                            |
| Indításkor piros képernyő: _„Hibás környezeti beállítás (.env): EXPO_PUBLIC_SUPABASE_URL …”_                            | Hiányzik vagy hibás a változó a `.env.local`-ban                                                     | Töltsd ki ([5. fejezet](#envlocal-nem-kerül-a-gitbe)), majd `npx expo start --clear`                                                                                                                                                                                                                                                                                                                                                           |
| _„… Ez a TITKOS (secret) kulcs! …”_                                                                                     | A `Secret` kulcsot másoltad be                                                                       | A `Publishable` kulcs kell (`sb_publishable_…`)                                                                                                                                                                                                                                                                                                                                                                                                |
| _„… A nyilvános kulcs sb_publishable_ kezdetű …”_                                                                       | Régi formátumú (`eyJ…`) `anon` kulcsot másoltál be                                                   | A Dashboardon a _Publishable key_ kell (Project Settings → API Keys)                                                                                                                                                                                                                                                                                                                                                                           |
| A `.env.local` módosítása után a régi érték látszik                                                                     | A Metro a régi értéket tárolja                                                                       | Állítsd le (`Ctrl+C`), és `npx expo start --clear`                                                                                                                                                                                                                                                                                                                                                                                             |
| Terminál: _„A szerver nem érhető el …”_, pedig a Supabase fut                                                           | A telefon nem éri el a gépet: tűzfal, másik Wi-Fi, vagy „Nyilvános” hálózati profil                  | 1) A telefon böngészőjében nyisd meg: `http://<a géped IP-címe>:54321/auth/v1/health`. Ha bármilyen szöveg jön (pl. hogy nincs API kulcs), a hálózat jó. 2) Ha nem jön semmi: Windows Beállítások → Hálózat → Wi-Fi → a hálózat tulajdonságai → **Magánhálózat**. 3) Rendszergazdai PowerShellben: `New-NetFirewallRule -DisplayName "Aura - helyi Supabase" -Direction Inbound -Protocol TCP -LocalPort 54321 -Action Allow -Profile Private` |
| Emulátoron a cím `127.0.0.1` marad, és _„nem érhető el”_                                                                | A Metro `--localhost` módban fut, így nincs mire cserélni                                            | Indítsd a Metrót kapcsoló nélkül (`npx expo start`), vagy futtasd: `adb reverse tcp:54321 tcp:54321`                                                                                                                                                                                                                                                                                                                                           |
| Terminál: _„A szerver elérhető, de nem fogadja el a kulcsot”_                                                           | A kulcs nem ehhez a Supabase-hez tartozik (pl. felhős cím helyi kulccsal)                            | A cím és a kulcs mindig ugyanabból a forrásból legyen: helyi a helyivel, felhős a felhőssel                                                                                                                                                                                                                                                                                                                                                    |
| A felhős címmel hirtelen _„nem érhető el”_                                                                              | A felhős projekt egy hét tétlenség után elaludt                                                      | Supabase Dashboard → a projekt → _Restore project_. Pár perc múlva újra elérhető                                                                                                                                                                                                                                                                                                                                                               |
| Terminál: _„A titkosított munkamenet-tár NEM működik”_                                                                  | Az `expo-crypto` vagy az `expo-secure-store` verziója nem illik az SDK-hoz                           | `npx expo install --check`, majd zárd be teljesen és nyisd újra az Expo Gót                                                                                                                                                                                                                                                                                                                                                                    |
| `npm run db:types` után a `typecheck`: _„… database.types.ts is not a module”_                                          | Nem futott a helyi Supabase, ezért üres fájl keletkezett                                             | `npm run supabase:start`, majd újra `npm run db:types`                                                                                                                                                                                                                                                                                                                                                                                         |
| A `database.types.ts`-ben furcsa karakterek, a `typecheck` _„Invalid character”_ hibát ad                               | A `npx supabase gen types … > fájl` parancsot közvetlenül a PowerShellben futtattad (UTF-16 kódolás) | Mindig az `npm run db:types`-ot használd                                                                                                                                                                                                                                                                                                                                                                                                       |
| `format:check` hibát jelez a `supabase/config.jsonc`-re                                                                 | A generált fájl nincs megformázva                                                                    | `npx prettier --write supabase/config.jsonc`                                                                                                                                                                                                                                                                                                                                                                                                   |
| iPhone: az Expo Go helyi hálózati engedélyt kér                                                                         | Az iOS-nek engedély kell a Wi-Fi hálózaton lévő gépek eléréséhez                                     | Engedélyezd. Ha korábban elutasítottad: iOS Beállítások → Expo Go → Helyi hálózat                                                                                                                                                                                                                                                                                                                                                              |
| `npm warn install-scripts ... @parcel/watcher`                                                                          | Egy fejlesztői segédcsomag opcionális telepítő szkriptje le van tiltva                               | Nem kell vele foglalkozni, a telepítés sikeres                                                                                                                                                                                                                                                                                                                                                                                                 |

---

## 9. Mit tanultál?

- Mi a **Docker** és a **konténer**, és hogyan fut a teljes Supabase egyetlen paranccsal a gépeden.
- Mi a különbség a **helyi** és a **felhős** Supabase között, és miért a helyi az alap a fejlesztéshez.
- Mi a **nyilvános** és a **titkos** kulcs, miért nem titok a nyilvános, és hogyan véd az app a titkos kulcs véletlen bemásolása ellen.
- Miért és hogyan **titkosítjuk** a munkamenetet: AES-256-GCM, a kulcs a telefon kulcstárában, az adat az expo-sqlite-ban.
- Hogyan lesz tesztelhető egy natív modulokra épülő kód: a logika a függőségeit **paraméterként** kapja (Dependency Injection).
- Miért nem éri el a telefon a `127.0.0.1`-et, és hogyan oldja meg ezt a **Metro címe**.
- Hogyan készülnek az **adatbázisból generált típusok**, és miért nem szerkesztjük őket kézzel.
- Egy Windows-csapda: a PowerShell `>` jele UTF-16 fájlt ír, az npm szkript nem.

---

## ➡️ Következő feladat előnézete: 6. `feature/database-schema`

Jön az **adatbázis szerkezete**:

- az első **migrációk** (`npx supabase migration new …`): profilok és szerepkörök, „egyetlen admin” szabály, `app_settings`, `audit_log`, foglalt nevek;
- **RLS** és kifejezett **GRANT**-ok minden táblára (mert az automatikus API-elérés ki van kapcsolva);
- az első **RPC**-k és a Storage szabályai;
- **pgTAP tesztek** a jogosultságokra, helyben (`npx supabase test db`);
- a migrációk feltöltése a felhős projektbe (`npx supabase db push --remote`);
- `npm run db:types`, és a kliens már ismeri a táblákat.

> Szólj, ha végeztél (vagy elakadtál), és jöhet a 6. feladat!
