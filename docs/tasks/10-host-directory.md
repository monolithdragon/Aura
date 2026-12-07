# 10. feladat – Hostlista és beszélgetés indítása (`feature/host-directory`)

|                       |                                |
| --------------------- | ------------------------------ |
| **Git ág**            | `feature/host-directory`       |
| **Előző feladat**     | 9b. `feature/admin-hosts` ✅   |
| **Következő feladat** | 11. `feature/chat-core`        |
| **Becsült idő**       | 5–7 óra (két részletben is jó) |
| **Nehézség**          | ⭐⭐⭐⭐☆                      |

---

## 1. Cél és miért

Eddig az anonim felhasználó kezdőképernyője egy ideiglenes üdvözlés volt. Most a helyére kerül az, amiért az app van: a **hostlista**. Innen választ valakit, akinek írna.

A feladat végére:

- ✅ **hostlista** az anonim felhasználó kezdőképernyőjén: az aktív hostok (az admin is, mert ő is host), monogrammal, névvel és a bemutatkozásuk elejével. A letiltott host nincs benne;
- ✅ **hostprofil:** nagy monogram, név, bemutatkozás és egy **„Üzenet küldése”** gomb;
- ✅ **beszélgetés indítása:** hostonként egy. Ha már van, a gomb azt nyitja meg, nem jön létre második. A beszélgetés képernyője egyelőre csak azt mutatja, kivel beszélsz: **az üzenetek a 11. feladatban** jönnek;
- ✅ **bemutatkozás:** a munkatársi kezdőképernyőn új gomb, **Bemutatkozásom**. Pár mondat (legfeljebb 300 karakter), amit az anonim felhasználók a hostlistában látnak;
- ✅ az adatbázisban két új tábla (`conversations`, `conversation_members`) és két új függvény (`start_direct_conversation`, `update_bio`). **A beszélgetést csak a két résztvevője látja**, az admin sem. A letiltott vagy 2FA nélkül belépett munkatárs egyetlen beszélgetést sem lát;
- ✅ **41-gyel több teszt** az appban (összesen 374) és **36 új adatbázis-teszt** (összesen 135);
- ✅ egy apró javítás a 9b. feladatból: a VS Code újra a **Prettierrel** formázza a `.ts` fájlokat.

**Miért most?** A 11. feladat üzenetei a beszélgetésekbe kerülnek. Előbb kell, hogy legyen beszélgetés, és hogy pontosan eldőljön, ki mit láthat belőle. Ezt most, üzenetek nélkül, könnyebb alaposan letesztelni.

> 💬 **A meghozott döntések** (az [ARCHITECTURE.md](../ARCHITECTURE.md)-be is bekerültek). Ezeket én javaslom: ha valamelyiket másképp szeretnéd, szólj, mielőtt nekikezdesz.
>
> - **Az admin is a hostlistában van**, mert ő is host (ARCHITECTURE, 1. fejezet). Ha nem szeretnéd, ez a szerveren és az appban is egy-egy feltétel.
> - **Hostonként egy beszélgetés.** Ezt maga az adatbázis garantálja (egyedi index), akkor is, ha valaki kétszer koppint.
> - **Az admin sem látja mások beszélgetéseit.** A dashboard a 11. feladattól csak összesített számokat mutat. A moderáció (29. feladat) a bejelentett üzenetekkel dolgozik majd, nem az összes beszélgetéssel.
> - **A bemutatkozást a host maga írja**, nem az admin.
> - **A beszélgetés képernyője most még csak helyőrző.** Az útvonala (`/chat/<azonosító>`) végleges, a 11. feladat ide teszi az üzeneteket.

---

## 2. Előfeltételek

- A **9b. feladat kész**, be van olvasztva a `main`-be, és a felhős `aura-dev` projektben is megvan (a 9b. feladat 12. lépése).
- `npm run validate` a `main` ágon zöld: **`Test Suites: 55 passed`**, **`Tests: 333 passed`**.
- A **Docker Desktop** fut, és a helyi Supabase elindul: `npm run supabase:start`.
- A helyi adatbázisban megvannak a munkatársi fiókok a 8. és a 9b. feladatból: **`admin@aura.test`** (Teszt Admin), **`host@aura.test`** (Teszt Host) és **`hajnal@aura.test`** (Hajnal, újraaktiválva). A telefonodon a hitelesítő app az „Aura” bejegyzésekkel.
- A telefonodon az **Expo Go**, ugyanazon a Wi-Fi-n, mint a géped.

Új npm csomag és új eszköz **nincs**.

> 💡 **Két részletben is megcsinálhatod.** Az 1–3. lépés a VS Code javítása és az adatbázis, tesztekkel ellenőrizve. A 4–10. lépés az app, a kipróbálás, a beolvasztás és a felhő. A 3. lépés végén (commit után) nyugodtan abbahagyhatod.

---

## 3. Háttértudás (röviden)

| Fogalom                             | Magyarázat                                                                                                                                                                          |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Beszélgetés** (`conversations`)   | Egy anonim felhasználó és egy host közös „szála”. Benne van, ki a host (`host_id`) és ki az anonim (`anonymous_id`). A 16. feladatban csoport is lehet (`type = 'group'`)           |
| **Tagság** (`conversation_members`) | Ki melyik beszélgetés tagja. A jogosultsági szabályok ebből dolgoznak: egy beszélgetéshez (és a 11. feladattól az üzeneteihez) csak a tagja fér hozzá                               |
| **Egyedi index**                    | Az adatbázis szabálya, hogy egy értékpárból (itt: host + anonim) csak egy sor lehet. A második próbálkozást maga az adatbázis utasítja el, akkor is, ha két kérés egyszerre érkezik |
| **Idempotens**                      | Ha kétszer hívod, ugyanaz az eredmény. A `start_direct_conversation` ilyen: másodszorra a meglévő beszélgetést adja vissza, nem hoz létre újat                                      |
| **Beszélgetőtárs**                  | Az anonim felhasználónak a host, a hostnak az anonim felhasználó. Egymás profilját látják (a nevet), másokét nem                                                                    |
| **`private.is_active_user()`**      | Új segédfüggvény: igaz, ha a bejelentkezett felhasználó nincs letiltva, és ha munkatárs, akkor 2FA-val lépett be. A beszélgetések minden szabálya ezt kéri                          |
| **Dinamikus útvonal** (`[id].tsx`)  | Egy fájl, ami sok címet szolgál ki: a `src/app/hosts/[id].tsx` a `/hosts/<bármi>` címeket. A `<bármi>` a képernyőben `useLocalSearchParams()`-szal olvasható ki                     |
| **Helyőrző** (placeholderData)      | Amíg a szerver válaszol, a TanStack Query egy már ismert adatot mutat (itt: a hostlistából a host adatait), így a profil koppintás után azonnal megjelenik                          |

### Hogyan áll össze?

**Az anonim felhasználó útja.** A hostlistát egy egyszerű lekérdezés adja (az aktív hostokat az RLS mindenkinek megmutatja). A beszélgetést egy szerveroldali függvény hozza létre, ami előbb mindent ellenőriz:

```mermaid
sequenceDiagram
  autonumber
  actor AN as Anonim felhasználó
  participant A as App
  participant DB as Postgres (RLS)
  AN->>A: megnyitja az appot
  A->>DB: profiles: az aktív hostok, névvel
  DB-->>A: a hostlista
  AN->>A: Teszt Host → „Üzenet küldése”
  A->>DB: start_direct_conversation(Teszt Host)
  DB->>DB: anonim, és van neve? aktív host?
  DB->>DB: új beszélgetés és két tag<br/>(ha már van, a meglévő)
  DB-->>A: a beszélgetés azonosítója
  A->>DB: conversations: ez a beszélgetés
  DB-->>A: csak ha tagja, és aktív<br/>(munkatárs: 2FA-val)
  A-->>AN: a beszélgetés képernyője: „Teszt Host”
```

**Ki látja a beszélgetést?** Csak a tagjai, és közülük is csak az aktív felhasználó. Az admin nem kivétel:

```mermaid
flowchart TD
  Q["Ki láthatja ezt a beszélgetést?"] --> M{"Tagja?"}
  M -- Nem --> N["Nem látja<br/>(az admin sem)"]
  M -- Igen --> A{"private.is_active_user()"}
  A -- "anonim, nincs letiltva" --> Y["Látja"]
  A -- "munkatárs, nincs letiltva, 2FA-val" --> Y
  A -- "letiltott, vagy munkatárs 2FA nélkül" --> N2["Nem látja"]
```

A profilok szabálya (`profiles_select`) egy negyedik esettel bővül: eddig mindenki a saját profilját, az aktív hostokat, az admin (2FA-val) pedig mindenkit látott. Most **a beszélgetőtársak is látják egymást**: a host azokat, akik neki írtak, az anonim felhasználó a hostját akkor is, ha azt azóta letiltották (a beszélgetésben a nevét).

### Három döntés (és a lehetőségek)

**Hogyan legyen „hostonként egy” beszélgetés?**

| Lehetőség                                                                 | Előny                                                                           | Hátrány                                                                                           |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| A) Az app megnézi, van-e már, és ha nincs, létrehozza                     | Egyszerű                                                                        | Két gyors koppintás (vagy két telefon) két beszélgetést hozhat létre, és a szerver nem véd ellene |
| **B) Egyedi index az adatbázisban, a függvény a meglévőt adja vissza ✅** | Maga az adatbázis garantálja, akkor is, ha két kérés egyszerre jön. Tesztelhető | A függvénynek a „már van” esetet is kezelnie kell (`on conflict do nothing`, utána kikeresi)      |
| C) Zárolás a függvényben (advisory lock)                                  | Ugyanúgy biztos                                                                 | Bonyolultabb, és a szabály nem látszik az adatbázis szerkezetén                                   |

**Honnan tudjuk, ki van egy beszélgetésben?**

| Lehetőség                                                                       | Előny                                                                                                               | Hátrány                                                                                                                                      |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| A) Csak a tagság táblából                                                       | Egy helyen van minden                                                                                               | A beszélgetőtárs nevéhez a tagnak a másik tag sorát is látnia kellene: ez önmagára hivatkozó RLS szabály (végtelen ciklus) vagy egy kerülőút |
| **B) A beszélgetésben a host és az anonim, a jogosultsághoz a tagság tábla ✅** | Egyszerű, gyors szabályok. Az egyedi index a két oszlopra tehető. A tagság tábla a csoportokat (16.) is kiszolgálja | A közvetlen beszélgetésnél a két résztvevő két helyen szerepel. Mindkettőt csak a függvény írja, így nem csúszhatnak szét                    |
| C) Csak a két oszlop, tagság tábla nélkül                                       | Most a legegyszerűbb                                                                                                | A csoportoknál (16.) és az olvasottságnál (11.: ki meddig olvasta) át kellene építeni                                                        |

**Lássa-e az admin a beszélgetéseket?**

| Lehetőség                                             | Előny                                                                                                   | Hátrány                                                                                                                             |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| A) Igen, mindet (moderáció)                           | Az admin mindent ellenőrizhet                                                                           | Lelki beszélgetések: különleges személyes adat. Aki az admin fiókját megszerzi, mindenkiét olvassa. A felhasználók bizalma is sérül |
| **B) Nem, csak a tagjai ✅**                          | A legkevesebb hozzáférés (adattakarékosság, GDPR). Az app őszintén mondhatja: „csak ti ketten látjátok” | A moderációhoz a 29. feladatban külön út kell: a felhasználó bejelenti az üzenetet, és az admin csak azt látja                      |
| C) Csak azt, hogy ki kivel beszélget, a tartalmat nem | A visszaélés (pl. egy host túl sok beszélgetése) látszana                                               | Már az is érzékeny adat, hogy valaki egy lelki segítőnek írt. Az összesített számokhoz (11.) erre nincs szükség                     |

### Kilenc tudnivaló, ami nem magától értetődő

1. **Az admin is a hostlistában van** (a helyi gépeden: _Teszt Admin_). Ha valaki neki ír, a beszélgetést ő is a munkatársi felületen látja majd (11. feladat).
2. **Egy új host azonnal megjelenik a listában**, akkor is, ha még be sem lépett. Írni már lehet neki, olvasni csak az első belépése (és a 2FA beállítása) után tudja. Új hostot ezért akkor hozz létre, amikor be is lép, vagy addig tiltsd le.
3. **A letiltott host eltűnik a listából, de a beszélgetései megmaradnak.** Az anonim felhasználó továbbra is látja, kivel beszélgetett (a nevét), de újat nem kezdhet vele. A host maga semmit nem lát, amíg újra nem aktiválod.
4. **A host 2FA nélkül egyetlen beszélgetést sem lát.** A 2FA visszaállítása után sem, amíg újra be nem állítja. Ez szándékos: egy ellopott jelszó önmagában semmit nem ér.
5. **A Studióban minden látszik.** Az SQL-szerkesztő és a Table Editor az adatbázis tulajdonosaként fut, és az RLS-t megkerüli. Az appban az admin sem látja mások beszélgetéseit.
6. **Staff belépés elviszi a telefonon lévő anonim fiókot** (8. feladat). Ezért a kipróbálásnál (7. lépés) a sorrend: előbb munkatársként a bemutatkozás, utána anonimként a hostlista.
7. **`[id].tsx`: a szögletes zárójel a fájlnév része.** A fájlt a VS Code-ban hozd létre (jobb klikk a mappán → **New File…**). A PowerShell a `[` és `]` jelet mintaként érti, ezért parancssorban az ilyen fájlnév csalóka lehet. A `git add src` gond nélkül felveszi.
8. **A bemutatkozás legfeljebb 300 karakter.** A számláló alatta mutatja, hol tartasz. Az emoji egy karakternek számít, mint az adatbázisban.
9. **A beszélgetés képernyője visszafelé a hostlistára visz**, nem a hostprofilra: a beszélgetés a profil _helyére_ nyílik meg (`router.replace`). A 11. feladatban innen jutsz majd a beszélgetéseid listájára is.

---

## 4. Lépésről lépésre

> 💡 Minden parancsot a **VS Code termináljában** futtass, az `Aura` mappában. A fájlok teljes tartalma az [5. fejezetben](#5-fájlok-részletezése) van. Mindig **másold be az egészet**, ne gépeld újra. A módosított fájloknál is a teljes új tartalmat másold be (az egész régit cseréld le).

### 1. lépés – Új ág és a feladatleírás

```powershell
git switch main
git pull
git switch -c feature/host-directory
git add docs
git commit -m "docs: add task 10 host directory and record conversation decisions"
```

Az első commit ezt a feladatleírást és az `ARCHITECTURE.md` változásait menti: a „Host-választás” döntés kiegészítése és két új döntés (ki látja a beszélgetést, bemutatkozás), a mappaszerkezet (`hosts/[id].tsx`), az adatmodell (a beszélgetések táblái, a bemutatkozás), a biztonsági fejezet (ki indíthat beszélgetést, ki mit lát), az ütemterv 10. és 11. sora, két új kockázat és két új szó a szójegyzékben.

### 2. lépés – A VS Code beállításainak javítása

A 9b. feladat közben a `.vscode/settings.json` felülíródott: valószínűleg a `supabase functions new` kérdésére („VS Code beállítások a Denónak?”) válaszoltál igennel. A Supabase sablonja egy olyan sort is beírt, ami szerint a VS Code **minden** `.ts` fájlt a Deno bővítménnyel formázzon, ne a Prettierrel (`"[typescript]": { "editor.defaultFormatter": "denoland.vscode-deno" }`). Az ajánlott bővítmények listájából pedig kiesett az ESLint, a Prettier és az Expo. A repóba ebből hiba nem került (commit előtt a `lint-staged` mindent a Prettierrel formáz), de szerkesztés közben zavaró.

Cseréld le:

- `.vscode/settings.json` (a Deno beállítások maradnak, csak a `.ts` formázó és a sablon `deno.unstable` listája kerül ki)
- `.vscode/extensions.json`

```powershell
npm run format:check
```

Elvárt: _„All matched files use Prettier code style!”_

```powershell
git add .vscode
git commit -m "chore: format typescript with prettier in vs code again"
```

> Ha legközelebb a Supabase CLI ugyanezt kérdezi (pl. egy új Edge Functionnél), válaszolj **nemmel** (`N`): a beállítások már megvannak.

### 3. lépés – Beszélgetések az adatbázisban

1. Hozz létre egy új, üres migrációt:

   ```powershell
   npx supabase migration new conversations
   ```

   Nyisd meg a kiírt fájlt (`supabase/migrations/<időbélyeg>_conversations.sql`), és másold bele a [tartalmát](#supabasemigrations_conversationssql).

2. Hozd létre a tesztet: `supabase/tests/database/07_conversations.test.sql`.
3. Futtasd le az új migrációt a helyi adatbázison (a meglévő adatok megmaradnak), majd a teszteket:

   ```powershell
   npx supabase db push
   npx supabase test db
   ```

   Az első kiírja: _„Applying migration …\_conversations.sql…”_ (ha rákérdez, `[Y/n]`, nyomj Entert). A második végén: **`Files=8, Tests=135`** és **`Result: PASS`**.

4. Nézd meg, nincs-e biztonsági vagy teljesítmény-figyelmeztetés:

   ```powershell
   npx supabase issues --severity warning
   ```

   Elvárt: a kiírt sorban `"issues":[]` (üres lista).

5. Frissítsd az app adatbázis-típusait:

   ```powershell
   npm run db:types
   ```

   (A _„Generated TypeScript is unformatted”_ sort nyugodtan figyelmen kívül hagyhatod: utána a Prettier formázza.) A `database.types.ts`-ben megjelenik a két új tábla (`conversation_members`, `conversations`), a `profiles` új oszlopa (`bio`), a `Functions` alatt a `start_direct_conversation` és az `update_bio`, az `Enums` alatt a `conversation_type`.

```powershell
git add supabase/migrations supabase/tests src/infrastructure/supabase/database.types.ts
git commit -m "feat: add conversations and host introductions to the database"
```

> **Mi történt?** Két új tábla: a `conversations` (ki a host, ki az anonim) és a `conversation_members` (ki tagja). Az app egyiket sem írhatja közvetlenül, csak olvashatja, és csak a saját beszélgetéseit. Új beszélgetést a `start_direct_conversation()` hoz létre: csak névvel rendelkező, aktív anonim felhasználó hívhatja, csak aktív host felé, és ha már van közös beszélgetésük, azt adja vissza. A profilok új oszlopa a bemutatkozás (`bio`), amit az `update_bio()` ír, csak aktív munkatárs, 2FA-val. A teszt azt is ellenőrzi, hogy az admin mások beszélgetését nem látja, a host 2FA nélkül semmit, és hogy az anonim felhasználók egymás profilját sem.

> ☕ **Jó megállóhely.** A szerveroldal kész és tesztelt. Innen az app következik.

### 4. lépés – Szövegek és a szolgáltatások

Cseréld le, illetve hozd létre (az új mappákat a VS Code magától létrehozza: jobb klikk a `src` mappán → **New File…**, és írd be a teljes utat, pl. `features/chat/domain/Conversation.ts`):

- a három fordítási fájlt (az összes új szöveg most kerül be): `src/shared/i18n/locales/hu.ts`, `en.ts`, `de.ts`
- `src/features/profile/domain/Profile.ts` (új mező: `bio`, új művelet: `updateBio`)
- `src/features/profile/domain/bio.ts` és `bio.test.ts` (új: a bemutatkozás szabályai)
- `src/features/profile/data/supabaseProfileRepository.ts` és `supabaseProfileRepository.test.ts`
- `src/features/profile/application/profileQueries.ts` (új: `useProfile`, `useUpdateBio`)
- `src/features/host-directory/domain/HostDirectory.ts` (új feature: a hostlista)
- `src/features/host-directory/data/supabaseHostDirectory.ts` és `supabaseHostDirectory.test.ts`
- `src/features/host-directory/application/hostDirectoryQueries.ts`
- `src/features/chat/domain/Conversation.ts` és `Conversation.test.ts` (új feature: a beszélgetések)
- `src/features/chat/data/supabaseConversationRepository.ts` és `supabaseConversationRepository.test.ts`
- `src/features/chat/application/conversationQueries.ts`
- `src/test-utils/fakeServices.ts`
- `src/app/_layout.tsx` (két új szolgáltatás a kompozíciós gyökérben)

```powershell
npm run typecheck
npm test
```

A `typecheck` hiba nélkül fut le. Teszt: **`Test Suites: 59 passed`**, **`Tests: 352 passed`**.

```powershell
git add src
git commit -m "feat: add host directory and conversation services"
```

> **Mi történt?** Két új szolgáltatás került a `Services`-be: a `hostDirectory` (a hostlista és egy host) és a `conversations` (beszélgetés indítása és lekérése). A profil megkapta a `bio` mezőt és az `updateBio` műveletet. A tesztek „ál” változata (`fakeServices.ts`) a hostlistát a profilokból állítja össze, ugyanazokkal a szabályokkal, mint a szerver (aktív, névvel), és a beszélgetéseket is hostonként egyszer hozza létre. A `supabaseHostDirectory` és a `supabaseConversationRepository` egy elgépelt azonosítót (pl. `/hosts/abc`) „nincs ilyen”-ként kezel, nem hibaként: a Postgres ilyenkor `22P02` kódot ad.

### 5. lépés – A képernyők

Hozd létre:

- `src/features/host-directory/ui/HostDirectoryScreen.tsx` és `HostDirectoryScreen.test.tsx` (a hostlista)
- `src/features/host-directory/ui/HostProfileScreen.tsx` és `HostProfileScreen.test.tsx` (egy host profilja)
- `src/features/chat/ui/ConversationScreen.tsx` és `ConversationScreen.test.tsx` (a beszélgetés, egyelőre üzenetek nélkül)
- `src/features/profile/ui/EditBioScreen.tsx` és `EditBioScreen.test.tsx` (a bemutatkozás szerkesztése)

```powershell
npm run typecheck
npm test
```

Elvárt: **`Test Suites: 63 passed`**, **`Tests: 374 passed`**.

```powershell
git add src
git commit -m "feat: add host directory, host profile, conversation and bio screens"
```

> A telefonon ebből még semmi nem látszik: a képernyőkhöz még nincs útvonal. Az a következő lépésben jön.

### 6. lépés – Navigáció

1. Hozd létre az új útvonalak mappáit, és töröld a régi kezdőképernyő tesztjét (a tartalma a `HostDirectoryScreen.test.tsx`-be került):

   ```powershell
   New-Item -ItemType Directory -Force src/app/hosts, src/app/chat
   git rm src/__tests__/HomeScreen.test.tsx
   ```

2. Hozd létre, illetve cseréld le:
   - `src/app/index.tsx` (az egészet cseréld le: most a hostlista)
   - `src/app/hosts/[id].tsx` és `src/app/chat/[id].tsx` (két új útvonal; a VS Code-ban hozd létre, lásd a [7. tudnivalót](#kilenc-tudnivaló-ami-nem-magától-értetődő))
   - `src/app/staff/bio.tsx` (új: a bemutatkozás szerkesztése)
   - `src/app/staff/index.tsx`
   - `src/features/staff/ui/StaffHomeScreen.tsx` és `StaffHomeScreen.test.tsx` (új gomb: Bemutatkozásom)
   - `src/features/navigation/ui/AppNavigator.tsx` és `AppNavigator.test.tsx`

3. Új útvonalak vannak, ezért frissítsd a típusos útvonalakat: indítsd el az `npx expo start`-ot, várd meg a QR-kódot, majd állítsd le (**Ctrl+C**). (Előtte a `typecheck` kilenc hibát jelezne: _„'"/hosts/[id]"' is not assignable …”_.) Utána:

   ```powershell
   npm run typecheck
   npm test
   ```

   A `typecheck` hiba nélkül fut le. Teszt: **`Test Suites: 62 passed`**, **`Tests: 374 passed`**. (Egy tesztfájllal kevesebb, mert a régi kezdőképernyő tesztje törlődött.)

```powershell
git add src
git commit -m "feat: open the host directory, host profiles and conversations"
```

> **Mi történt?** A kezdőképernyő (`/`) most a hostlista. A hostprofil (`/hosts/<azonosító>`) csak az anonim felhasználónak nyílik meg (ugyanaz a védelem, mint a kezdőképernyőé), a bemutatkozás szerkesztése (`/staff/bio`) csak a munkatársnak, 2FA után. A beszélgetés (`/chat/<azonosító>`) mindenkinek, aki már bent van: hogy kinek mit mutat, azt a szerver dönti el (a 11. feladattól a hostok is innen válaszolnak). Az `AppNavigator.test.tsx` egy új tesztje a valódi útvonalakkal játssza le a teljes utat: hostlista → hostprofil → „Üzenet küldése” → beszélgetés, és visszalépve a hostlista jön.

### 7. lépés – Kipróbálás a telefonon

A helyi Supabase fusson (`npm run supabase:status`). Indítsd el az appot (`npx expo start`), és nyisd meg az Expo Góban.

> ⚠️ **A sorrend fontos.** Munkatársként belépve a telefonon lévő anonim fiók elvész (az app figyelmeztet is). Ezért előbb a munkatársi rész (a–b), utána az anonim (c–g).

**a) Bemutatkozás.** Ha most nem munkatársként vagy bent: Beállítások → Névjegy → 7 gyors koppintás a **Verzió** sorra, és lépj be `host@aura.test`-ként (2FA kóddal). A munkatársi kezdőképernyőn új gomb: **Bemutatkozásom**. Írj be pár mondatot (pl. _„Szia! Szívesen meghallgatlak, ha nehéz napod volt.”_). Alatta a számláló mutatja a hosszát (ennél a mondatnál `50/300`). Nyomd meg: **Mentés**. Az app visszalép.

> Ha adminként vagy bent, az is jó: az admin is host, neki is van bemutatkozása. Ilyenkor a lenti lépésekben a _Teszt Admin_ profilját nézd.

**b) Kijelentkezés.** A munkatársi kezdőképernyőn: **Kijelentkezés**. Az onboarding jön.

**c) A hostlista.** Válassz nevet (vagy hagyd az álnevet), és **Kezdjük**. A kezdőképernyő most: _„Szia, …!”_, alatta a hostlista név szerint: **Hajnal**, **Teszt Admin**, **Teszt Host**. A Teszt Host alatt a bemutatkozásod eleje, a többinél _„Még nem írt bemutatkozást.”_ Fölül jobbra a **Beállítások**.

**d) Hostprofil és beszélgetés.** Koppints a **Teszt Host**-ra: nagy monogram, a neve, a bemutatkozása, és az **Üzenet küldése** gomb, alatta: _„A beszélgetéseteket az appban csak ti ketten látjátok.”_ Nyomd meg a gombot: megnyílik a beszélgetés, fölül a monogram és _Teszt Host_, alatta: _„Itt fogtok beszélgetni. Az üzenetküldés hamarosan érkezik.”_ A „vissza” nyíllal a **hostlistára** jutsz (nem a profilra).

**e) Hostonként egy.** Koppints újra a **Teszt Host**-ra, és **Üzenet küldése**: ugyanaz a beszélgetés nyílik meg. Ellenőrizd a Studióban (`http://127.0.0.1:54323`, **SQL Editor**):

```sql
select count(*) from public.conversations;
select count(*) from public.conversation_members;
```

Elvárt: **1** és **2** (egy beszélgetés, két taggal). 🎉

**f) Letiltott host.** Tiltsd le Hajnalt a Studióból (most nem az admin gombjával, hogy a telefonon ne kelljen fiókot váltanod):

```sql
update public.profiles set is_active = false
where id = (select id from auth.users where email = 'hajnal@aura.test');
```

A telefonon koppints **Hajnal**-ra (a lista még a régi lehet): egy pillanatra megjelenik a profilja, aztán: _„Ez a host most nem érhető el.”_ Lépj vissza. Utána aktiváld újra:

```sql
update public.profiles set is_active = true
where id = (select id from auth.users where email = 'hajnal@aura.test');
```

> Ez a próba csak az anonim oldalt mutatja. Az admin **Letiltás** gombja ezen felül ki is jelentkezteti a hostot, és a naplóba a te neveddel kerül (9b. feladat). Ez a Studióból indított módosítás a naplóban _„az adatbázisból (pl. Studio)”_ szerzővel jelenik meg.

**g) Angolul is.** Beállítások → Nyelv → **English**: a hostlista angolul (_„Hi, …!”_, _„No introduction yet.”_), a hostprofilon a gomb: **Send a message**. Utána állítsd vissza.

### 8. lépés – A mappák leírása

Cseréld le:

- `src/features/README.md`
- `supabase/README.md`

```powershell
git add src/features/README.md supabase/README.md
git commit -m "docs: describe the host directory and conversations"
```

### 9. lépés – Végső ellenőrzés és beolvasztás

```powershell
npm run validate
npm run functions:check
npx supabase test db
```

Elvárt: a `validate` végén **`Test Suites: 62 passed, 62 total`** és **`Tests: 374 passed, 374 total`**, a Denónál **`ok | 10 passed`** (az Edge Function nem változott), az adatbázisnál **`Files=8, Tests=135`** és **`Result: PASS`**.

```powershell
git push -u origin feature/host-directory
```

A GitHubon nyiss Pull Requestet (**Compare & pull request**), várd meg, hogy mindhárom ellenőrzés zöld legyen (`validate`, `database`, `functions`), majd **Merge pull request**. Utána helyben:

```powershell
git switch main
git pull
git branch -d feature/host-directory
```

### 10. lépés – A felhős projekt

Új migráció van, Edge Function nincs. Csak az adatbázist kell feltölteni:

```powershell
npx supabase db push --remote --dry-run
npx supabase db push --remote
npx supabase migration list --remote
```

Az első csak megmutatja, mi menne fel (egy fájl: `…_conversations.sql`), a második feltölti, a harmadik kiírja: mind a hét migráció ott van a felhőben is.

> ⚠️ Egy `--remote` parancs után a helyi `npm run supabase:start` egyszer hibára futhat (_„ImagePrepullError … postgrest …”_). Ilyenkor töröld a `supabase/.temp/rest-version` fájlt, és indítsd újra (lásd a [Gyakori hibákat](#8-gyakori-hibák-és-megoldásuk)).

---

## 5. Fájlok részletezése

### A projekt szerkezete a feladat végén

```text
.vscode/                             ← a .ts fájlokat újra a Prettier formázza (módosult)
src/
├── __tests__/HomeScreen.test.tsx    ← TÖRÖLVE (a HostDirectoryScreen.test.tsx-be került)
├── app/
│   ├── _layout.tsx                  ← két új szolgáltatás (módosult)
│   ├── index.tsx                    ← most a hostlista (módosult)
│   ├── hosts/[id].tsx               ← ÚJ: hostprofil
│   ├── chat/[id].tsx                ← ÚJ: beszélgetés
│   └── staff/
│       ├── index.tsx                ← Bemutatkozásom gomb (módosult)
│       └── bio.tsx                  ← ÚJ: a bemutatkozás szerkesztése
├── features/
│   ├── host-directory/              ← ÚJ: a hostlista
│   │   ├── domain/HostDirectory.ts
│   │   ├── data/                    ← supabaseHostDirectory (+ teszt)
│   │   ├── application/hostDirectoryQueries.ts
│   │   └── ui/                      ← HostDirectoryScreen, HostProfileScreen (+ tesztek)
│   ├── chat/                        ← ÚJ: a beszélgetések (a 11. feladat itt folytatja)
│   │   ├── domain/Conversation.ts (+ teszt)
│   │   ├── data/                    ← supabaseConversationRepository (+ teszt)
│   │   ├── application/conversationQueries.ts
│   │   └── ui/                      ← ConversationScreen (+ teszt)
│   ├── profile/                     ← bio, useProfile, useUpdateBio, EditBioScreen (módosult)
│   ├── staff/                       ← Bemutatkozásom gomb (módosult)
│   ├── navigation/                  ← az új útvonalak védelme (módosult)
│   └── README.md                    ← két új feature (módosult)
├── infrastructure/supabase/
│   └── database.types.ts            ← két új tábla, két új függvény
├── shared/i18n/locales/             ← új szövegek (módosult)
└── test-utils/fakeServices.ts       ← hostlista, beszélgetések, bemutatkozás (módosult)
supabase/
├── migrations/…_conversations.sql   ← ÚJ
├── tests/database/07_conversations.test.sql ← ÚJ
└── README.md                        ← Beszélgetések (módosult)
```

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
  "deno.enablePaths": ["supabase/functions"],
  "deno.lint": true,
  "json.schemaDownload.trustedDomains": {
    "https://supabase.com/schemas/": true
  }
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

### `supabase/migrations/…_conversations.sql`

```sql
-- =============================================================================
-- Hostlista és beszélgetések (10. feladat)
--
-- Az anonim felhasználó a hostlistából választ hostot, és vele beszélgetést
-- indít. Hostonként egyet: ha már van, ugyanazt kapja vissza. Az üzenetek a
-- 11. feladatban jönnek (messages tábla), a csoportok a 16.-ban.
--
-- Ki mit lát?
--   - Egy beszélgetést csak a tagjai látnak, és közülük is csak az aktív
--     felhasználó: a munkatárs (host, admin) csak 2FA-val (aal2), a letiltott
--     senki.
--   - Az admin sem látja mások beszélgetéseit: a dashboard csak összesített
--     számokat mutathat, azt sem, hogy ki kivel beszélget.
--
-- A hostok a profiljukon egy rövid bemutatkozást is írhatnak (bio). Ezt az
-- anonim felhasználók a hostlistában és a hostprofilon látják.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Bemutatkozás a profilon. Csak a munkatárs írhatja (update_bio), legfeljebb
-- 300 karakter. Üres helyett NULL: így nincs kétféle „nincs bemutatkozás”.
-- -----------------------------------------------------------------------------
alter table public.profiles
  add column bio text,
  add constraint profiles_bio_length check (bio is null or char_length(bio) between 1 and 300);

comment on column public.profiles.bio is 'A host rövid bemutatkozása (a hostlistában látszik)';


-- -----------------------------------------------------------------------------
-- Aktív-e a bejelentkezett felhasználó, azaz beszélgethet-e?
--   - az anonim felhasználó, ha nincs letiltva (a letiltásuk a 29. feladatban jön);
--   - a munkatárs (host, admin), ha nincs letiltva, ÉS 2FA-val lépett be (aal2).
-- A beszélgetések minden szabálya ezt kéri: a letiltott és a 2FA nélküli
-- munkatárs így egyetlen beszélgetéshez sem fér hozzá.
--
-- SECURITY DEFINER: a profilt az RLS megkerülésével olvassa (mint az is_admin()).
-- -----------------------------------------------------------------------------
create function private.is_active_user()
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
      and is_active
      and (role = 'anonymous' or (select private.has_aal2()))
  );
$$;

grant execute on function private.is_active_user() to authenticated;


-- -----------------------------------------------------------------------------
-- Beszélgetések
-- -----------------------------------------------------------------------------

-- 'direct' = egy anonim felhasználó és egy host (10. feladat), 'group' = csoport (16. feladat)
create type public.conversation_type as enum ('direct', 'group');

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  type public.conversation_type not null default 'direct',
  -- A host: a közvetlen beszélgetésben a beszélgetőtárs, a csoportban a létrehozója.
  -- Ha egy fiókot törölnek, a beszélgetései is törlődnek (hostot ezért csak letiltunk).
  host_id uuid not null references public.profiles (id) on delete cascade,
  -- Az anonim felhasználó (csak a közvetlen beszélgetésben)
  anonymous_id uuid references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),

  constraint conversations_direct_has_anonymous check (type <> 'direct' or anonymous_id is not null)
);

comment on table public.conversations is
  'Beszélgetések: anonim felhasználó és host között (később csoportok is)';

-- Egy anonim felhasználó és egy host között csak EGY közvetlen beszélgetés lehet.
-- Ez akkor is véd, ha az app kétszer küldi el ugyanazt a kérést (pl. dupla koppintás).
create unique index conversations_direct_pair
  on public.conversations (host_id, anonymous_id)
  where type = 'direct';

-- Az idegen kulcsokhoz (gyors keresés és törlés)
create index conversations_host_id_idx on public.conversations (host_id);
create index conversations_anonymous_id_idx on public.conversations (anonymous_id);


-- -----------------------------------------------------------------------------
-- A beszélgetések tagjai. A jogosultsági szabályok ebből dolgoznak: egy
-- beszélgetéshez (és a 11. feladattól az üzeneteihez) csak a tagja fér hozzá.
-- A 11. feladat ide kerül az olvasottság (last_read_at) is.
-- -----------------------------------------------------------------------------
create table public.conversation_members (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),

  primary key (conversation_id, user_id)
);

comment on table public.conversation_members is 'Ki melyik beszélgetés tagja';

create index conversation_members_user_id_idx on public.conversation_members (user_id);


-- -----------------------------------------------------------------------------
-- Jogosultságok: mindkét tábla „nulláról” indul. Az app csak olvashat, írni
-- csak a szerveroldali függvények (RPC) tudnak.
-- -----------------------------------------------------------------------------
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;

revoke all on table public.conversations from anon, authenticated, service_role;
revoke all on table public.conversation_members from anon, authenticated, service_role;

grant select on table public.conversations to authenticated;
grant select on table public.conversation_members to authenticated;

-- A saját tagságait látja (ha aktív, munkatársként 2FA-val)
create policy conversation_members_select
  on public.conversation_members for select
  to authenticated
  using (user_id = (select auth.uid()) and (select private.is_active_user()));

-- Azokat a beszélgetéseket látja, amelyeknek tagja (ha aktív, munkatársként 2FA-val).
-- Az admint sem kivételezzük: mások beszélgetéseit ő sem látja.
create policy conversations_select
  on public.conversations for select
  to authenticated
  using (
    (select private.is_active_user())
    and id in (
      select m.conversation_id
      from public.conversation_members m
      where m.user_id = (select auth.uid())
    )
  );


-- -----------------------------------------------------------------------------
-- Ki kit láthat? A profilok szabálya egy új esettel bővül (4.): a beszélgetőtársak
-- látják egymás profilját. Így a host látja, kik írtak neki, az anonim pedig a
-- hostját akkor is, ha az admin azóta letiltotta. A beszélgetések szabálya (lent,
-- a belső lekérdezésben) itt is érvényes: a 2FA nélküli vagy letiltott munkatárs
-- senkit nem lát így.
-- -----------------------------------------------------------------------------
alter policy profiles_select
  on public.profiles
  using (
    -- 1. mindenki a saját profilját
    id = (select auth.uid())
    -- 2. mindenki az aktív hostokat (és az admint, aki szintén host): ez a hostlista
    or (role in ('host', 'admin') and is_active)
    -- 3. az admin, 2FA-val, mindenkit (dashboard, 9. feladat)
    or ((select private.is_admin()) and (select private.has_aal2()))
    -- 4. a beszélgetőtársait (10. feladat)
    or id in (
      select c.anonymous_id from public.conversations c where c.host_id = (select auth.uid())
      union all
      select c.host_id from public.conversations c where c.anonymous_id = (select auth.uid())
    )
  );


-- -----------------------------------------------------------------------------
-- Beszélgetés indítása egy hosttal. Ha már van közös beszélgetésük, azt adja
-- vissza (nem jön létre új). Az eredmény a beszélgetés azonosítója.
--
-- Csak aktív anonim felhasználó indíthat, aki már választott nevet, és csak
-- aktív host (vagy az admin, aki szintén host) felé. Munkatárs nem indíthat
-- beszélgetést: ő csak a meglévőkben válaszol.
--
-- Az app így hívja: supabase.rpc('start_direct_conversation', { target_host_id })
-- Hibakódok: not_authenticated, forbidden, host_not_found
-- -----------------------------------------------------------------------------
create function public.start_direct_conversation(target_host_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_conversation_id uuid;
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  if not exists (
    select 1
    from public.profiles p
    where p.id = v_user_id
      and p.role = 'anonymous'
      and p.is_active
      and p.display_name is not null
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  -- Ugyanaz a feltétel, mint amivel a host a hostlistában megjelenik
  if not exists (
    select 1
    from public.profiles p
    where p.id = target_host_id
      and p.role in ('host', 'admin')
      and p.is_active
      and p.display_name is not null
  ) then
    raise exception 'host_not_found' using errcode = 'P0001';
  end if;

  -- Ha már van ilyen beszélgetés, az egyedi index miatt nem jön létre új
  -- (akkor sem, ha két kérés egyszerre érkezik). Ilyenkor a meglévőt keressük ki.
  insert into public.conversations (type, host_id, anonymous_id)
  values ('direct', target_host_id, v_user_id)
  on conflict (host_id, anonymous_id) where type = 'direct' do nothing
  returning id into v_conversation_id;

  if v_conversation_id is null then
    select c.id into v_conversation_id
    from public.conversations c
    where c.type = 'direct'
      and c.host_id = target_host_id
      and c.anonymous_id = v_user_id;
  else
    insert into public.conversation_members (conversation_id, user_id) values
      (v_conversation_id, v_user_id),
      (v_conversation_id, target_host_id);
  end if;

  return v_conversation_id;
end;
$$;

comment on function public.start_direct_conversation(uuid) is
  'Beszélgetés indítása egy hosttal, vagy a meglévő visszaadása (csak anonim felhasználó)';


-- -----------------------------------------------------------------------------
-- A bejelentkezett munkatárs bemutatkozásának mentése. A szélein levágja a
-- szóközöket, az üres szöveg törli a bemutatkozást (NULL). A mentett szöveget
-- adja vissza.
--
-- Csak aktív munkatárs (host, admin) írhatja, 2FA-val. Az anonim felhasználónak
-- nincs bemutatkozása.
--
-- Az app így hívja: supabase.rpc('update_bio', { new_bio })
-- Hibakódok: not_authenticated, forbidden, bio_too_long
-- -----------------------------------------------------------------------------
create function public.update_bio(new_bio text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_bio text := nullif(btrim(new_bio), '');
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  update public.profiles
  set bio = v_bio
  where id = v_user_id
    and role in ('host', 'admin')
    and is_active
    and (select private.has_aal2());

  if not found then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return v_bio;
exception
  -- A hosszt a tábla szabálya ellenőrzi (profiles_bio_length)
  when check_violation then
    raise exception 'bio_too_long' using errcode = '22023';
end;
$$;

comment on function public.update_bio(text) is
  'A munkatárs bemutatkozásának mentése (csak aktív munkatárs, 2FA-val)';


-- -----------------------------------------------------------------------------
-- Csak bejelentkezett felhasználó hívhatja (a függvény maga ellenőrzi, ki).
-- A bejelentkezés nélküli "anon" nem.
-- -----------------------------------------------------------------------------
revoke execute on function public.start_direct_conversation(uuid) from public, anon;
revoke execute on function public.update_bio(text) from public, anon;

grant execute on function public.start_direct_conversation(uuid) to authenticated;
grant execute on function public.update_bio(text) to authenticated;
```

### `supabase/tests/database/07_conversations.test.sql`

```sql
-- =============================================================================
-- Hostlista és beszélgetések: ki indíthat beszélgetést, ki mit lát, bemutatkozás
-- =============================================================================
begin;

select plan(36);

-- -----------------------------------------------------------------------------
-- Előkészítés
-- -----------------------------------------------------------------------------

-- A teszt idejére csak a tesztfelhasználók profiljai maradnak (a helyi admin
-- miatt sem lehetne másik admin). A végén a rollback mindent visszaállít.
delete from public.profiles where id::text not like '00000000-0000-0000-0000-%';

insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-000000000001', null, true),                -- Anna (anonim)
  ('00000000-0000-0000-0000-000000000002', null, true),                -- Bence (anonim)
  ('00000000-0000-0000-0000-000000000003', 'hanna@teszt.aura', false), -- Hanna (host)
  ('00000000-0000-0000-0000-000000000004', 'henrik@teszt.aura', false),-- Henrik (letiltott host)
  ('00000000-0000-0000-0000-000000000005', 'adam@teszt.aura', false),  -- Ádám (admin)
  ('00000000-0000-0000-0000-000000000006', null, true);                -- Cili (anonim, még név nélkül)

update public.profiles set display_name = 'Anna'
where id = '00000000-0000-0000-0000-000000000001';

update public.profiles set display_name = 'Bence'
where id = '00000000-0000-0000-0000-000000000002';

update public.profiles set role = 'host', display_name = 'Hanna'
where id = '00000000-0000-0000-0000-000000000003';

update public.profiles set role = 'host', display_name = 'Henrik', is_active = false
where id = '00000000-0000-0000-0000-000000000004';

update public.profiles set role = 'admin', display_name = 'Teszt Admin'
where id = '00000000-0000-0000-0000-000000000005';

-- Anna még akkor kezdett beszélgetni Henrikkel, amikor Henrik aktív volt
insert into public.conversations (id, type, host_id, anonymous_id) values
  ('00000000-0000-0000-0000-0000000000c4', 'direct',
   '00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000001');

insert into public.conversation_members (conversation_id, user_id) values
  ('00000000-0000-0000-0000-0000000000c4', '00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-0000000000c4', '00000000-0000-0000-0000-000000000004');

set local role authenticated;

-- -----------------------------------------------------------------------------
-- Anna (anonim) beszélgetést indít
-- -----------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}';

select lives_ok(
  $$ select public.start_direct_conversation('00000000-0000-0000-0000-000000000003') $$,
  'Az anonim felhasználó beszélgetést indíthat egy aktív hosttal'
);

select is(
  public.start_direct_conversation('00000000-0000-0000-0000-000000000003'),
  (select id from public.conversations where host_id = '00000000-0000-0000-0000-000000000003'),
  'Másodszorra ugyanazt a beszélgetést kapja vissza (nem jön létre új)'
);

select lives_ok(
  $$ select public.start_direct_conversation('00000000-0000-0000-0000-000000000005') $$,
  'Az adminnal is indíthat beszélgetést (ő is host)'
);

select throws_ok(
  $$ select public.start_direct_conversation('00000000-0000-0000-0000-000000000004') $$,
  'P0001', 'host_not_found',
  'Letiltott hosttal nem indíthat új beszélgetést'
);

select throws_ok(
  $$ select public.start_direct_conversation('00000000-0000-0000-0000-000000000002') $$,
  'P0001', 'host_not_found',
  'Másik anonim felhasználóval nem indíthat beszélgetést'
);

select throws_ok(
  $$ select public.start_direct_conversation('00000000-0000-0000-0000-000000000099') $$,
  'P0001', 'host_not_found',
  'Nem létező hosttal sem'
);

select results_eq(
  $$ select host_id, type::text from public.conversations order by host_id $$,
  $$ values
       ('00000000-0000-0000-0000-000000000003'::uuid, 'direct'),
       ('00000000-0000-0000-0000-000000000004'::uuid, 'direct'),
       ('00000000-0000-0000-0000-000000000005'::uuid, 'direct') $$,
  'Anna a saját beszélgetéseit látja (a letiltott hostjával valót is), hostonként egyet'
);

select results_eq(
  $$ select count(*)::int, count(*) filter (where user_id = '00000000-0000-0000-0000-000000000001')::int
     from public.conversation_members $$,
  $$ values (3, 3) $$,
  'A tagságok közül csak a sajátjait látja'
);

select throws_ok(
  $$ insert into public.conversations (host_id, anonymous_id)
     values ('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001') $$,
  '42501', 'permission denied for table conversations',
  'Beszélgetést csak a függvénnyel lehet létrehozni, közvetlenül nem'
);

select results_eq(
  $$ select display_name::text from public.profiles where id = '00000000-0000-0000-0000-000000000004' $$,
  $$ values ('Henrik') $$,
  'A letiltott hostja profilját is látja (a beszélgetésükben a nevét)'
);

-- -----------------------------------------------------------------------------
-- Bence (anonim) is ír Hannának
-- -----------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal1"}';

select lives_ok(
  $$ select public.start_direct_conversation('00000000-0000-0000-0000-000000000003') $$,
  'Egy másik anonim felhasználó is indíthat beszélgetést ugyanazzal a hosttal'
);

select results_eq(
  $$ select host_id, anonymous_id from public.conversations $$,
  $$ values ('00000000-0000-0000-0000-000000000003'::uuid, '00000000-0000-0000-0000-000000000002'::uuid) $$,
  'Bence csak a saját beszélgetését látja, Annáét nem'
);

select is_empty(
  $$ select id from public.profiles where id = '00000000-0000-0000-0000-000000000001' $$,
  'Bence nem látja Anna profilját (az anonimok nem látják egymást)'
);

-- -----------------------------------------------------------------------------
-- Cili még nem választott nevet
-- -----------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000006","role":"authenticated","aal":"aal1"}';

select throws_ok(
  $$ select public.start_direct_conversation('00000000-0000-0000-0000-000000000003') $$,
  '42501', 'forbidden',
  'Név nélkül nem indíthat beszélgetést'
);

-- -----------------------------------------------------------------------------
-- Hanna (host) szemével
-- -----------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}';

select throws_ok(
  $$ select public.start_direct_conversation('00000000-0000-0000-0000-000000000005') $$,
  '42501', 'forbidden',
  'Munkatárs nem indíthat beszélgetést (csak a meglévőkben válaszol)'
);

select results_eq(
  $$ select anonymous_id from public.conversations order by anonymous_id $$,
  $$ values
       ('00000000-0000-0000-0000-000000000001'::uuid),
       ('00000000-0000-0000-0000-000000000002'::uuid) $$,
  'A host 2FA-val a vele indított beszélgetéseket látja'
);

select results_eq(
  $$ select id from public.profiles where role = 'anonymous' order by id $$,
  $$ values
       ('00000000-0000-0000-0000-000000000001'::uuid),
       ('00000000-0000-0000-0000-000000000002'::uuid) $$,
  'A host 2FA-val látja azokat, akik neki írtak, más anonimot nem'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal1"}';

select is_empty(
  $$ select id from public.conversations $$,
  'A host 2FA nélkül egyetlen beszélgetést sem lát'
);

select is_empty(
  $$ select id from public.profiles where role = 'anonymous' $$,
  'A host 2FA nélkül egyetlen anonim profilt sem lát'
);

-- -----------------------------------------------------------------------------
-- Henrik (letiltott host) és Ádám (admin) szemével
-- -----------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000004","role":"authenticated","aal":"aal2"}';

select is_empty(
  $$ select id from public.conversations $$,
  'A letiltott host 2FA-val sem lát beszélgetést (a sajátját sem)'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal2"}';

select results_eq(
  $$ select host_id, anonymous_id from public.conversations $$,
  $$ values ('00000000-0000-0000-0000-000000000005'::uuid, '00000000-0000-0000-0000-000000000001'::uuid) $$,
  'Az admin 2FA-val is csak a saját beszélgetését látja, a hostokéit nem'
);

-- -----------------------------------------------------------------------------
-- Letiltott anonim felhasználó, és bejelentkezés nélkül
-- -----------------------------------------------------------------------------
reset role;
update public.profiles set is_active = false where id = '00000000-0000-0000-0000-000000000002';
set local role authenticated;

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal1"}';

select throws_ok(
  $$ select public.start_direct_conversation('00000000-0000-0000-0000-000000000005') $$,
  '42501', 'forbidden',
  'A letiltott anonim felhasználó nem indíthat beszélgetést'
);

select is_empty(
  $$ select id from public.conversations $$,
  'A letiltott anonim felhasználó a saját beszélgetését sem látja'
);

set local request.jwt.claims to '{"role":"authenticated"}';

select throws_ok(
  $$ select public.start_direct_conversation('00000000-0000-0000-0000-000000000003') $$,
  '42501', 'not_authenticated',
  'Felhasználó nélkül nem indítható beszélgetés'
);

set local role anon;

select throws_ok(
  $$ select * from public.conversations $$,
  '42501', 'permission denied for table conversations',
  'Bejelentkezés nélkül a beszélgetések nem olvashatók'
);

-- -----------------------------------------------------------------------------
-- Bemutatkozás
-- -----------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}';

select is(
  public.update_bio(E'  Szia! Hanna vagyok.\nSzívesen meghallgatlak.  '),
  E'Szia! Hanna vagyok.\nSzívesen meghallgatlak.',
  'A host 2FA-val beállíthatja a bemutatkozását (a szélein a szóközök nélkül)'
);

select throws_ok(
  $$ select public.update_bio(repeat('a', 301)) $$,
  '22023', 'bio_too_long',
  '300 karakternél hosszabb nem lehet'
);

select is(
  char_length(public.update_bio(repeat('ő', 300))),
  300,
  'Pontosan 300 karakter (ékezetes betűkkel is) még belefér'
);

select is(
  public.update_bio('   '),
  null::text,
  'Üres szöveggel törölhető'
);

select lives_ok(
  $$ select public.update_bio('Szia! Hanna vagyok.') $$,
  'Újra beállítja'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}';

select results_eq(
  $$ select bio from public.profiles where id = '00000000-0000-0000-0000-000000000003' $$,
  $$ values ('Szia! Hanna vagyok.') $$,
  'Az anonim felhasználó látja a host bemutatkozását'
);

select throws_ok(
  $$ select public.update_bio('Én is írnék magamról') $$,
  '42501', 'forbidden',
  'Az anonim felhasználónak nincs bemutatkozása'
);

select throws_ok(
  $$ update public.profiles set bio = 'Közvetlenül' where id = '00000000-0000-0000-0000-000000000001' $$,
  '42501', 'permission denied for table profiles',
  'A bemutatkozás közvetlenül nem írható, csak a függvénnyel'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal1"}';

select throws_ok(
  $$ select public.update_bio('2FA nélkül') $$,
  '42501', 'forbidden',
  'A host 2FA nélkül nem módosíthatja'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000004","role":"authenticated","aal":"aal2"}';

select throws_ok(
  $$ select public.update_bio('Letiltva') $$,
  '42501', 'forbidden',
  'A letiltott host nem módosíthatja'
);

-- -----------------------------------------------------------------------------
-- Fiók törlése
-- -----------------------------------------------------------------------------
reset role;

delete from auth.users where id = '00000000-0000-0000-0000-000000000001';

select is_empty(
  $$ select id from public.conversations where anonymous_id = '00000000-0000-0000-0000-000000000001' $$,
  'A fiók törlésével a beszélgetései is törlődnek'
);

select * from finish();

rollback;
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
  hostDirectory: {
    intro:
      'Válassz valakit, akivel szívesen beszélgetnél. Bármelyik hostnak írhatsz, mindegyikkel külön beszélgetésben.',
    empty: 'Most még nincs elérhető host. Nézz vissza később!',
    noBio: 'Még nem írt bemutatkozást.',
    openHint: 'Megnyitja a bemutatkozását',
    unavailable: 'Ez a host most nem érhető el.',
    sendMessage: 'Üzenet küldése',
    privacy: 'A beszélgetéseteket az appban csak ti ketten látjátok.',
  },
  chat: {
    unavailable: 'Ez a beszélgetés nem érhető el.',
    comingSoon: 'Itt fogtok beszélgetni. Az üzenetküldés hamarosan érkezik.',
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
    bio: {
      title: 'Bemutatkozásom',
      label: 'Bemutatkozás',
      intro:
        'Pár mondat magadról. Ezt látják rólad az anonim felhasználók a hostlistában, mielőtt írnak neked.',
      placeholder: 'pl. Szívesen meghallgatlak, ha nehéz napod volt.',
      counter: '{{length}}/{{max}}',
      tooLong: 'Legfeljebb {{max}} karakter lehet.',
      save: 'Mentés',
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
      editBio: 'Bemutatkozásom',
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
  hostDirectory: {
    intro:
      'Choose someone you would like to talk to. You can write to any host, each in a separate conversation.',
    empty: 'No hosts are available yet. Check back later!',
    noBio: 'No introduction yet.',
    openHint: 'Opens their introduction',
    unavailable: 'This host is not available right now.',
    sendMessage: 'Send a message',
    privacy: 'In the app, only the two of you can see your conversation.',
  },
  chat: {
    unavailable: 'This conversation is not available.',
    comingSoon: 'This is where you will talk. Messaging is coming soon.',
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
    bio: {
      title: 'My introduction',
      label: 'Introduction',
      intro:
        'A few sentences about yourself. Anonymous users see this in the host list before they write to you.',
      placeholder: 'e.g. I am happy to listen if you had a hard day.',
      counter: '{{length}}/{{max}}',
      tooLong: 'Use at most {{max}} characters.',
      save: 'Save',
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
      editBio: 'My introduction',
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
  hostDirectory: {
    intro:
      'Wähle jemanden, mit dem du gern reden möchtest. Du kannst jedem Host schreiben, jedem in einem eigenen Gespräch.',
    empty: 'Gerade ist noch kein Host erreichbar. Schau später wieder vorbei!',
    noBio: 'Noch keine Vorstellung.',
    openHint: 'Öffnet die Vorstellung',
    unavailable: 'Dieser Host ist gerade nicht erreichbar.',
    sendMessage: 'Nachricht schreiben',
    privacy: 'In der App seht nur ihr beide euer Gespräch.',
  },
  chat: {
    unavailable: 'Dieses Gespräch ist nicht verfügbar.',
    comingSoon: 'Hier werdet ihr miteinander schreiben. Nachrichten kommen bald.',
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
    bio: {
      title: 'Meine Vorstellung',
      label: 'Vorstellung',
      intro:
        'Ein paar Sätze über dich. Anonyme Nutzer:innen sehen das in der Host-Liste, bevor sie dir schreiben.',
      placeholder: 'z. B. Ich höre dir gern zu, wenn du einen schweren Tag hattest.',
      counter: '{{length}}/{{max}}',
      tooLong: 'Höchstens {{max}} Zeichen.',
      save: 'Speichern',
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
      editBio: 'Meine Vorstellung',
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
  /**
   * A munkatárs rövid bemutatkozása: ezt látják róla az anonim felhasználók a hostlistában
   * (10. feladat). `null`, ha nincs (az anonim felhasználónak soha nincs).
   */
  bio: string | null;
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
  /**
   * Beállítja a bejelentkezett munkatárs bemutatkozását (üres szöveg: törli), és a mentett
   * szöveget adja vissza (`null`, ha törölte). Csak aktív munkatárs teheti meg, 2FA-val:
   * másnál a szerver elutasítja (`AppError('FORBIDDEN')`).
   */
  updateBio(bio: string): Promise<string | null>;
}

// A ProfileRepository felvétele az app szolgáltatásai közé (lásd core/di/ServiceProvider.tsx)
declare module '@/core/di/ServiceProvider' {
  interface Services {
    profiles: ProfileRepository;
  }
}
```

### `src/features/profile/domain/bio.ts`

```ts
/** A bemutatkozás leghosszabb hossza (karakterben). Ugyanez a szabály az adatbázisban is. */
export const BIO_MAX_LENGTH = 300;

/**
 * Egységesíti a beírt bemutatkozást, mielőtt ellenőrizzük és elküldjük: NFC (egy ékezetes
 * betű mindig egyetlen karakter legyen, mint a névnél), és a szélein levágja a szóközöket és
 * az üres sorokat. A sorok közti sortörések maradnak.
 */
export function normalizeBio(raw: string): string {
  return raw.normalize('NFC').trim();
}

/**
 * Hány karakter a (már egységesített) bemutatkozás. Karaktereket számolunk, mint az
 * adatbázis (`char_length`): a `text.length` pl. egy emojit kettőnek számolna.
 */
export function bioLength(bio: string): number {
  return [...bio].length;
}
```

### `src/features/profile/domain/bio.test.ts`

```ts
import { BIO_MAX_LENGTH, bioLength, normalizeBio } from './bio';

describe('bemutatkozás', () => {
  it('a szélein levágja a szóközöket és az üres sorokat, a belső sortörések maradnak', () => {
    expect(normalizeBio('  \nSzia!\n\nHanna vagyok.  \n')).toBe('Szia!\n\nHanna vagyok.');
  });

  it('NFC-re alakít: a szétbontott ékezetes betű egyetlen karakter lesz', () => {
    // „ő” két részből (o + kettős ékezet), ahogy egyes billentyűzetek küldik
    const decomposed = 'ő';

    expect(normalizeBio(decomposed)).toBe('ő');
    expect(bioLength(normalizeBio(decomposed))).toBe(1);
  });

  it('karaktereket számol, mint az adatbázis: egy emoji egy karakter', () => {
    expect(bioLength('Szia 👋')).toBe(6);
  });

  it('a leghosszabb engedett hossz 300 karakter', () => {
    expect(BIO_MAX_LENGTH).toBe(300);
  });
});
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
        .select('id, role, display_name, is_active, bio')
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
            bio: data.bio,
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

    async updateBio(bio) {
      const { data, error, status } = await supabase.rpc('update_bio', { new_bio: bio });
      if (error) {
        throw fromPostgrestError(error, status);
      }
      // A generált típus szerint mindig szöveg, de törléskor null jön
      return data ?? null;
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
      data: {
        id: 'u1',
        role: 'host',
        display_name: 'Napsugár',
        is_active: true,
        bio: 'Szívesen meghallgatlak.',
      },
      error: null,
      status: 200,
    });

    await expect(repository.getProfile('u1')).resolves.toEqual({
      id: 'u1',
      role: 'host',
      displayName: 'Napsugár',
      isActive: true,
      bio: 'Szívesen meghallgatlak.',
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

  it('updateBio: a mentett szöveget adja vissza', async () => {
    const { client, repository } = fakeSupabase({
      data: 'Szívesen meghallgatlak.',
      error: null,
      status: 200,
    });

    await expect(repository.updateBio('Szívesen meghallgatlak.')).resolves.toBe(
      'Szívesen meghallgatlak.',
    );
    expect(client.rpc).toHaveBeenCalledWith('update_bio', { new_bio: 'Szívesen meghallgatlak.' });
  });

  it('updateBio: törléskor (üres szöveg) null', async () => {
    const { repository } = fakeSupabase({ data: null, error: null, status: 200 });

    await expect(repository.updateBio('')).resolves.toBeNull();
  });

  it('updateBio: ha nem munkatárs hívja (403), FORBIDDEN kódú AppError', async () => {
    const { repository } = fakeSupabase({
      data: null,
      error: { message: 'forbidden', code: '42501' },
      status: 403,
    });

    const error = await repository.updateBio('Szia!').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ code: 'FORBIDDEN', message: 'forbidden' });
  });
});
```

### `src/features/profile/application/profileQueries.ts`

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
 * Egy felhasználó profilja (pl. a beszélgetőtársé). Csak azt kapja meg, akit a bejelentkezett
 * felhasználó láthat (a szerver dönti el). `null`, ha nincs ilyen, vagy nem láthatja.
 */
export function useProfile(userId: string | null) {
  const { profiles } = useServices();
  return useQuery({
    queryKey: profileKeys.detail(userId),
    queryFn: userId ? () => profiles.getProfile(userId) : skipToken,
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

/**
 * A munkatárs bemutatkozásának mentése (a hostlistában látszik). Siker után újra lekéri a
 * profilt, és csak utána tér vissza (mint a névváltoztatás).
 */
export function useUpdateBio() {
  const { profiles } = useServices();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (bio: string) => profiles.updateBio(bio),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: profileKeys.all }),
  });
}
```

### `src/features/host-directory/domain/HostDirectory.ts`

```ts
/** Egy host a hostlistában: ennyit látnak róla az anonim felhasználók. */
export type HostProfile = {
  id: string;
  displayName: string;
  /** A rövid bemutatkozása. `null`, ha még nem írt */
  bio: string | null;
};

/**
 * A hostlista: az aktív hostok, akiknek az anonim felhasználók írhatnak. Az admin is
 * benne van (ő is host). A letiltott host nincs benne.
 */
export interface HostDirectory {
  /** Az aktív hostok, név szerint */
  listHosts(): Promise<HostProfile[]>;
  /** Egy aktív host. `null`, ha nincs ilyen (pl. közben letiltották) */
  getHost(hostId: string): Promise<HostProfile | null>;
}

// A HostDirectory felvétele az app szolgáltatásai közé (lásd core/di/ServiceProvider.tsx)
declare module '@/core/di/ServiceProvider' {
  interface Services {
    hostDirectory: HostDirectory;
  }
}
```

### `src/features/host-directory/data/supabaseHostDirectory.ts`

```ts
import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/infrastructure/supabase/database.types';
import { fromPostgrestError } from '@/infrastructure/supabase/errors';

import type { HostDirectory, HostProfile } from '../domain/HostDirectory';

/** A Postgres hibakódja, ha egy azonosító nem érvényes uuid (pl. `/hosts/abc`). */
const INVALID_UUID = '22P02';

/** A host profiljából ennyit kérünk le (a hostlistának ennyi kell). */
const HOST_COLUMNS = 'id, display_name, bio';

type HostRow = Pick<Database['public']['Tables']['profiles']['Row'], 'id' | 'display_name' | 'bio'>;

function toHostProfile(row: HostRow): HostProfile {
  return {
    id: row.id,
    // A lekérdezés kiszűri a név nélkülieket, a típus ezt nem tudja
    displayName: row.display_name ?? '',
    bio: row.bio,
  };
}

/**
 * A HostDirectory megvalósítása Supabase-zel: egyszerű lekérdezés a `profiles` táblából.
 *
 * Hogy kit láthat a felhasználó, azt az RLS dönti el. A szűrés (aktív host vagy admin, névvel)
 * azért kell itt is, mert a profilok szabálya mást is megenged: a saját profilt, és a
 * beszélgetőtársakét (pl. azóta letiltott hostét).
 */
export function createSupabaseHostDirectory(supabase: SupabaseClient<Database>): HostDirectory {
  /** Az aktív hostok (és az admin), akiknek van nevük: ugyanaz, mint a szerveren. */
  const activeHosts = () =>
    supabase
      .from('profiles')
      .select(HOST_COLUMNS)
      .in('role', ['host', 'admin'])
      .eq('is_active', true)
      .not('display_name', 'is', null);

  return {
    async listHosts() {
      const { data, error, status } = await activeHosts().order('display_name');
      if (error) {
        throw fromPostgrestError(error, status);
      }
      return data.map(toHostProfile);
    },

    async getHost(hostId) {
      const { data, error, status } = await activeHosts().eq('id', hostId).maybeSingle();
      if (error) {
        // Nem is azonosító (pl. egy elgépelt mélylinkben): nincs ilyen host
        if (error.code === INVALID_UUID) {
          return null;
        }
        throw fromPostgrestError(error, status);
      }
      return data ? toHostProfile(data) : null;
    },
  };
}
```

### `src/features/host-directory/data/supabaseHostDirectory.test.ts`

```ts
import type { SupabaseClient } from '@supabase/supabase-js';

import { AppError } from '@/core/errors/AppError';
import type { Database } from '@/infrastructure/supabase/database.types';

import { createSupabaseHostDirectory } from './supabaseHostDirectory';

/** A Supabase válaszának alakja: adat VAGY hiba, és az állapotkód. */
type FakeResponse = {
  data: unknown;
  error: { message: string; code: string } | null;
  status: number;
};

/**
 * Egy „ál” Supabase kliens, ami mindig a megadott választ adja, és feljegyzi a lekérdezés
 * lépéseit (`calls`), így ellenőrizhető, milyen szűrőkkel kérdeztünk. Hogy a szerver
 * tényleg csak az aktív hostokat adja ki, azt a pgTAP tesztek ellenőrzik.
 */
function fakeSupabase(response: FakeResponse) {
  const calls: unknown[][] = [];
  const query = {
    select: (...args: unknown[]) => record('select', args),
    in: (...args: unknown[]) => record('in', args),
    eq: (...args: unknown[]) => record('eq', args),
    not: (...args: unknown[]) => record('not', args),
    order: async (...args: unknown[]) => {
      calls.push(['order', ...args]);
      return response;
    },
    maybeSingle: async () => response,
  };
  function record(name: string, args: unknown[]) {
    calls.push([name, ...args]);
    return query;
  }
  const client = { from: jest.fn(() => query) };
  return {
    calls,
    directory: createSupabaseHostDirectory(client as unknown as SupabaseClient<Database>),
  };
}

describe('supabaseHostDirectory', () => {
  it('listHosts: csak az aktív, névvel rendelkező hostokat kéri (az admint is), név szerint', async () => {
    const { calls, directory } = fakeSupabase({
      data: [{ id: 'host-1', display_name: 'Napsugár', bio: 'Szívesen meghallgatlak.' }],
      error: null,
      status: 200,
    });

    await expect(directory.listHosts()).resolves.toEqual([
      { id: 'host-1', displayName: 'Napsugár', bio: 'Szívesen meghallgatlak.' },
    ]);
    expect(calls).toEqual([
      ['select', 'id, display_name, bio'],
      ['in', 'role', ['host', 'admin']],
      ['eq', 'is_active', true],
      ['not', 'display_name', 'is', null],
      ['order', 'display_name'],
    ]);
  });

  it('getHost: egy host, vagy null, ha nincs ilyen aktív host', async () => {
    const found = fakeSupabase({
      data: { id: 'host-1', display_name: 'Napsugár', bio: null },
      error: null,
      status: 200,
    });
    const missing = fakeSupabase({ data: null, error: null, status: 200 });

    await expect(found.directory.getHost('host-1')).resolves.toEqual({
      id: 'host-1',
      displayName: 'Napsugár',
      bio: null,
    });
    expect(found.calls).toContainEqual(['eq', 'id', 'host-1']);
    await expect(missing.directory.getHost('host-9')).resolves.toBeNull();
  });

  it('getHost: érvénytelen azonosítónál (pl. elgépelt mélylink) null, nem hiba', async () => {
    const { directory } = fakeSupabase({
      data: null,
      error: { message: 'invalid input syntax for type uuid: "abc"', code: '22P02' },
      status: 400,
    });

    await expect(directory.getHost('abc')).resolves.toBeNull();
  });

  it('hálózati hibánál NETWORK kódú AppError', async () => {
    const { directory } = fakeSupabase({
      data: null,
      error: { message: 'TypeError: Network request failed', code: '' },
      status: 0,
    });

    const error = await directory.listHosts().catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ code: 'NETWORK' });
  });
});
```

### `src/features/host-directory/application/hostDirectoryQueries.ts`

```ts
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useServices } from '@/core/di/ServiceProvider';

import type { HostProfile } from '../domain/HostDirectory';

/** A hostlista lekérdezéseinek kulcsai a gyorsítótárban. */
export const hostDirectoryKeys = {
  all: ['hostDirectory'] as const,
  list: () => ['hostDirectory', 'list'] as const,
  detail: (hostId: string) => ['hostDirectory', 'detail', hostId] as const,
};

/** Az aktív hostok listája (név szerint). */
export function useHostDirectory() {
  const { hostDirectory } = useServices();
  return useQuery({
    queryKey: hostDirectoryKeys.list(),
    queryFn: () => hostDirectory.listHosts(),
  });
}

/**
 * Egy host profilja. Amíg a szerver válaszol, a hostlistából már ismert adatait mutatja
 * (`placeholderData`), így a profil a listából koppintva azonnal megjelenik.
 *
 * A `data` értéke: `undefined` = még nem tudjuk, `null` = nincs ilyen aktív host.
 */
export function useHostProfile(hostId: string) {
  const { hostDirectory } = useServices();
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: hostDirectoryKeys.detail(hostId),
    queryFn: () => hostDirectory.getHost(hostId),
    placeholderData: () =>
      queryClient
        .getQueryData<HostProfile[]>(hostDirectoryKeys.list())
        ?.find((host) => host.id === hostId),
  });
}
```

### `src/features/chat/domain/Conversation.ts`

```ts
/** A beszélgetés fajtája: anonim felhasználó és host között, vagy csoport (16. feladat). */
export type ConversationType = 'direct' | 'group';

/** Egy beszélgetés (az üzenetei a 11. feladatban jönnek). */
export type Conversation = {
  id: string;
  type: ConversationType;
  /** A host: a közvetlen beszélgetésben a beszélgetőtárs, a csoportban a létrehozója */
  hostId: string;
  /** Az anonim felhasználó (csak a közvetlen beszélgetésben, a csoportban `null`) */
  anonymousId: string | null;
  /** Mikor jött létre (ISO formátumú időpont) */
  createdAt: string;
};

/**
 * Ki a beszélgetőtárs? A host szemével az anonim felhasználó, mindenki más szemével a host.
 */
export function partnerIdOf(conversation: Conversation, myUserId: string): string | null {
  return conversation.hostId === myUserId ? conversation.anonymousId : conversation.hostId;
}

/**
 * A beszélgetések elérése. A megvalósítás a data rétegben van (supabaseConversationRepository.ts).
 * Hogy ki mit lát és mit indíthat, azt a szerver dönti el.
 */
export interface ConversationRepository {
  /**
   * Beszélgetés indítása egy hosttal. Ha már van közös beszélgetésük, azt adja (nem jön
   * létre új). A beszélgetés azonosítójával tér vissza.
   *
   * Ha a host nem érhető el (pl. közben letiltották): `AppError('NOT_FOUND')`. Csak anonim
   * felhasználó indíthat beszélgetést, másnál: `AppError('FORBIDDEN')`.
   */
  startDirect(hostId: string): Promise<string>;
  /** Egy beszélgetés. `null`, ha nincs ilyen, vagy a bejelentkezett felhasználó nem tagja */
  getConversation(conversationId: string): Promise<Conversation | null>;
}

// A ConversationRepository felvétele az app szolgáltatásai közé (lásd core/di/ServiceProvider.tsx)
declare module '@/core/di/ServiceProvider' {
  interface Services {
    conversations: ConversationRepository;
  }
}
```

### `src/features/chat/domain/Conversation.test.ts`

```ts
import { type Conversation, partnerIdOf } from './Conversation';

const conversation: Conversation = {
  id: 'conv-1',
  type: 'direct',
  hostId: 'host-1',
  anonymousId: 'user-1',
  createdAt: '2026-12-06T15:00:00Z',
};

describe('partnerIdOf', () => {
  it('az anonim felhasználó beszélgetőtársa a host', () => {
    expect(partnerIdOf(conversation, 'user-1')).toBe('host-1');
  });

  it('a host beszélgetőtársa az anonim felhasználó', () => {
    expect(partnerIdOf(conversation, 'host-1')).toBe('user-1');
  });
});
```

### `src/features/chat/data/supabaseConversationRepository.ts`

```ts
import type { SupabaseClient } from '@supabase/supabase-js';

import { AppError } from '@/core/errors/AppError';
import type { Database } from '@/infrastructure/supabase/database.types';
import { fromPostgrestError } from '@/infrastructure/supabase/errors';

import type { ConversationRepository } from '../domain/Conversation';

/** A Postgres hibakódja, ha egy azonosító nem érvényes uuid (pl. `/chat/abc`). */
const INVALID_UUID = '22P02';

/**
 * A ConversationRepository megvalósítása Supabase-zel.
 *
 * - Beszélgetést csak a `start_direct_conversation` függvény (RPC) hoz létre: az app közvetlenül
 *   nem írhat a táblába. A függvény ellenőrzi, ki indíthat és kivel.
 * - Olvasni egyszerű lekérdezéssel lehet: az RLS csak a saját beszélgetéseket adja ki.
 */
export function createSupabaseConversationRepository(
  supabase: SupabaseClient<Database>,
): ConversationRepository {
  return {
    async startDirect(hostId) {
      const { data, error, status } = await supabase.rpc('start_direct_conversation', {
        target_host_id: hostId,
      });
      if (error) {
        // A host nem érhető el (letiltották, vagy nincs ilyen): a felület ezt külön jelzi
        if (error.message === 'host_not_found') {
          throw new AppError('NOT_FOUND', error.message, error);
        }
        throw fromPostgrestError(error, status);
      }
      return data;
    },

    async getConversation(conversationId) {
      const { data, error, status } = await supabase
        .from('conversations')
        .select('id, type, host_id, anonymous_id, created_at')
        .eq('id', conversationId)
        .maybeSingle();
      if (error) {
        // Nem is azonosító (pl. egy elgépelt mélylinkben): nincs ilyen beszélgetés
        if (error.code === INVALID_UUID) {
          return null;
        }
        throw fromPostgrestError(error, status);
      }
      return data
        ? {
            id: data.id,
            type: data.type,
            hostId: data.host_id,
            anonymousId: data.anonymous_id,
            createdAt: data.created_at,
          }
        : null;
    },
  };
}
```

### `src/features/chat/data/supabaseConversationRepository.test.ts`

```ts
import type { SupabaseClient } from '@supabase/supabase-js';

import { AppError } from '@/core/errors/AppError';
import type { Database } from '@/infrastructure/supabase/database.types';

import { createSupabaseConversationRepository } from './supabaseConversationRepository';

/** A Supabase válaszának alakja: adat VAGY hiba, és az állapotkód. */
type FakeResponse = {
  data: unknown;
  error: { message: string; code: string } | null;
  status: number;
};

/**
 * Egy „ál” Supabase kliens, ami mindig a megadott választ adja. Hogy ki indíthat
 * beszélgetést és ki mit lát, azt a pgTAP tesztek ellenőrzik; itt csak az átalakítást.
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
    conversations: createSupabaseConversationRepository(
      client as unknown as SupabaseClient<Database>,
    ),
  };
}

describe('supabaseConversationRepository', () => {
  it('startDirect: a beszélgetés azonosítóját adja vissza', async () => {
    const { client, conversations } = fakeSupabase({ data: 'conv-1', error: null, status: 200 });

    await expect(conversations.startDirect('host-1')).resolves.toBe('conv-1');
    expect(client.rpc).toHaveBeenCalledWith('start_direct_conversation', {
      target_host_id: 'host-1',
    });
  });

  it('startDirect: ha a host nem érhető el, NOT_FOUND kódú AppError', async () => {
    const { conversations } = fakeSupabase({
      data: null,
      error: { message: 'host_not_found', code: 'P0001' },
      status: 400,
    });

    const error = await conversations.startDirect('host-9').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ code: 'NOT_FOUND', message: 'host_not_found' });
  });

  it('startDirect: ha nem anonim felhasználó hívja (403), FORBIDDEN kódú AppError', async () => {
    const { conversations } = fakeSupabase({
      data: null,
      error: { message: 'forbidden', code: '42501' },
      status: 403,
    });

    const error = await conversations.startDirect('host-1').catch((caught: unknown) => caught);

    expect(error).toMatchObject({ code: 'FORBIDDEN' });
  });

  it('getConversation: az adatbázis oszlopait az app fogalmaira fordítja', async () => {
    const { conversations } = fakeSupabase({
      data: {
        id: 'conv-1',
        type: 'direct',
        host_id: 'host-1',
        anonymous_id: 'user-1',
        created_at: '2026-12-06T15:00:00+00:00',
      },
      error: null,
      status: 200,
    });

    await expect(conversations.getConversation('conv-1')).resolves.toEqual({
      id: 'conv-1',
      type: 'direct',
      hostId: 'host-1',
      anonymousId: 'user-1',
      createdAt: '2026-12-06T15:00:00+00:00',
    });
  });

  it('getConversation: ha nincs ilyen (vagy nem tagja), null', async () => {
    const { conversations } = fakeSupabase({ data: null, error: null, status: 200 });

    await expect(conversations.getConversation('conv-9')).resolves.toBeNull();
  });

  it('getConversation: érvénytelen azonosítónál (pl. elgépelt mélylink) null, nem hiba', async () => {
    const { conversations } = fakeSupabase({
      data: null,
      error: { message: 'invalid input syntax for type uuid: "abc"', code: '22P02' },
      status: 400,
    });

    await expect(conversations.getConversation('abc')).resolves.toBeNull();
  });
});
```

### `src/features/chat/application/conversationQueries.ts`

```ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useServices } from '@/core/di/ServiceProvider';
import { useSession } from '@/features/auth/application/SessionProvider';
import { useProfile } from '@/features/profile/application/profileQueries';

import { partnerIdOf } from '../domain/Conversation';

/** A beszélgetések lekérdezéseinek kulcsai a gyorsítótárban. */
export const conversationKeys = {
  all: ['conversations'] as const,
  detail: (conversationId: string) => ['conversations', 'detail', conversationId] as const,
};

/**
 * Beszélgetés indítása egy hosttal (ha már van, azt adja). A beszélgetés azonosítóját adja.
 * Siker után a beszélgetések elavulnak (a 11. feladat listája is ebből frissül).
 */
export function useStartConversation() {
  const { conversations } = useServices();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (hostId: string) => conversations.startDirect(hostId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: conversationKeys.all }),
  });
}

/**
 * Egy beszélgetés és a beszélgetőtárs profilja.
 *
 * - `conversation`: a beszélgetés lekérdezése (`data`: `undefined` = még nem tudjuk,
 *   `null` = nincs ilyen, vagy nem a miénk);
 * - `partner`: a beszélgetőtárs profilja (amíg a beszélgetés nincs meg, nem kérdez le semmit).
 */
export function useConversation(conversationId: string) {
  const { conversations } = useServices();
  const { session } = useSession();
  const myUserId = session.status === 'signedIn' ? session.userId : null;

  const conversation = useQuery({
    queryKey: conversationKeys.detail(conversationId),
    queryFn: () => conversations.getConversation(conversationId),
  });

  const partnerId = conversation.data && myUserId ? partnerIdOf(conversation.data, myUserId) : null;
  const partner = useProfile(partnerId);

  return { conversation, partner };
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
import type { Conversation } from '@/features/chat/domain/Conversation';
import type { HostProfile } from '@/features/host-directory/domain/HostDirectory';
import {
  type HostAccount,
  type NewHost,
  NewHostError,
} from '@/features/host-management/domain/HostManagement';
import { DisplayNameError } from '@/features/profile/domain/displayName';
import { isStaffRole, type Profile } from '@/features/profile/domain/Profile';

/** Egy tesztprofil. Alapból egy anonim felhasználó, akinek már van neve. */
export function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: 'user-1',
    role: 'anonymous',
    displayName: 'Csendes Bagoly',
    isActive: true,
    bio: null,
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
  /** A beszélgetések induláskor (alapból egy sincs) */
  conversations?: Conversation[];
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
  conversations = [],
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
  // A beszélgetések (az anonim felhasználó újakat indíthat)
  const conversationList = [...conversations];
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

  /**
   * Beszélgethet-e (mint a szerveren a private.is_active_user): az anonim felhasználó, ha nincs
   * letiltva, a munkatárs, ha nincs letiltva és 2FA-val lépett be.
   */
  function canChat(user: SessionUser): boolean {
    const me = profiles.get(user.id);
    return Boolean(me?.isActive && (me.role === 'anonymous' || user.aal === 'aal2'));
  }

  /** A hostlista: az aktív hostok (és az admin), akiknek van nevük, név szerint. */
  function activeHosts(): HostProfile[] {
    return [...profiles.values()]
      .filter((profile) => isStaffRole(profile.role) && profile.isActive && profile.displayName)
      .map((profile) => ({
        id: profile.id,
        displayName: profile.displayName ?? '',
        bio: profile.bio,
      }))
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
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
      profiles.set(id, { id, role: 'anonymous', displayName: null, isActive: true, bio: null });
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
    updateBio: jest.fn(async (bio: string) => {
      const user = requireUser();
      const me = profiles.get(user.id);
      // Csak aktív munkatárs, 2FA-val (mint a szerveren)
      if (!me || !isStaffRole(me.role) || !me.isActive || user.aal !== 'aal2') {
        throw new AppError('FORBIDDEN', 'forbidden');
      }
      const saved = bio.trim() || null;
      profiles.set(me.id, { ...me, bio: saved });
      return saved;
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
        bio: null,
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

  const hostDirectory = {
    listHosts: jest.fn(async () => {
      requireUser();
      return activeHosts();
    }),
    getHost: jest.fn(async (hostId: string) => {
      requireUser();
      return activeHosts().find((host) => host.id === hostId) ?? null;
    }),
  };

  const conversationRepository = {
    startDirect: jest.fn(async (hostId: string) => {
      const me = profiles.get(requireUser().id);
      // Csak aktív anonim felhasználó, aki már választott nevet (mint a szerveren)
      if (me?.role !== 'anonymous' || !me.isActive || !me.displayName) {
        throw new AppError('FORBIDDEN', 'forbidden');
      }
      if (!activeHosts().some((host) => host.id === hostId)) {
        throw new AppError('NOT_FOUND', 'host_not_found');
      }
      // Hostonként egy beszélgetés: ha már van, azt adja vissza
      const existing = conversationList.find(
        (item) => item.type === 'direct' && item.hostId === hostId && item.anonymousId === me.id,
      );
      if (existing) {
        return existing.id;
      }
      const conversation: Conversation = {
        id: `conversation-${conversationList.length + 1}`,
        type: 'direct',
        hostId,
        anonymousId: me.id,
        createdAt: new Date().toISOString(),
      };
      conversationList.push(conversation);
      return conversation.id;
    }),
    getConversation: jest.fn(async (conversationId: string) => {
      const user = requireUser();
      const conversation = conversationList.find((item) => item.id === conversationId);
      // Csak a tagjai látják, és csak ha beszélgethetnek (mint a szerveren az RLS)
      const isMember = conversation?.hostId === user.id || conversation?.anonymousId === user.id;
      return conversation && isMember && canChat(user) ? conversation : null;
    }),
  };

  return {
    auth,
    twoFactor,
    profiles: profileRepository,
    admin,
    appSettings,
    hosts,
    hostDirectory,
    conversations: conversationRepository,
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
import { createSupabaseConversationRepository } from '@/features/chat/data/supabaseConversationRepository';
import { createSupabaseHostDirectory } from '@/features/host-directory/data/supabaseHostDirectory';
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
  hostDirectory: createSupabaseHostDirectory(supabase),
  conversations: createSupabaseConversationRepository(supabase),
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

### `src/features/host-directory/ui/HostDirectoryScreen.tsx`

```tsx
import { Pressable, StyleSheet, View } from 'react-native';

import { useMyProfile } from '@/features/profile/application/profileQueries';
import { useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Avatar, Button, Card, LoadState, Screen } from '@/shared/ui';

import { useHostDirectory } from '../application/hostDirectoryQueries';
import type { HostProfile } from '../domain/HostDirectory';

export type HostDirectoryScreenProps = {
  /** Egy host profiljának megnyitása */
  onOpenHost: (hostId: string) => void;
  /** A Beállítások megnyitása */
  onOpenSettings: () => void;
  /** A design system megnyitása (a gomb csak fejlesztés közben látszik) */
  onOpenDesignSystem: () => void;
};

/**
 * Az anonim felhasználó kezdőképernyője: a hostlista. Innen választ hostot, akinek írna.
 * (A 11. feladatban a saját beszélgetései is ide kerülnek.)
 */
export function HostDirectoryScreen({
  onOpenHost,
  onOpenSettings,
  onOpenDesignSystem,
}: HostDirectoryScreenProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const { data: profile } = useMyProfile();
  const hosts = useHostDirectory();

  return (
    <Screen scroll>
      <View style={styles.header}>
        <AppText variant="display" color="accent" style={styles.appName}>
          {t('common.appName')}
        </AppText>
        <Button title={t('settings.title')} variant="ghost" onPress={onOpenSettings} />
      </View>

      <View style={styles.welcome}>
        {profile?.displayName ? (
          <AppText variant="heading">{t('home.greeting', { name: profile.displayName })}</AppText>
        ) : null}
        <AppText color="textSecondary">{t('home.tagline')}</AppText>
        <AppText color="textSecondary">{t('hostDirectory.intro')}</AppText>
      </View>

      {hosts.data ? (
        <View style={styles.list}>
          {hosts.data.length === 0 ? (
            <AppText color="textSecondary" align="center">
              {t('hostDirectory.empty')}
            </AppText>
          ) : null}
          {hosts.data.map((host) => (
            <HostRow key={host.id} host={host} onPress={() => onOpenHost(host.id)} />
          ))}
        </View>
      ) : (
        <LoadState error={hosts.error} onRetry={hosts.refetch} retrying={hosts.isFetching} />
      )}

      {/* Csak fejlesztés közben látszik */}
      {__DEV__ ? (
        <Button
          title={t('home.designSystem')}
          variant="ghost"
          onPress={onOpenDesignSystem}
          style={styles.centered}
        />
      ) : null}
    </Screen>
  );
}

type HostRowProps = {
  host: HostProfile;
  onPress: () => void;
};

/** Egy host a listában: monogram, név, és a bemutatkozása eleje. */
function HostRow({ host, onPress }: HostRowProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={host.displayName}
      accessibilityHint={t('hostDirectory.openHint')}
      onPress={onPress}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <Card style={styles.row}>
        <Avatar name={host.displayName} />
        <View style={styles.texts}>
          <AppText variant="bodyStrong">{host.displayName}</AppText>
          <AppText
            variant="caption"
            color={host.bio ? 'textSecondary' : 'textMuted'}
            numberOfLines={2}
          >
            {host.bio ?? t('hostDirectory.noBio')}
          </AppText>
        </View>
        <AppText variant="heading" color="textMuted">
          ›
        </AppText>
      </Card>
    </Pressable>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    appName: {
      flex: 1,
    },
    welcome: {
      gap: theme.spacing.xs,
    },
    list: {
      gap: theme.spacing.md,
    },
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
    centered: {
      alignSelf: 'center',
    },
  });
```

### `src/features/host-directory/ui/HostDirectoryScreen.test.tsx`

```tsx
import { fireEvent, screen } from '@testing-library/react-native';

import { AppError } from '@/core/errors/AppError';
import { createFakeServices, type FakeServices, makeProfile } from '@/test-utils/fakeServices';
import { renderWithProviders } from '@/test-utils/renderWithProviders';
import type { LanguagePreference } from '@/shared/i18n';

import { HostDirectoryScreen, type HostDirectoryScreenProps } from './HostDirectoryScreen';

/** A „szerveren” két aktív host, egy letiltott és az admin (ő is host). */
const HOSTS = [
  makeProfile({
    id: 'host-1',
    role: 'host',
    displayName: 'Napsugár',
    bio: 'Szívesen meghallgatlak, ha nehéz napod volt.',
  }),
  makeProfile({ id: 'host-2', role: 'host', displayName: 'Bátor Fenyő' }),
  makeProfile({ id: 'host-3', role: 'host', displayName: 'Letiltott Lili', isActive: false }),
  makeProfile({ id: 'admin-1', role: 'admin', displayName: 'Hajnal' }),
];

/** Egy anonim felhasználó (Csendes Bagoly) a hostlistával. */
function renderDirectory({
  services = createFakeServices({ signedInAs: makeProfile(), otherProfiles: HOSTS }),
  language,
  ...props
}: Partial<HostDirectoryScreenProps> & {
  services?: FakeServices;
  language?: LanguagePreference;
} = {}) {
  return renderWithProviders(
    <HostDirectoryScreen
      onOpenHost={jest.fn()}
      onOpenSettings={jest.fn()}
      onOpenDesignSystem={jest.fn()}
      {...props}
    />,
    { services, language },
  );
}

describe('HostDirectoryScreen', () => {
  it('a nevén köszönti a felhasználót, és megmutatja az alkalmazás nevét és szlogenjét', async () => {
    await renderDirectory();

    expect(await screen.findByText('Szia, Csendes Bagoly!')).toBeTruthy();
    expect(screen.getByText('Aura')).toBeTruthy();
    expect(screen.getByText('Itt mindig meghallgatnak.')).toBeTruthy();
  });

  it('az aktív hostokat (és az admint) név szerint mutatja, a letiltottat nem', async () => {
    await renderDirectory();

    const names = (await screen.findAllByRole('button', { name: /Napsugár|Bátor|Hajnal|Lili/ }))
      // A gomb neve a host neve
      .map((button) => button.props.accessibilityLabel as string);
    expect(names).toEqual(['Bátor Fenyő', 'Hajnal', 'Napsugár']);
  });

  it('a bemutatkozás elejét is mutatja, és jelzi, ha még nincs', async () => {
    await renderDirectory();

    expect(await screen.findByText('Szívesen meghallgatlak, ha nehéz napod volt.')).toBeTruthy();
    expect(screen.getAllByText('Még nem írt bemutatkozást.')).toHaveLength(2);
  });

  it('egy hostra koppintva megnyitja a profilját', async () => {
    const onOpenHost = jest.fn();
    await renderDirectory({ onOpenHost });

    await fireEvent.press(await screen.findByRole('button', { name: 'Napsugár' }));

    expect(onOpenHost).toHaveBeenCalledWith('host-1');
  });

  it('ha még nincs host, ezt megírja', async () => {
    await renderDirectory({ services: createFakeServices({ signedInAs: makeProfile() }) });

    expect(
      await screen.findByText('Most még nincs elérhető host. Nézz vissza később!'),
    ).toBeTruthy();
  });

  it('hálózati hibánál megírja, és újrapróbálható', async () => {
    const services = createFakeServices({ signedInAs: makeProfile(), otherProfiles: HOSTS });
    services.hostDirectory.listHosts.mockRejectedValueOnce(new AppError('NETWORK', 'offline'));
    await renderDirectory({ services });

    expect(await screen.findByText(/Nem érjük el a szervert/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Újrapróbálás' }));

    expect(await screen.findByRole('button', { name: 'Napsugár' })).toBeTruthy();
  });

  it('a Beállítások gomb a beállításokat nyitja meg', async () => {
    const onOpenSettings = jest.fn();
    await renderDirectory({ onOpenSettings });

    await fireEvent.press(screen.getByRole('button', { name: 'Beállítások' }));

    expect(onOpenSettings).toHaveBeenCalledTimes(1);
  });

  it('angol nyelven angolul jelenik meg', async () => {
    await renderDirectory({ language: 'en' });

    expect(await screen.findByText('Hi, Csendes Bagoly!')).toBeTruthy();
    expect(screen.getByText('Someone here always listens.')).toBeTruthy();
  });
});
```

### `src/features/host-directory/ui/HostProfileScreen.tsx`

```tsx
import { StyleSheet, View } from 'react-native';

import { AppError } from '@/core/errors/AppError';
import { useStartConversation } from '@/features/chat/application/conversationQueries';
import { errorMessage, type TFunction, useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Avatar, Button, LoadState, Screen } from '@/shared/ui';

import { useHostProfile } from '../application/hostDirectoryQueries';

export type HostProfileScreenProps = {
  hostId: string;
  /** A beszélgetés létrejött (vagy már megvolt): meg kell nyitni */
  onConversationStarted: (conversationId: string) => void;
};

/**
 * Egy host profilja: neve, bemutatkozása, és az „Üzenet küldése” gomb. A gomb beszélgetést
 * indít vele, vagy ha már van, azt nyitja meg (a szerver nem hoz létre másodikat).
 */
export function HostProfileScreen({ hostId, onConversationStarted }: HostProfileScreenProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const host = useHostProfile(hostId);
  const startConversation = useStartConversation();

  if (host.data === undefined) {
    return (
      <Screen edges={['bottom', 'left', 'right']}>
        <LoadState error={host.error} onRetry={host.refetch} retrying={host.isFetching} />
      </Screen>
    );
  }

  if (host.data === null) {
    return (
      <Screen edges={['bottom', 'left', 'right']} style={styles.centered}>
        <AppText color="textSecondary" align="center">
          {t('hostDirectory.unavailable')}
        </AppText>
      </Screen>
    );
  }

  const { displayName, bio } = host.data;

  return (
    // Fölül nem kell biztonsági sáv: a fejléc (a „vissza” nyíllal) már helyet hagy
    <Screen scroll edges={['bottom', 'left', 'right']}>
      <View style={styles.identity}>
        <Avatar name={displayName} size="lg" />
        <AppText variant="title" align="center">
          {displayName}
        </AppText>
      </View>

      <AppText color={bio ? 'text' : 'textMuted'}>{bio ?? t('hostDirectory.noBio')}</AppText>

      {startConversation.error ? (
        <AppText color="danger" accessibilityRole="alert">
          {startErrorMessage(t, startConversation.error)}
        </AppText>
      ) : null}

      <Button
        title={t('hostDirectory.sendMessage')}
        size="lg"
        fullWidth
        loading={startConversation.isPending}
        onPress={() =>
          startConversation.mutate(hostId, { onSuccess: (id) => onConversationStarted(id) })
        }
      />
      <AppText variant="caption" color="textSecondary" align="center">
        {t('hostDirectory.privacy')}
      </AppText>
    </Screen>
  );
}

/** A beszélgetés indításának hibája: ha a host közben elérhetetlen lett, azt külön megírjuk. */
function startErrorMessage(t: TFunction, error: unknown): string {
  if (error instanceof AppError && error.code === 'NOT_FOUND') {
    return t('hostDirectory.unavailable');
  }
  return errorMessage(t, error);
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    identity: {
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    centered: {
      justifyContent: 'center',
    },
  });
```

### `src/features/host-directory/ui/HostProfileScreen.test.tsx`

```tsx
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { AppError } from '@/core/errors/AppError';
import { createFakeServices, type FakeServices, makeProfile } from '@/test-utils/fakeServices';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { HostProfileScreen } from './HostProfileScreen';

const NAPSUGAR = makeProfile({
  id: 'host-1',
  role: 'host',
  displayName: 'Napsugár',
  bio: 'Szívesen meghallgatlak, ha nehéz napod volt.',
});

/** Egy anonim felhasználó (Csendes Bagoly) és Napsugár, a host. */
function createServices(hosts = [NAPSUGAR]) {
  return createFakeServices({ signedInAs: makeProfile(), otherProfiles: hosts });
}

function renderProfile(
  services: FakeServices,
  hostId = 'host-1',
  onConversationStarted = jest.fn(),
) {
  return renderWithProviders(
    <HostProfileScreen hostId={hostId} onConversationStarted={onConversationStarted} />,
    { services },
  );
}

describe('HostProfileScreen', () => {
  it('megmutatja a host nevét és bemutatkozását', async () => {
    await renderProfile(createServices());

    expect(await screen.findByText('Napsugár')).toBeTruthy();
    expect(screen.getByText('Szívesen meghallgatlak, ha nehéz napod volt.')).toBeTruthy();
    expect(screen.getByText('A beszélgetéseteket az appban csak ti ketten látjátok.')).toBeTruthy();
  });

  it('jelzi, ha a host még nem írt bemutatkozást', async () => {
    await renderProfile(createServices([{ ...NAPSUGAR, bio: null }]));

    expect(await screen.findByText('Még nem írt bemutatkozást.')).toBeTruthy();
  });

  it('az „Üzenet küldése” beszélgetést indít, és megnyitja', async () => {
    const services = createServices();
    const onConversationStarted = jest.fn();
    await renderProfile(services, 'host-1', onConversationStarted);

    await fireEvent.press(await screen.findByRole('button', { name: 'Üzenet küldése' }));

    await waitFor(() => {
      expect(onConversationStarted).toHaveBeenCalledWith('conversation-1');
    });
    expect(services.conversations.startDirect).toHaveBeenCalledWith('host-1');
  });

  it('másodszorra ugyanazt a beszélgetést nyitja meg (nem indít újat)', async () => {
    const services = createServices();
    const onConversationStarted = jest.fn();
    await renderProfile(services, 'host-1', onConversationStarted);
    const button = await screen.findByRole('button', { name: 'Üzenet küldése' });

    await fireEvent.press(button);
    await waitFor(() => {
      expect(onConversationStarted).toHaveBeenCalledTimes(1);
    });
    await fireEvent.press(button);
    await waitFor(() => {
      expect(onConversationStarted).toHaveBeenCalledTimes(2);
    });

    expect(onConversationStarted).toHaveBeenNthCalledWith(2, 'conversation-1');
  });

  it('a letiltott (vagy nem létező) hostnál megírja, hogy nem érhető el, és nincs gomb', async () => {
    await renderProfile(createServices([{ ...NAPSUGAR, isActive: false }]));

    expect(await screen.findByText('Ez a host most nem érhető el.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Üzenet küldése' })).toBeNull();
  });

  it('ha a hostot közben letiltották, a gomb megnyomása után ezt írja ki', async () => {
    const services = createServices();
    services.conversations.startDirect.mockRejectedValueOnce(
      new AppError('NOT_FOUND', 'host_not_found'),
    );
    const onConversationStarted = jest.fn();
    await renderProfile(services, 'host-1', onConversationStarted);

    await fireEvent.press(await screen.findByRole('button', { name: 'Üzenet küldése' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Ez a host most nem érhető el.');
    expect(onConversationStarted).not.toHaveBeenCalled();
  });

  it('hálózati hibánál az általános üzenetet írja ki', async () => {
    const services = createServices();
    services.conversations.startDirect.mockRejectedValueOnce(new AppError('NETWORK', 'offline'));
    await renderProfile(services);

    await fireEvent.press(await screen.findByRole('button', { name: 'Üzenet küldése' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/Nem érjük el a szervert/);
  });
});
```

### `src/features/chat/ui/ConversationScreen.tsx`

```tsx
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Avatar, LoadState, Screen } from '@/shared/ui';

import { useConversation } from '../application/conversationQueries';

export type ConversationScreenProps = {
  conversationId: string;
};

/**
 * Egy beszélgetés. Egyelőre csak azt mutatja, kivel beszélgetsz: az üzenetek a 11. feladatban
 * kerülnek ide (chat-core).
 */
export function ConversationScreen({ conversationId }: ConversationScreenProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const { conversation, partner } = useConversation(conversationId);

  if (conversation.data === undefined) {
    return (
      <Screen edges={['bottom', 'left', 'right']}>
        <LoadState
          error={conversation.error}
          onRetry={conversation.refetch}
          retrying={conversation.isFetching}
        />
      </Screen>
    );
  }

  if (conversation.data === null) {
    return (
      <Screen edges={['bottom', 'left', 'right']} style={styles.centered}>
        <AppText color="textSecondary" align="center">
          {t('chat.unavailable')}
        </AppText>
      </Screen>
    );
  }

  // A név addig üres, amíg a beszélgetőtárs profilja meg nem jön
  const partnerName = partner.data?.displayName ?? '';

  return (
    // Fölül nem kell biztonsági sáv: a fejléc (a „vissza” nyíllal) már helyet hagy
    <Screen edges={['bottom', 'left', 'right']} style={styles.centered}>
      <View style={styles.identity}>
        {partnerName ? <Avatar name={partnerName} size="lg" /> : null}
        <AppText variant="title" align="center">
          {partnerName}
        </AppText>
      </View>
      <AppText color="textSecondary" align="center">
        {t('chat.comingSoon')}
      </AppText>
    </Screen>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    centered: {
      justifyContent: 'center',
    },
    identity: {
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
  });
```

### `src/features/chat/ui/ConversationScreen.test.tsx`

```tsx
import { screen } from '@testing-library/react-native';

import type { Conversation } from '@/features/chat/domain/Conversation';
import { createFakeServices, makeProfile } from '@/test-utils/fakeServices';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { ConversationScreen } from './ConversationScreen';

const BAGOLY = makeProfile({ id: 'user-1', displayName: 'Csendes Bagoly' });
const NAPSUGAR = makeProfile({ id: 'host-1', role: 'host', displayName: 'Napsugár' });

/** Csendes Bagoly és Napsugár beszélgetése. */
const CONVERSATION: Conversation = {
  id: 'conversation-1',
  type: 'direct',
  hostId: 'host-1',
  anonymousId: 'user-1',
  createdAt: '2026-12-06T15:00:00Z',
};

describe('ConversationScreen', () => {
  it('az anonim felhasználó a host nevét látja', async () => {
    const services = createFakeServices({
      signedInAs: BAGOLY,
      otherProfiles: [NAPSUGAR],
      conversations: [CONVERSATION],
    });
    await renderWithProviders(<ConversationScreen conversationId="conversation-1" />, {
      services,
    });

    expect(await screen.findByText('Napsugár')).toBeTruthy();
    expect(
      screen.getByText('Itt fogtok beszélgetni. Az üzenetküldés hamarosan érkezik.'),
    ).toBeTruthy();
  });

  it('a host (2FA-val) annak a nevét látja, aki írt neki', async () => {
    const services = createFakeServices({
      signedInAs: NAPSUGAR,
      aal: 'aal2',
      otherProfiles: [BAGOLY],
      conversations: [CONVERSATION],
    });
    await renderWithProviders(<ConversationScreen conversationId="conversation-1" />, {
      services,
    });

    expect(await screen.findByText('Csendes Bagoly')).toBeTruthy();
  });

  it('más beszélgetését nem nyithatja meg (pl. egy mélylinkből)', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ id: 'user-2', displayName: 'Bátor Fenyő' }),
      otherProfiles: [BAGOLY, NAPSUGAR],
      conversations: [CONVERSATION],
    });
    await renderWithProviders(<ConversationScreen conversationId="conversation-1" />, {
      services,
    });

    expect(await screen.findByText('Ez a beszélgetés nem érhető el.')).toBeTruthy();
    expect(screen.queryByText('Napsugár')).toBeNull();
  });
});
```

### `src/features/profile/ui/EditBioScreen.tsx`

```tsx
import { useState } from 'react';

import { errorMessage, useTranslation } from '@/shared/i18n';
import { AppText, Button, Screen, TextField } from '@/shared/ui';

import { useMyProfile, useUpdateBio } from '../application/profileQueries';
import { BIO_MAX_LENGTH, bioLength, normalizeBio } from '../domain/bio';

export type EditBioScreenProps = {
  /** Sikeres mentés után hívódik (az útvonal ilyenkor visszalép) */
  onDone: () => void;
};

/**
 * A munkatárs bemutatkozása (munkatársi kezdőképernyő → Bemutatkozásom). Ezt látják róla az
 * anonim felhasználók a hostlistában.
 */
export function EditBioScreen({ onDone }: EditBioScreenProps) {
  const { data: profile } = useMyProfile();

  if (!profile) {
    // Ide csak bejelentkezett munkatárs juthat (lásd AppNavigator), ez csak a betöltés pillanata
    return null;
  }

  return <BioForm initialBio={profile.bio ?? ''} onDone={onDone} />;
}

type BioFormProps = {
  initialBio: string;
  onDone: () => void;
};

function BioForm({ initialBio, onDone }: BioFormProps) {
  const { t } = useTranslation();
  const [text, setText] = useState(initialBio);
  const updateBio = useUpdateBio();

  const bio = normalizeBio(text);
  const length = bioLength(bio);
  const tooLong = length > BIO_MAX_LENGTH;

  return (
    <Screen scroll edges={['bottom', 'left', 'right']}>
      <AppText color="textSecondary">{t('profile.bio.intro')}</AppText>
      <TextField
        label={t('profile.bio.label')}
        value={text}
        onChangeText={setText}
        placeholder={t('profile.bio.placeholder')}
        multiline
        numberOfLines={5}
        textAlignVertical="top"
        error={tooLong ? t('profile.bio.tooLong', { max: BIO_MAX_LENGTH }) : undefined}
        helperText={t('profile.bio.counter', { length, max: BIO_MAX_LENGTH })}
      />

      {updateBio.error ? (
        <AppText color="danger" accessibilityRole="alert">
          {errorMessage(t, updateBio.error)}
        </AppText>
      ) : null}

      <Button
        title={t('profile.bio.save')}
        size="lg"
        fullWidth
        disabled={tooLong}
        loading={updateBio.isPending}
        onPress={() => updateBio.mutate(bio, { onSuccess: onDone })}
      />
    </Screen>
  );
}
```

### `src/features/profile/ui/EditBioScreen.test.tsx`

```tsx
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { AppError } from '@/core/errors/AppError';
import { createFakeServices, makeProfile } from '@/test-utils/fakeServices';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { EditBioScreen } from './EditBioScreen';

/** Napsugár, a host, 2FA-val, és a mostani bemutatkozása. */
function createServices() {
  return createFakeServices({
    signedInAs: makeProfile({
      id: 'host-1',
      role: 'host',
      displayName: 'Napsugár',
      bio: 'Szívesen meghallgatlak.',
    }),
    aal: 'aal2',
  });
}

describe('EditBioScreen', () => {
  it('a mostani bemutatkozással indul, és mutatja a hosszát', async () => {
    await renderWithProviders(<EditBioScreen onDone={jest.fn()} />, {
      services: createServices(),
    });

    expect(await screen.findByDisplayValue('Szívesen meghallgatlak.')).toBeTruthy();
    expect(screen.getByText('23/300')).toBeTruthy();
  });

  it('a mentés a szélein levágott szöveget küldi el, utána visszalép', async () => {
    const services = createServices();
    const onDone = jest.fn();
    await renderWithProviders(<EditBioScreen onDone={onDone} />, { services });

    await fireEvent.changeText(
      await screen.findByLabelText('Bemutatkozás'),
      '  Szia! Napsugár vagyok.\nSzívesen meghallgatlak.  ',
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Mentés' }));

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledTimes(1);
    });
    expect(services.profiles.updateBio).toHaveBeenCalledWith(
      'Szia! Napsugár vagyok.\nSzívesen meghallgatlak.',
    );
  });

  it('300 karakternél hosszabbat nem enged menteni', async () => {
    const services = createServices();
    await renderWithProviders(<EditBioScreen onDone={jest.fn()} />, { services });

    await fireEvent.changeText(await screen.findByLabelText('Bemutatkozás'), 'a'.repeat(301));

    expect(screen.getByText('Legfeljebb 300 karakter lehet.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Mentés' })).toBeDisabled();
  });

  it('ha a szerver elutasítja, megírja, és nem lép vissza', async () => {
    const services = createServices();
    services.profiles.updateBio.mockRejectedValueOnce(new AppError('FORBIDDEN', 'forbidden'));
    const onDone = jest.fn();
    await renderWithProviders(<EditBioScreen onDone={onDone} />, { services });

    await fireEvent.press(await screen.findByRole('button', { name: 'Mentés' }));

    expect(await screen.findByText('Ehhez nincs jogosultságod.')).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
  });
});
```

### `src/app/index.tsx`

```tsx
import { useRouter } from 'expo-router';

import { HostDirectoryScreen } from '@/features/host-directory/ui/HostDirectoryScreen';

/**
 * Útvonal: aura://
 * Az anonim felhasználó kezdőképernyője: a hostlista (lásd AppNavigator).
 */
export default function HomeRoute() {
  const router = useRouter();
  return (
    <HostDirectoryScreen
      onOpenHost={(id) => router.push({ pathname: '/hosts/[id]', params: { id } })}
      onOpenSettings={() => router.push('/settings')}
      onOpenDesignSystem={() => router.push('/design-system')}
    />
  );
}
```

### `src/app/hosts/[id].tsx`

```tsx
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { HostProfileScreen } from '@/features/host-directory/ui/HostProfileScreen';

/**
 * Útvonal: aura://hosts/<a host azonosítója>
 * Egy host profilja (csak anonim felhasználónak, lásd AppNavigator).
 */
export default function HostProfileRoute() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <>
      {/* Fejléc a „vissza” nyíllal, cím nélkül: a host neve a képernyőn nagyban látszik */}
      <Stack.Screen options={{ headerShown: true, title: '' }} />
      <HostProfileScreen
        hostId={id}
        // A beszélgetés a profil HELYÉRE kerül: onnan visszalépve a hostlista jön
        onConversationStarted={(conversationId) =>
          router.replace({ pathname: '/chat/[id]', params: { id: conversationId } })
        }
      />
    </>
  );
}
```

### `src/app/chat/[id].tsx`

```tsx
import { Stack, useLocalSearchParams } from 'expo-router';

import { ConversationScreen } from '@/features/chat/ui/ConversationScreen';

/**
 * Útvonal: aura://chat/<a beszélgetés azonosítója>
 * Egy beszélgetés. Hogy ki láthatja, azt a szerver dönti el: csak a tagjai.
 */
export default function ConversationRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: '' }} />
      <ConversationScreen conversationId={id} />
    </>
  );
}
```

### `src/app/staff/bio.tsx`

```tsx
import { Stack, useRouter } from 'expo-router';

import { EditBioScreen } from '@/features/profile/ui/EditBioScreen';
import { useTranslation } from '@/shared/i18n';

/**
 * Útvonal: aura://staff/bio
 * A munkatárs bemutatkozása (csak 2FA után, lásd AppNavigator). Mentés után visszalép.
 */
export default function EditBioRoute() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: t('profile.bio.title') }} />
      <EditBioScreen onDone={() => router.back()} />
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
  return (
    <StaffHomeScreen
      onOpenSettings={() => router.push('/settings')}
      onOpenDashboard={() => router.push('/staff/admin')}
      onEditBio={() => router.push('/staff/bio')}
    />
  );
}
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
  /** A bemutatkozás szerkesztése (ezt látják az anonim felhasználók a hostlistában) */
  onEditBio: () => void;
};

/**
 * A munkatársak (host, admin) kezdőképernyője 2FA után. Ideiglenes: a 11. feladatban a
 * beszélgetések listája kerül ide. Innen szerkeszthető a bemutatkozás, az adminnak itt van az
 * admin dashboard gombja is.
 *
 * Innen (és a 2FA képernyőről) lehet kijelentkezni. A Beállításokban szándékosan nincs ilyen
 * gomb: onnan kijelentkezve nem lenne „vissza” a kezdőképernyőre.
 */
export function StaffHomeScreen({
  onOpenSettings,
  onOpenDashboard,
  onEditBio,
}: StaffHomeScreenProps) {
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
        <Button title={t('staff.home.editBio')} variant="secondary" onPress={onEditBio} />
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

import { createFakeServices, type FakeServices, makeProfile } from '@/test-utils/fakeServices';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { StaffHomeScreen, type StaffHomeScreenProps } from './StaffHomeScreen';

/** A munkatársi kezdőképernyő; a gombok „kém” függvényeket kapnak (a teszt felülírhatja). */
function renderStaffHome(services: FakeServices, props: Partial<StaffHomeScreenProps> = {}) {
  return renderWithProviders(
    <StaffHomeScreen
      onOpenSettings={jest.fn()}
      onOpenDashboard={jest.fn()}
      onEditBio={jest.fn()}
      {...props}
    />,
    { services },
  );
}

describe('StaffHomeScreen', () => {
  it('a nevén köszönti a munkatársat, és mutatja a szerepkörét', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ id: 'admin-1', role: 'admin', displayName: 'Hajnal' }),
      aal: 'aal2',
    });
    await renderStaffHome(services);

    expect(await screen.findByText('Szia, Hajnal!')).toBeTruthy();
    expect(screen.getByText('Munkatársként vagy bejelentkezve (admin).')).toBeTruthy();
  });

  it('az adminnak megmutatja az admin dashboard gombját', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ id: 'admin-1', role: 'admin', displayName: 'Hajnal' }),
      aal: 'aal2',
    });
    const onOpenDashboard = jest.fn();
    await renderStaffHome(services, { onOpenDashboard });

    await fireEvent.press(await screen.findByRole('button', { name: 'Admin dashboard' }));

    expect(onOpenDashboard).toHaveBeenCalledTimes(1);
  });

  it('a Bemutatkozásom gomb megnyitja a bemutatkozás szerkesztését', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ id: 'host-1', role: 'host', displayName: 'Napsugár' }),
      aal: 'aal2',
    });
    const onEditBio = jest.fn();
    await renderStaffHome(services, { onEditBio });

    await fireEvent.press(await screen.findByRole('button', { name: 'Bemutatkozásom' }));

    expect(onEditBio).toHaveBeenCalledTimes(1);
  });

  it('a Beállítások gomb megnyitja a beállításokat, a Kijelentkezés kiléptet', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ id: 'host-1', role: 'host', displayName: null }),
      aal: 'aal2',
    });
    const onOpenSettings = jest.fn();
    await renderStaffHome(services, { onOpenSettings });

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

      {/* Anonim, névvel: a hostlista és a hostok profilja */}
      <Stack.Protected guard={isAnonymousReady} redirectTo={home}>
        <Stack.Screen name="index" />
        <Stack.Screen name="hosts/[id]" />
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
        <Stack.Screen name="staff/bio" />
      </Stack.Protected>

      {/* Az admin dashboard: a teljes staff/admin mappa (saját navigációval, lásd AdminNavigator) */}
      <Stack.Protected guard={isAdmin} redirectTo={home}>
        <Stack.Screen name="staff/admin" />
      </Stack.Protected>

      {/* Mindenki, aki már bent van (anonim névvel, vagy munkatárs 2FA-val). A beszélgetést a
          szerver csak a tagjainak adja ki (a hostok a 11. feladattól innen válaszolnak). */}
      <Stack.Protected guard={isAnonymousReady || gate.status === 'staff'} redirectTo={home}>
        <Stack.Screen name="chat/[id]" />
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
import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter, screen, testRouter } from 'expo-router/testing-library';
import { Text } from 'react-native';

import ConversationRoute from '@/app/chat/[id]';
import HostProfileRoute from '@/app/hosts/[id]';
import HomeRoute from '@/app/index';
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
  'hosts/[id]': page('hostprofil'),
  'chat/[id]': page('beszélgetés'),
  onboarding: page('onboarding'),
  'design-system': page('design system'),
  'settings/index': page('beállítások'),
  'settings/display-name': page('névváltoztatás'),
  'staff/login': page('munkatárs belépés'),
  'staff/two-factor': page('2FA'),
  'staff/index': page('munkatársi kezdőképernyő'),
  'staff/bio': page('bemutatkozás'),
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

    // A bemutatkozás szerkesztése is munkatársi képernyő
    await act(() => router.push('/staff/bio'));
    await expectScreen('/', 'kezdőképernyő');
  });

  it('anonim felhasználó: a hostprofil és a beszélgetés megnyílik', async () => {
    await startApp(createFakeServices({ signedInAs: makeProfile() }));
    await expectScreen('/', 'kezdőképernyő');

    await act(() => router.push('/hosts/host-1'));
    await expectScreen('/hosts/host-1', 'hostprofil');

    await act(() => router.push('/chat/conversation-1'));
    await expectScreen('/chat/conversation-1', 'beszélgetés');
  });

  it('munkatárs 2FA-val: a bemutatkozását szerkesztheti, a hostprofilt nem nyithatja meg', async () => {
    const services = createFakeServices({ signedInAs: makeProfile({ role: 'host' }), aal: 'aal2' });
    await startApp(services);
    await expectScreen('/staff', 'munkatársi kezdőképernyő');

    await act(() => router.push('/staff/bio'));
    await expectScreen('/staff/bio', 'bemutatkozás');

    // A hostlista az anonim felhasználóké
    await act(() => router.push('/hosts/host-1'));
    await expectScreen('/staff', 'munkatársi kezdőképernyő');
  });

  it('a teljes út: hostlista → hostprofil → beszélgetés, vissza a hostlistára', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile(),
      otherProfiles: [makeProfile({ id: 'host-1', role: 'host', displayName: 'Napsugár' })],
    });
    // Itt a valódi útvonalak kellenek: azt nézzük, hogy jó címre lépnek-e tovább
    await renderRouter(
      {
        ...routes,
        index: HomeRoute,
        'hosts/[id]': HostProfileRoute,
        'chat/[id]': ConversationRoute,
      },
      { initialUrl: '/', wrapper: createTestProviders({ services }) },
    );

    await fireEvent.press(await screen.findByRole('button', { name: 'Napsugár' }));
    await waitFor(() => {
      expect(screen).toHavePathname('/hosts/host-1');
    });
    await fireEvent.press(await screen.findByRole('button', { name: 'Üzenet küldése' }));

    await waitFor(() => {
      expect(screen).toHavePathname('/chat/conversation-1');
    });
    expect(
      await screen.findByText('Itt fogtok beszélgetni. Az üzenetküldés hamarosan érkezik.'),
    ).toBeTruthy();

    // A beszélgetés a profil helyére került: visszalépve a hostlista jön
    await act(() => router.back());
    await waitFor(() => {
      expect(screen).toHavePathname('/');
    });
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

    // A hostlistához és a beszélgetésekhez karbantartás alatt nem fér hozzá
    await act(() => router.push('/hosts/host-1'));
    await expectScreen('/maintenance', 'karbantartás');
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
egymásra (pl. `host-directory → chat → profile → auth`, visszafelé soha). A `navigation`
mindenkire építhet, rá viszont senki.

**Új szekció az admin dashboardon (Registry minta):** a feature a saját szekcióját egy
`DashboardSection` leírással adja (pl. `app-settings/ui/appSettingsSection.ts`), a képernyője
a `src/app/staff/admin/` mappába kerül (az egész mappát az `AppNavigator` egyben védi: csak
admin, 2FA-val), és a szekció egy sorral bekerül a `src/app/staff/admin/index.tsx` listájába.
A dashboard képernyője ehhez nem változik.

| Feature           | Tartalom                                                                                 | Feladat          |
| ----------------- | ---------------------------------------------------------------------------------------- | ---------------- |
| `design-showcase` | Fejlesztői nézet az alap komponensekről                                                  | 2.               |
| `settings`        | Beállítások képernyő, a rejtett belépés (7 koppintás a verziószámra)                     | 4., 7., 8.       |
| `auth`            | Bejelentkezés, munkamenet (`SessionProvider`, `useSession`), 2FA (`TwoFactorService`)    | 7., 8.           |
| `profile`         | Profil, felhasználónév, véletlen álnév, névváltoztatás, a munkatárs bemutatkozása        | 7., 9b., 10.     |
| `onboarding`      | Első indítás: névválasztás, hibaképernyő                                                 | 7.               |
| `staff`           | Munkatársi belépés, a 2FA beállítása és kódja, munkatársi kezdőképernyő, kijelentkezés   | 8., 9., 9b., 10. |
| `navigation`      | Ki mit láthat: a „kapuőr” (`useAppGate`), a navigáció (`AppNavigator`, `AdminNavigator`) | 7., 8., 9.       |
| `admin`           | Admin dashboard: a szekciók listája (`DashboardSection`), Áttekintés, Napló              | 9., 9b.          |
| `app-settings`    | Az app beállításai (`useAppSettings`), karbantartási mód és képernyő                     | 9.               |
| `host-management` | Admin dashboard „Hostok”: lista, új host, letiltás, a 2FA visszaállítása                 | 9b.              |
| `host-directory`  | Hostlista (az anonim felhasználó kezdőképernyője), hostprofil                            | 10.              |
| `chat`            | Beszélgetések: indítás egy hosttal, a beszélgetés képernyője (üzenetek: 11.)             | 10.              |
```

### `supabase/README.md`

```markdown
# supabase

A backend „forráskódja”: az adatbázis szerkezete, a jogosultsági tesztek és az Edge Function-ök.

- `config.jsonc` – a helyi Supabase beállításai – 5. feladat (anonim belépés: 7., 2FA, jelszószabály, regisztrációs hook: 8., Edge Function-ök: 9b. feladat)
- `migrations/` – az adatbázis szerkezete, időrendben (SQL) – 6. feladattól
- `tests/database/` – pgTAP tesztek: ki mit láthat és módosíthat – 6. feladattól
  - `00_security_baseline` – minden táblára és függvényre érvényes alapszabályok
  - `07_conversations` – ki indíthat beszélgetést, és ki melyiket látja (10. feladat)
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

## Beszélgetések

Egy beszélgetéshez (és a 11. feladattól az üzeneteihez) csak a tagjai férnek hozzá
(`conversation_members`), és közülük is csak az aktív felhasználó: a munkatárs csak 2FA-val.
Ezt a `private.is_active_user()` ellenőrzi, minden beszélgetéses szabály ezzel kezdődik. Az
admin sem kivétel: mások beszélgetéseit ő sem látja.

Beszélgetést csak a `start_direct_conversation()` függvény hoz létre (az app közvetlenül nem
írhat a táblába). Egy anonim felhasználó és egy host között csak egy lehet: ezt az egyedi index
(`conversations_direct_pair`) garantálja, a második hívás a meglévőt adja vissza.

> ⚠️ A Studio SQL-szerkesztője és a Table Editor az RLS-t megkerüli: ott minden beszélgetés
> látszik. Valódi adattal ezért csak az nyúljon hozzá, akinek ez a dolga.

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
   `(select private.is_admin()) and (select private.has_aal2())`. A beszélgetésekhez (és
   mindenhez, amit a host is lát): `(select private.is_active_user())` – aktív felhasználó,
   munkatársként 2FA-val (aal2), így a letiltott és a 2FA nélküli munkatárs semmihez nem fér hozzá.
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

- [ ] `npm run validate` zöld: **62 tesztfájl, 374 teszt**.
- [ ] `npm run functions:check`: **`ok | 10 passed`**.
- [ ] `npx supabase test db`: **`Files=8, Tests=135`**, **`Result: PASS`**.
- [ ] `npx supabase issues --severity warning`: `"issues":[]`.
- [ ] A VS Code mentéskor a Prettierrel formázza a `.ts` fájlokat (pl. egy idézőjel `'` marad, nem lesz `"`).
- [ ] A munkatársi kezdőképernyőn a **Bemutatkozásom** gombbal a bemutatkozás menthető.
- [ ] Anonimként a kezdőképernyő a hostlista: az aktív hostok és az admin, név szerint, a bemutatkozásuk elejével.
- [ ] A hostprofilról az **Üzenet küldése** megnyitja a beszélgetést a host nevével. Visszalépve a hostlista jön.
- [ ] Másodszorra ugyanaz a beszélgetés nyílik meg (a Studióban 1 beszélgetés, 2 tag).
- [ ] A letiltott hostnál: _„Ez a host most nem érhető el.”_
- [ ] A Pull Requestnél mindhárom ellenőrzés zöld, és be van olvasztva.
- [ ] A felhőben mind a hét migráció megvan (`migration list --remote`).

---

## 7. Commit üzenetek összefoglalója

| #   | Commit                                                                 |
| --- | ---------------------------------------------------------------------- |
| 1   | `docs: add task 10 host directory and record conversation decisions`   |
| 2   | `chore: format typescript with prettier in vs code again`              |
| 3   | `feat: add conversations and host introductions to the database`       |
| 4   | `feat: add host directory and conversation services`                   |
| 5   | `feat: add host directory, host profile, conversation and bio screens` |
| 6   | `feat: open the host directory, host profiles and conversations`       |
| 7   | `docs: describe the host directory and conversations`                  |

---

## 8. Gyakori hibák és megoldásuk

| Hiba                                                                                                      | Megoldás                                                                                                                                                                                              |
| --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npx supabase test db`: _„relation "public.conversations" does not exist”_                                | A migráció még nem futott le a helyi adatbázison: `npx supabase db push`, utána újra a teszt                                                                                                          |
| A migráció elbukik: _„there is no unique or exclusion constraint matching the ON CONFLICT specification”_ | A `conversations_direct_pair` index hiányzik, vagy más a feltétele. Másold be újra a teljes migrációt (az indexnek `where type = 'direct'` feltétellel kell szerepelnie)                              |
| `typecheck`: _„Type '"/hosts/[id]"' is not assignable …”_ (és a `/chat/[id]`, `/staff/bio`)               | A típusos útvonalak még régiek: `npx expo start`, várd meg a QR-kódot, **Ctrl+C**, majd újra `npm run typecheck` (6. lépés, 3. pont)                                                                  |
| A `[id].tsx` fájl nem jött létre, vagy rossz néven (pl. `id.tsx`)                                         | A VS Code-ban hozd létre: jobb klikk a `src/app/hosts` mappán → **New File…** → `[id].tsx`. A fájlnévben a szögletes zárójel kötelező                                                                 |
| A hostlista üres a telefonon                                                                              | Nincs aktív, névvel rendelkező host. A Studióban: `select display_name, role, is_active from public.profiles where role <> 'anonymous';`. Ha a host le van tiltva, az admin dashboardon aktiváld újra |
| Minden hostnál: _„Ez a host most nem érhető el.”_                                                         | A host azóta le van tiltva, vagy a `db reset` törölte. Nézd meg a fenti lekérdezéssel                                                                                                                 |
| A bemutatkozás mentésénél: _„Ehhez nincs jogosultságod.”_                                                 | A fiókod le van tiltva, vagy nem munkatárs. A szerver csak aktív munkatárstól, 2FA-val fogad el bemutatkozást                                                                                         |
| Munkatársként belépve eltűnt a telefonról az anonim fiók és a beszélgetése                                | Ez várható (8. feladat): a staff belépés átveszi az anonim fiók helyét. A kipróbálásnál ezért előbb a munkatársi rész jön, utána az anonim (7. lépés)                                                 |
| Egy tesztfájl egyszer hibát ad (pl. _„Exceeded timeout”_), de újrafuttatva zöld                           | A gép épp terhelt volt (fut a Docker és a Metro is). Futtasd újra az `npm test`-et. Ha másodszorra is elbukik, a hibaüzenet megmutatja, melyik teszt és miért                                         |
| `npm run supabase:start`: _„ImagePrepullError … postgrest:v… not found”_                                  | Egy `--remote` parancs a felhő verzióját írta a `supabase/.temp/rest-version` fájlba. Töröld (`Remove-Item supabase/.temp/rest-version`), és indítsd újra                                             |

---

## 9. Mit tanultál?

- **Idempotens művelet egyedi indexszel:** a „hostonként egy beszélgetés” szabályt nem az app, hanem az adatbázis garantálja (`create unique index … where type = 'direct'` és `insert … on conflict do nothing`). Két egyszerre érkező kérés sem hoz létre kettőt.
- **Tagság alapú jogosultság:** a beszélgetéshez csak a tagjai férnek hozzá (`conversation_members`). A 11. feladat üzenetei ugyanerre a szabályra épülnek.
- **Az RLS szabályok egymásra épülhetnek:** a profilok szabálya a beszélgetésekre hivatkozik, és a beszélgetések szabálya ott is érvényes. Így a 2FA nélküli munkatárs a beszélgetőtársait sem látja, külön feltétel nélkül.
- **Adattakarékosság (privacy by design):** az admin sem látja mások beszélgetéseit. Amit nem lát, azt nem is szivároghatja ki.
- **Dinamikus útvonal és `router.replace`:** a `[id].tsx` sok címet szolgál ki, a `replace` pedig úgy nyit meg egy képernyőt, hogy az előzőt eltünteti a visszalépési sorból.
- **Helyőrző adat (`placeholderData`):** a listából már ismert adat azonnal megjelenik, amíg a szerver válaszol.

---

## ➡️ Következő feladat előnézete: 11. `feature/chat-core`

Végre üzenetek! A beszélgetés képernyője (`/chat/<azonosító>`) valódi chat lesz: szöveg és emoji, valós idejű frissítés (Supabase Realtime), régebbi üzenetek lapozva, és olvasottság (ki meddig olvasta). Az anonim felhasználó kezdőképernyőjére a saját beszélgetései kerülnek a hostlista fölé, a munkatársi kezdőképernyőre pedig a host beszélgetései. Az adatbázisba a `messages` tábla jön, ugyanazzal a tagság alapú szabállyal, mint a beszélgetéseké, és az admin Áttekintése megkapja a napi üzenetek számát (csak összesítve).
