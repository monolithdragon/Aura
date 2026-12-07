# Aura – Architektúra és ütemterv

> **Kinek szól?** Neked, aki a feladatokat lépésről lépésre megvalósítod. A dokumentum elmagyarázza, _mit_ építünk, _miért így_, és _hogyan illeszkednek össze_ a részek. Ha egy fogalom ismeretlen, nézd meg a végén a [Szójegyzéket](#szójegyzék).
>
> **Hogyan használd?** Ez a „térkép”. A konkrét teendők a [`docs/tasks/`](./tasks/) mappában vannak, feladatonként egy fájlban (`01-project-setup.md`, `02-...`). Mindig csak a soron következő feladattal foglalkozz.

---

## Tartalom

1. [Mi az Aura?](#1-mi-az-aura)
2. [Szerepkörök és jogosultságok](#2-szerepkörök-és-jogosultságok)
3. [Meghozott döntések](#3-meghozott-döntések)
4. [Rendszeráttekintés](#4-rendszeráttekintés)
5. [Rétegek és mappaszerkezet](#5-rétegek-és-mappaszerkezet)
6. [Tervezési minták](#6-tervezési-minták)
7. [Adatmodell](#7-adatmodell)
8. [Biztonsági modell](#8-biztonsági-modell)
9. [Fordítás](#9-fordítás)
10. [Hang- és videóhívás](#10-hang--és-videóhívás)
11. [Admin dashboard](#11-admin-dashboard)
12. [Ütemterv](#12-ütemterv)
13. [Git munkafolyamat](#13-git-munkafolyamat)
14. [Kockázatok](#14-kockázatok)
15. [Később](#15-később)
16. [Szójegyzék](#szójegyzék)

---

## 1. Mi az Aura?

Az Aura egy **barátságos üzenetküldő alkalmazás baráti és lelki beszélgetésekhez**.

- **Anonim felhasználók** (sokan) bejelentkezés nélkül használják. Csak **hostoknak** írhatnak, egymásnak nem.
- A **hostok** válaszolnak, **csoportokat** hoznak létre, és oda anonim felhasználókat hívhatnak meg. Csatlakozni csak meghívóval **és** hozzáférési kóddal lehet.
- **Egyetlen admin** van. Ő is host, és egy **dashboardon** mindent beállít.
- Az anonim felhasználók **adományozhatnak**. A pénz egy, az admin által megadott **központi számlára** megy.
- Host és anonim között **1:1 hang- és videóhívás** is lehetséges, eltérő nyelv esetén **élő, lefordított felirattal**.
- Az app **ingyenes MI-fordítással** mindenkinek a saját nyelvén mutatja a beszélgetést. Azonos nyelvnél nem fordít.
- Modern, részletgazdag felület, **világos/sötét téma**, választható színek, **több nyelv** (magyar, angol, német).

**Üzenettípusok:** szöveg, emoji, kép, videó.

**Platformok:** Android és iOS. Az admin dashboard később weben is elérhető lesz (30. feladat).

---

## 2. Szerepkörök és jogosultságok

| Művelet                                     |       Anonim       |        Host        |       Admin        |
| ------------------------------------------- | :----------------: | :----------------: | :----------------: |
| Bejelentkezés szükséges                     |         ❌         | ✅ (rejtett + 2FA) | ✅ (rejtett + 2FA) |
| Üzenet hostnak                              |         ✅         |         –          |         –          |
| Üzenet anonimnak (meglévő szálban)          |         ❌         |         ✅         |         ✅         |
| Üzenet másik anonimnak közvetlenül          |         ❌         |         –          |         –          |
| Csoport létrehozása, meghívás               |         ❌         |         ✅         |         ✅         |
| Csatlakozás csoporthoz                      | ✅ (meghívó + kód) |         –          |         –          |
| Hívás indítása                              |  ❌ (csak kérhet)  |         ✅         |         ✅         |
| Adományozás                                 |         ✅         |         –          |         –          |
| Hostok kezelése, adományszámla, beállítások |         ❌         |         ❌         |         ✅         |

> **Fontos:** a táblázat szabályait **az adatbázis kényszeríti ki** (RLS + RPC, lásd [8. fejezet](#8-biztonsági-modell)), nem csak az app felülete. Ha valaki módosított appal próbálkozik, a szerver akkor is elutasítja.

---

## 3. Meghozott döntések

| Terület                         | Döntés                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Miért?                                                                                                                                                                                                         |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Keretrendszer                   | **React Native + Expo SDK 58**, Expo Router, TypeScript (strict)                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Egy kódbázis Androidra és iOS-re. Az útvonalak a `src/app/` mappában vannak (az SDK 58 alapértelmezése szerint)                                                                                                |
| Backend                         | **Supabase**: Postgres, Auth, Realtime, Storage, Edge Functions, pg_cron                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Beépített anonim bejelentkezés, sorszintű jogosultság (RLS), ingyenes induló csomag, nyílt forráskód                                                                                                           |
| Régió                           | **Frankfurt (EU)**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | GDPR                                                                                                                                                                                                           |
| Fordítás                        | **On-device Google ML Kit**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | 0 Ft, offline is megy, és az üzenet nem kerül harmadik félhez                                                                                                                                                  |
| Fordítás kihagyása              | **Azonos nyelvnél nincs fordítás**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Gyorsabb, kíméli az akkumulátort, és nem kell modellt letölteni                                                                                                                                                |
| Host-választás                  | **Hostlista az appban**: ez az anonim felhasználó kezdőképernyője. Benne az aktív hostok, az admin is (ő is host), a letiltott nem. A hostprofilról az **„Üzenet küldése”** beszélgetést indít: **hostonként egyet**, ha már van, azt nyitja meg (az adatbázis egyedi indexe garantálja)                                                                                                                                                                                                                                                      | Az anonim maga választ hostot, és hostonként külön szálon beszélget. Dupla koppintásra sem jön létre két szál                                                                                                  |
| Ki látja a beszélgetést?        | **Csak a két résztvevője.** Az admin sem, a letiltott vagy 2FA nélkül belépett munkatárs pedig egyetlenegyet sem (`private.is_active_user()`). Az admin dashboard csak összesített számokat mutat                                                                                                                                                                                                                                                                                                                                             | A lelki beszélgetés különleges személyes adat. Amit az admin nem lát, azt az ő ellopott fiókjával sem lehet elolvasni. A moderáció (29. feladat) a bejelentett üzenetekkel dolgozik                            |
| Bemutatkozás                    | A munkatárs maga írja (**Bemutatkozásom**, legfeljebb 300 karakter), az anonim felhasználók a hostlistában és a hostprofilon látják                                                                                                                                                                                                                                                                                                                                                                                                           | A host a saját szavaival mutatkozik be: ez segít választani                                                                                                                                                    |
| Anonim név                      | **Véletlen álnév** (🎲 újragenerálható) **vagy saját név**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Barátságos, de anonim                                                                                                                                                                                          |
| Rejtett belépés                 | Beállítások → Névjegy → **7 koppintás a verziószámra**. Ha a telefonon anonim fiók van, a staff belépés átveszi a helyét (az app előtte figyelmeztet)                                                                                                                                                                                                                                                                                                                                                                                         | Az anonim felhasználó nem látja. A rejtés csak kényelmi funkció, a valódi védelmet a jelszó, a 2FA és az RLS adja                                                                                              |
| Staff belépés                   | **E-mail + jelszó + kötelező 2FA** (hitelesítő app, TOTP) **minden** munkatársnak: a hostnak és az adminnak is. Jelszó: legalább 12 karakter, betű és szám. A 2FA előtt a munkatárs csak a 2FA képernyőt látja                                                                                                                                                                                                                                                                                                                                | A hostok lelki beszélgetéseket olvasnak (különleges adat): egy kiszivárgott jelszó önmagában ne adjon hozzáférést. A TOTP ingyenes, és nem kell hozzá SMS                                                      |
| Staff fiókok létrehozása        | **Csak az admin** hozza létre: a hostot az admin dashboardról (**Hostok** → **Új host**, 9b. feladat), az admint a Studióban / Dashboardon („Create new user”). Magától csak **anonim** fiók jöhet létre: a nyilvános e-mailes regisztrációt egy **„Before User Created” Auth hook** tiltja. Az új host kezdő jelszavát az app generálja, és az admin személyesen adja át                                                                                                                                                                     | A regisztráció kikapcsolása az anonim belépést is letiltaná. A hook nélkül bárki nyithatna e-mailes fiókot a nyilvános kulccsal, és megkerülné az anonim belépés korlátját                                     |
| Hostok kezelése                 | Hostlista (e-mail, 2FA állapota), **letiltás** és újraaktiválás, **a 2FA visszaállítása**. Letiltáskor és a 2FA visszaállításakor a host **minden eszközén kijelentkezik**, a letiltott hostot pedig az app be sem engedi. Ezek kis `SECURITY DEFINER` adatbázis-függvények (az `auth` sémát is elérik), pgTAP tesztekkel. Edge Function csak az új fiókhoz kell                                                                                                                                                                              | Egy lépésben (tranzakcióban), naplózva és tesztelve történik. Az ellopott telefon munkamenete is megszűnik: a Supabase saját letiltása (ban) és a 2FA törlése magában ezt nem érné el                          |
| Edge Function-ök                | **Deno + `@supabase/server`** (`withSupabase`): csak bejelentkezett felhasználó hívhatja, és amit a titkos kulccsal tesz, azt előbb az adatbázis engedélyezi **a hívó nevében**. A logika külön fájlban van, Deno tesztekkel, amik a CI-ban is futnak                                                                                                                                                                                                                                                                                         | A titkos kulcs csak a szerveren van, és a jogosultságról egy helyen (az adatbázisban) születik döntés. A Supabase CLI sablonja is ezt használja                                                                |
| Adomány                         | **Egy központi számla**, csak az admin adja meg: külső link (PayPal.me / Revolut / Ko-fi) vagy banki átutalás (IBAN)                                                                                                                                                                                                                                                                                                                                                                                                                          | Egyszerű, nincs fizetési integráció                                                                                                                                                                            |
| Fizetős szolgáltatás            | **Nincs** (a fizetős fogadóórák el lettek vetve)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Kevesebb jogi és adózási teher                                                                                                                                                                                 |
| Admin dashboard                 | **Minden beállítás egy helyen**, csak adminnak, csak 2FA után. A szekciókat a feature-ök adják (Registry minta). Az adatokat admin-függvények (RPC) adják: a hívó jogaival futnak, és mindegyik az elején ellenőrzi, hogy admin hívja-e, 2FA-val (`private.require_admin()`)                                                                                                                                                                                                                                                                  | Átlátható, biztonságos. Egy hibás függvény sem lát többet, mint amit az RLS az adminnak megenged                                                                                                               |
| Karbantartási mód               | Ha az admin bekapcsolja, az **anonim felhasználók** a „Karbantartás” képernyőt látják, a munkatársak nem. Karbantartás alatt az app félpercenként megnézi, véget ért-e. Ha a beállítás nem tölthető be, az app nem akad el                                                                                                                                                                                                                                                                                                                    | Az admin nem zárhatja ki magát. Kényelmi funkció, nem védelem: az adatokat továbbra is az RLS védi                                                                                                             |
| Videóhívás                      | **LiveKit** (ingyenes Cloud csomaggal indul)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Hivatalos Expo plugin, nyílt forráskód (később saját szerverre költöztethető), adatcsatorna a feliratokhoz                                                                                                     |
| Hívás köre                      | **Csak 1:1 host ↔ anonim**. A host indít, az anonim „Hívás kérése” gombbal jelezhet                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Diszkrét, véd a zaklatás ellen, kíméli az ingyenes keretet                                                                                                                                                     |
| Állapotkezelés                  | **TanStack Query** (szerveradat) + **Zustand** (helyi állapot)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Bevált, egyszerű, jól tesztelhető                                                                                                                                                                              |
| Helyi tárolás                   | **expo-sqlite kulcs–érték tár** (szinkron) + Zustand `persist`. A téma és a nyelv csak a telefonon tárolódik, a szerverre nem kerül                                                                                                                                                                                                                                                                                                                                                                                                           | Expo Go-ban is fut, és szinkron, ezért induláskor nem villan fel a rossz téma vagy nyelv. A bejelentkezési munkamenet is ide kerül, de titkosítva (lásd lent). A mentett adatot betöltéskor ellenőrizzük (zod) |
| Munkamenet tárolása             | **Titkosítva:** AES-256-GCM (expo-crypto). A titkosított adat az expo-sqlite tárba, a kulcs a telefon kulcstárába (iOS Keychain / Android Keystore, expo-secure-store) kerül                                                                                                                                                                                                                                                                                                                                                                  | A munkamenettel a beszélgetések is elérhetők, az admin munkamenete pedig az adományszámlát is védi. Expo Go-ban is fut. Az offline üzenetsor (14. feladat) is erre építhet                                     |
| Fejlesztői környezet            | **Helyi Supabase** (Docker Desktop + Supabase CLI, rögzített verzió) a fejlesztéshez és a tesztekhez, mellette egy **felhős fejlesztői projekt** (`aura-dev`, Frankfurt). Az app fejlesztés közben a helyihez kapcsolódik                                                                                                                                                                                                                                                                                                                     | Gyors, ingyenes, és az adatbázis bármikor újraépíthető. A jogosultsági (RLS) teszteket nem az élő adatbázison futtatjuk                                                                                        |
| Supabase kulcsok                | Az appba **csak a nyilvános kulcs** (`sb_publishable_…`) kerül. A titkos kulcs (`sb_secret_…`) csak szerveren lehet: ha az appba másolnád, el sem indul (env ellenőrzés)                                                                                                                                                                                                                                                                                                                                                                      | A régi `anon` és `service_role` kulcsokat a Supabase 2026 végéig kivezeti. A nyilvános kulcs mellett az adatot az RLS védi                                                                                     |
| Táblák API-elérése              | **Új tábla nem érhető el automatikusan** az appból (Data API). Minden táblához kifejezett `GRANT` és RLS szabály kell (6. feladattól)                                                                                                                                                                                                                                                                                                                                                                                                         | Egy elfelejtett szabály így nem nyit ki véletlenül adatot. A helyi és a felhős projekt ugyanígy működik                                                                                                        |
| Adatbázis-változások            | **Verziózott SQL migrációk** (`supabase/migrations/`). Minden feature a saját tábláit a saját feladatában hozza, **pgTAP tesztekkel**, amik a CI-ban is futnak. A 6. feladat a biztonsági alapot rakja le                                                                                                                                                                                                                                                                                                                                     | Kis, ellenőrizhető lépések. A jogosultsági hibát a teszt fogja meg, nem a felhasználó                                                                                                                          |
| Szerepkör forrása               | **`profiles.role`** az adatbázisban (`anonymous` / `host` / `admin`), segédfüggvénnyel (`private.is_admin()`). Nem a felhasználó által írható metaadatban, és nem a tokenben                                                                                                                                                                                                                                                                                                                                                                  | A felhasználó nem tudja átírni, és a letiltás vagy a kinevezés azonnal él: nem kell megvárni a token lejártát                                                                                                  |
| Anonim fiók létrehozása         | **Csak az onboarding végén**, a „Kezdjük” gombra (nem az első indításkor). Új fiók **csak kijelentkezett állapotban** nyílhat: ha van mentett munkamenet, de nem érjük el a szervert, hibaképernyő jön újrapróbálással                                                                                                                                                                                                                                                                                                                        | Aki csak belenéz az appba, annak nem marad üres fiókja. Az anonim felhasználónak nincs jelszava: egy tévedésből nyitott új fiókkal minden beszélgetése elveszne                                                |
| Visszaélés az anonim belépéssel | **Most:** IP-címenkénti korlát (óránként 30 új fiók, a Supabase alapértéke). **A nyilvános indulás előtt:** láthatatlan CAPTCHA (Cloudflare Turnstile, 29. feladat) és az elhagyott, név nélküli fiókok automatikus törlése (24. feladat)                                                                                                                                                                                                                                                                                                     | Fejlesztés közben az app nem nyilvános, a CAPTCHA csak lassítana. Az anonim fiókok az adatbázisba kerülnek, ezért tömegesen létrehozva teleírhatnák                                                            |
| Navigáció védelme               | **Expo Router `Stack.Protected`**, szerepkör szerint: név nélkül csak az onboarding és a Beállítások, az anonim felhasználó névvel az anonim rész (karbantartás alatt csak a „Karbantartás” képernyő), a munkatárs a 2FA előtt csak a 2FA képernyő, utána a munkatársi rész. Az admin dashboard (`staff/admin`) saját navigációs mappa, amit **egyetlen** védelem zár le (csak admin, 2FA-val). Minden védett csoport `redirectTo`-val az aktuális kezdőképernyőre visz. Induláskor a splash addig marad, amíg ki nem derül, mit kell mutatni | Egy helyen (`features/navigation`), deklaratívan, mélylinkre (deep link) is érvényes. Csak a felületet rendezi: a valódi védelmet az RLS és a 2FA adja                                                         |
| Stílus és téma                  | **Saját `ThemeProvider` + `StyleSheet` + design tokenek**. Világos/sötét/rendszer téma, 5 akcentus szín                                                                                                                                                                                                                                                                                                                                                                                                                                       | Nincs külső stíluskönyvtár, Expo Go-ban is fut, teljesen típusos és tesztelhető. Nyers szín csak a palettában lehet (ESLint ellenőrzi)                                                                         |
| Betűtípus                       | **Rendszerbetű** (Android: Roboto, iOS: SF Pro)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Nincs betöltési idő, az ékezetek (ő, ű) tökéletesek. A tipográfiai tokenek miatt később egy helyen cserélhető                                                                                                  |
| Felület nyelve                  | **i18next + react-i18next + expo-localization**. Magyar (forrásnyelv), angol, német. Alapból a telefon nyelve, ismeretlen nyelvnél angol. Tegező hangnem                                                                                                                                                                                                                                                                                                                                                                                      | Bevált, típusbiztos kulcsok, változók és többes szám. A szövegek a kódban vannak, ezért nincs betöltési idő, és offline is működik. Nyers felirat csak a fordításokban lehet (ESLint ellenőrzi)                |
| Akadálymentesség                | **WCAG 2.2 AA** kontraszt (automatikus teszt), képernyőolvasó-címkék, „Mozgás csökkentése” tiszteletben tartása                                                                                                                                                                                                                                                                                                                                                                                                                               | Lelki támogató app: mindenkinek használhatónak kell lennie                                                                                                                                                     |

### Miért a LiveKit? (videóhívás-szolgáltatók összevetése, 2026. december)

| Szolgáltató         | Ingyenes keret / hó                   | ≈ 1:1 hívásidő* | Értékelés                                              |
| ------------------- | ------------------------------------- | --------------- | ------------------------------------------------------ |
| **LiveKit ✅**      | ~5 000 résztvevő-perc (ellenőrizendő) | ~40 óra         | Expo plugin, nyílt forráskód, nincs bezártság          |
| Stream (Maker)      | 333 000 résztvevő-perc                | ~2 700 óra      | Jelentkezéshez és feltételekhez kötött, erős bezártság |
| Daily               | 10 000 résztvevő-perc                 | ~80 óra         | Zárt forráskódú, a keret felett fizetős                |
| Agora               | 10 000 perc                           | ~80 óra         | Zárt forráskódú, gyengébb Expo-támogatás               |
| Cloudflare Realtime | 1 000 GB                              | –               | Alacsony szintű, sok saját munka                       |
| Jitsi (JaaS)        | 25 havi aktív felhasználó             | –               | Túl kevés                                              |

\* Egy 1:1 hívás 2 résztvevő, ezért a résztvevő-perc keret a valós hívásidő kétszeresét fogyasztja.

---

## 4. Rendszeráttekintés

```mermaid
flowchart LR
  subgraph App["Expo app (iOS / Android; admin: web is)"]
    UI["src/app képernyők"] --> UC["Feature hookok / use case-ek"]
    UC --> Repo["Repository interfészek"]
    UC --> TR["TranslationService (ML Kit)"]
    UC --> CALL["CallService (LiveKit)"]
    UC --> STT["SpeechService (on-device STT/TTS)"]
    UC --> OUT["Offline outbox"]
  end
  Repo -->|supabase-js| SB[("Postgres + RLS + pg_cron")]
  Repo --> RT["Realtime: üzenetek, presence, hívásállapot"]
  Repo --> ST["Storage: chat-media (privát)"]
  SB -->|DB webhook| EFN["Edge: notify"] --> EXPO["Expo Push"] --> App
  UC -->|token kérés| EFL["Edge: livekit-token"]
  CALL <-->|"média + felirat adatcsatorna"| LK["LiveKit Cloud"]
  Admin["Admin dashboard"] -->|"admin RPC (2FA)"| SB
  Admin -->|"új host"| EFH["Edge: admin-create-host"]
```

**Röviden, mi micsoda:**

- **App:** a telefonon futó kód. A fordítás és a beszédfelismerés is itt fut, ingyen.
- **Supabase Postgres:** az adatbázis. A jogosultsági szabályok (RLS) itt élnek.
- **Realtime:** új üzenet, gépelésjelző, online állapot és hívásállapot azonnali továbbítása.
- **Storage:** képek és videók privát tárolója. Csak a beszélgetés tagjai érik el, ideiglenes (signed) linkkel.
- **Edge Functions:** kis szerveroldali függvények olyan dolgokra, amikhez titkos kulcs kell (push küldés, hívás token, új host létrehozása).
- **Expo Push:** ingyenes push értesítés-továbbító.
- **LiveKit:** a hívások médiaszervere.

---

## 5. Rétegek és mappaszerkezet

A kódot **funkciók (feature-ök) szerint** szervezzük. Minden feature-ön belül rétegek vannak (egyszerűsített _Clean Architecture_).

```text
Aura/
├── src/
│   ├── app/                  # Expo Router útvonalak – CSAK vékony képernyők
│   │   ├── index.tsx …       # az anonim felhasználó képernyői a gyökérben
│   │   ├── hosts/[id].tsx    # hostprofil (10. feladattól)
│   │   ├── staff/            # host + admin (rejtett belépés és 2FA után)
│   │   │   └── admin/        # admin dashboard (9. feladattól)
│   │   ├── chat/[id].tsx
│   │   ├── call/[callId].tsx
│   │   └── settings/
│   ├── core/                 # mindenhol használt alapok: config, errors, logger, DI
│   ├── infrastructure/       # külső rendszerek: supabase, storage, mlkit, livekit, speech, push
│   ├── features/
│   │   └── <feature>/
│   │       ├── domain/       # üzleti fogalmak + interfészek (keretrendszer-független!)
│   │       ├── data/         # repository implementációk (Supabase), DTO ↔ entitás leképezés
│   │       ├── application/  # use case-ek / React hookok (TanStack Query)
│   │       └── ui/           # a feature komponensei
│   ├── shared/               # közös UI komponensek, téma, i18n, segédfüggvények
│   └── test-utils/           # tesztsegédek (pl. renderWithProviders) – csak tesztek használják
├── supabase/                 # migrációk, Edge Functions, seed, pgTAP tesztek (5. feladattól)
├── e2e/                      # Maestro E2E tesztek (18. feladattól)
└── docs/                     # ez a dokumentáció + feladatok + ADR-ek
```

### A függőségi szabály

```mermaid
flowchart LR
  UI["ui + src/app"] --> APP["application"]
  APP --> DOM["domain"]
  DATA["data"] --> DOM
  DATA --> INF["infrastructure"]
```

- A **domain** semmitől nem függ: se Reacttól, se Supabase-től. Ezért könnyű tesztelni és cserélni.
- A **képernyők** (`src/app`) nem hívnak közvetlenül Supabase-t, csak hookokat.
- A **data** réteg valósítja meg a domain interfészeit. Ha holnap Supabase helyett más backend jönne, csak ezt kellene cserélni.

> 💡 **Ki mit láthat?** Ezt nem a mappák döntik el, hanem egyetlen hely: a navigáció (`src/features/navigation`, `Stack.Protected`). A mappák csak a címeket (URL) adják.

> ⚠️ **Expo Router szabály:** a `src/app/` mappában **minden fájl útvonal lesz**. Ide ne tegyél komponenst, tesztet vagy segédfüggvényt, ezek a `src/features/` vagy a `src/shared/` alá valók.

---

## 6. Tervezési minták

| Minta                     | Mire jó?                                                           | Hol használjuk?                                                                             |
| ------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| **Repository**            | Elrejti, honnan jön az adat                                        | Minden adatelérés (pl. `MessageRepository`)                                                 |
| **Strategy**              | Cserélhető algoritmus egy közös interfész mögött                   | `TranslationProvider`, `DonationProvider`, `SpeechToTextProvider`, `CallProvider`           |
| **Adapter**               | Egy külső könyvtárat a saját interfészünkhöz igazít                | ML Kit, LiveKit, Expo Push                                                                  |
| **Observer**              | Feliratkozás eseményekre                                           | Realtime üzenetek, presence, hívásállapot                                                   |
| **Factory**               | Típus alapján a megfelelő objektumot/komponenst adja               | Üzenet-renderelő (szöveg / kép / videó / rendszerüzenet)                                    |
| **Facade**                | Egy egyszerű belépési pont egy bonyolult alrendszerhez             | `ChatService`, `CallService`                                                                |
| **Registry**              | Bővítés a meglévő kód módosítása nélkül                            | Dashboard szekciók: minden feature a saját `DashboardSection` leírását adja (9. feladattól) |
| **State Machine**         | Csak engedélyezett állapotátmenetek                                | Hívás: `ringing → active → ended`, illetve `ringing → missed` vagy `ringing → declined`     |
| **Outbox**                | Offline is lehet „küldeni”, és az app később automatikusan elküldi | Offline üzenetsor                                                                           |
| **Composition Root / DI** | A függőségeket egy helyen rakjuk össze                             | `ServiceProvider` (`src/core/di`), a példányok a `src/app/_layout.tsx`-ben (7. feladattól)  |

**SOLID röviden, ahogy itt alkalmazzuk:**

- **S (Single Responsibility):** egy fájl vagy osztály egy dolgot csinál.
- **O (Open/Closed):** új dashboard szekció új fájl, a dashboard kódja nem változik.
- **L (Liskov):** bármelyik `TranslationProvider` beilleszthető a másik helyére.
- **I (Interface Segregation):** kicsi, célzott interfészek.
- **D (Dependency Inversion):** a use case az interfésztől függ, nem a Supabase-től.

---

## 7. Adatmodell

Minden feature **a saját feladatában** adja hozzá a saját adatbázis-migrációját (tábláit és oszlopait, pl. a `preferred_language`-et a 20. feladat). Az alábbi a teljes kép. A 6. feladat a profilokat, a foglalt neveket, az `app_settings`-et és az `audit_log`-ot hozza létre, a 10. a beszélgetéseket és a tagságot (`conversations`, `conversation_members`) és a hostok bemutatkozását (`bio`).

```mermaid
erDiagram
  PROFILES ||--o{ CONVERSATION_MEMBERS : "tagja"
  PROFILES ||--o{ CONVERSATIONS : "hostja / anonimja"
  CONVERSATIONS ||--o{ CONVERSATION_MEMBERS : "tagjai"
  CONVERSATIONS ||--o{ MESSAGES : "tartalmaz"
  PROFILES ||--o{ MESSAGES : "küldi"
  MESSAGES ||--o{ MESSAGE_REACTIONS : "reakciók"
  CONVERSATIONS ||--o{ GROUP_INVITES : "meghívók"
  PROFILES ||--o{ GROUP_INVITES : "meghívott"
  CONVERSATIONS ||--o{ CALL_REQUESTS : "híváskérések"
  CONVERSATIONS ||--o{ CALLS : "hívások"
  PROFILES ||--o{ PUSH_TOKENS : "eszközei"
  PROFILES ||--o{ HOST_AVAILABILITY : "beosztása"
  PROFILES ||--o{ QUICK_REPLIES : "sablonjai"

  PROFILES {
    uuid id PK
    user_role role
    citext display_name UK
    text bio
    text preferred_language
    bool is_active
  }
  CONVERSATIONS {
    uuid id PK
    conversation_type type
    uuid host_id FK
    uuid anonymous_id FK
    text name
    int retention_days
  }
  CONVERSATION_MEMBERS {
    uuid conversation_id FK
    uuid user_id FK
    timestamptz joined_at
    timestamptz last_read_at
    bool muted
  }
  MESSAGES {
    uuid id PK
    uuid conversation_id FK
    uuid sender_id FK
    message_type type
    text body
    text media_path
    text detected_language
    uuid client_id UK
  }
  GROUP_INVITES {
    uuid id PK
    uuid group_id FK
    uuid invited_user_id FK
    text code
    timestamptz expires_at
    int attempts
  }
  CALLS {
    uuid id PK
    uuid conversation_id FK
    call_kind kind
    call_status status
    int duration_seconds
  }
```

**További táblák:**

| Tábla               | Mire szolgál?                                                                                                                                                                                  |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app_settings`      | **Egysoros** tábla minden admin által állítható értékkel: limitek, médiaméretek, adományszámla, hívásbeállítások, közlemény, krízis-elérhetőségek. Így a kódban **nincsenek beégetett számok** |
| `reserved_names`    | Foglalt felhasználónevek (pl. `admin`, `host`, `aura`). A dashboardon a 16. feladattól kezelhető                                                                                               |
| `audit_log`         | Az admin-műveletek naplója: ki, mit, mikor, régi → új érték                                                                                                                                    |
| `call_requests`     | Anonim felhasználók híváskérései                                                                                                                                                               |
| `host_time_off`     | A hostok szabadságai                                                                                                                                                                           |
| `blocks`, `reports` | Blokkolás és jelentés (moderáció)                                                                                                                                                              |

**Kulcsszabályok az adatbázisban:**

- **Szerepkör:** `profiles.role` = `anonymous` (az app anonim felhasználója), `host` vagy `admin`. Új felhasználó mindig `anonymous`, hostot csak az admin nevez ki. Minden szerepkör-változás és letiltás a naplóba kerül.
- **Egyetlen admin:** részleges egyedi index (`UNIQUE ... WHERE role = 'admin'`). A második admin létrehozását maga az adatbázis tiltja meg.
- **Felhasználónév:** `citext` típus, ezért kis- és nagybetűtől függetlenül egyedi. 3–24 karakter (betű, szám, szóköz, `.`, `-`, `_`). Csak az `update_display_name` RPC-vel módosítható. Az app beküldés előtt ugyanezt ellenőrzi (azonnali visszajelzés), a szóközöket egységesíti, NFC-re normalizál, és csak latin betűket enged (a szerver a 16. feladatban szigorodik ugyanerre).
- **Beállítások:** az `app_settings` új oszlopát a saját feature-e adja hozzá, és az írható oszlopok listájába (`grant update (…)`) is felveszi.
- **Beszélgetés:** egy anonim felhasználó és egy host között csak egy (egyedi index: `conversations_direct_pair`). Csak a `start_direct_conversation` hozza létre, az app a beszélgetéseket és a tagságot csak olvashatja. Ha egy fiókot törölnek, a beszélgetései is törlődnek: hostot ezért csak letiltunk.
- **Duplikáció ellen:** a `client_id` a telefonon generált azonosító. Ha az offline sor kétszer küldené el ugyanazt az üzenetet, az adatbázis a másodikat elutasítja.

---

## 8. Biztonsági modell

> **Alapelv (Security by Design):** az appban semmit nem tekintünk megbízhatónak. **Minden szabályt a szerver ellenőriz.**

1. **RLS (Row Level Security) minden táblán.** Az adatbázis soronként dönti el, ki mit láthat és módosíthat.
   - Minden új tábla „nulláról” indul (`revoke all`), és csak célzott `GRANT`-ot kap, csak a bejelentkezett (`authenticated`) szerepkör. Függvényt alapból senki nem futtathat.
   - A `00_security_baseline` pgTAP teszt ezt minden táblára és függvényre ellenőrzi, a CI-ban is.
2. **Üzleti műveletek RPC-n keresztül** (`SECURITY DEFINER` függvények, saját ellenőrzéssel). A hibát gépi kód jelzi (pl. `display_name_taken`), az app ezt fordítja le a felhasználó nyelvére:
   - `start_direct_conversation`: csak névvel rendelkező, aktív anonim felhasználó indíthat, csak aktív host felé (az admin is host). Ha már van közös beszélgetésük, azt adja vissza.
   - `update_bio`: a bemutatkozás, csak aktív munkatárs, 2FA-val.
   - `invite_to_group`: csak host, csak olyan anonimot, akivel már van közös szála.
   - `redeem_group_invite`: csak a meghívott, lejárat és próbálkozási limit ellenőrzésével.
   - `update_display_name`: formátum, foglaltság és foglalt nevek ellenőrzése.
   - `request_call` / `start_call`: csak az engedélyezett irányban, rate limittel, a host elérhetőségi idején belül.
3. **Admin- és host-műveletek:** az admin-műveletekhez `is_admin()` **és** 2FA-val megerősített munkamenet (`aal2`) kell. A host-műveletek (10. feladattól) a `host` szerepkör mellett szintén `aal2`-t kérnek: egy ellopott jelszó önmagában semmit nem ér. Minden admin-írás automatikusan bekerül az `audit_log`-ba (trigger).
   - A hostok kezelésének függvényei (9b. feladat) kivételesen `SECURITY DEFINER`-ek, mert az `auth` sémát is elérik (e-mail-cím, 2FA-faktorok, munkamenetek). Ezért kicsik, csak hostra hatnak, és mindegyik a `private.require_admin()`-nal kezdődik. A letiltott host adataihoz az RLS azonnal nem enged hozzá (`is_active`), és minden eszközén kijelentkezik.
   - Az admin dashboard függvényei (RPC, 9. feladattól) az elején a `private.require_admin()`-t hívják (ha a hívó nem aktív admin 2FA-val: `forbidden`), és lehetőleg a hívó jogaival futnak, nem `SECURITY DEFINER`-rel. Így az RLS rájuk is érvényes.
   - A beszélgetésekhez (10. feladattól) a `private.is_active_user()` kell: aktív felhasználó, munkatársként 2FA-val. Egy beszélgetést csak a tagjai látnak (`conversation_members`), **az admin sem kivétel**. A profilokat a beszélgetőtársak is látják (a host azokat, akik neki írtak), más anonim felhasználót senki.
4. **Titkos kulcsok csak a szerveren.** A Supabase titkos kulcsa (`sb_secret_…`, a régi service role kulcs utódja) és a LiveKit API secret csak Edge Function secretként létezik.
   > ⚠️ Az `EXPO_PUBLIC_` kezdetű környezeti változók **bekerülnek az appba**, bárki kiolvashatja őket. Titkot soha ne tegyél ilyen változóba!
5. **Média:** a Storage bucket privát, és csak a beszélgetés tagjai érik el, rövid ideig érvényes linkkel (signed URL).
6. **Hívás:**
   - A LiveKit token rövid életű, és egy szobára szól. Csak szerveroldali jogosultság-ellenőrzés után adjuk ki.
   - A hívást nem rögzítjük, az átiratot nem tároljuk.
   - Az E2EE bekapcsolhatóságát a 27. feladatban ellenőrizzük.
7. **Adományszámla védelme:** ha valaki megszerezné az admin fiókját, átirányíthatná a pénzt. Ellene:
   - módosítani csak 2FA-val lehet,
   - minden módosítás bekerül a naplóba,
   - módosításkor értesítést kap az admin,
   - a link csak engedélyezett domainre mutathat,
   - az IBAN-t ellenőrzőösszeggel validáljuk.
8. **Anonim belépés:** a fiók csak az onboarding végén jön létre, IP-címenkénti korláttal. A nyilvános indulás előtt láthatatlan CAPTCHA (29. feladat). Az app navigációs védelme (`Stack.Protected`) csak kényelmi funkció: minden adatot az RLS véd.
   - **Magától csak anonim fiók jöhet létre:** a „Before User Created” Auth hook (`public.hook_before_user_created`) minden más regisztrációt elutasít. Staff fiókot csak az admin hoz létre (`admin.createUser`, amire a hook nem fut le: a hostot az `admin-create-host` Edge Function, 9b. feladat). Ezért a meghívó e-mail (`inviteUserByEmail`) sem használható.
9. **Egyéb:** üzenet rate limit (spam ellen), biometrikus app-zár, automatikus üzenettörlés, alapból kikapcsolt értesítés-előnézet (a lezárt képernyőn nem látszik a szöveg). A naplóba **soha** nem írunk üzenettartalmat vagy személyes adatot.

---

## 9. Fordítás

A fordítás **a telefonon** fut (Google ML Kit), ezért ingyenes, és a szöveg nem kerül harmadik félhez. A döntést egyetlen, unit tesztelt osztály hozza meg: a `TranslationPolicy`.

```mermaid
flowchart TD
  M["Új üzenet"] --> G{"Csoport?"}
  G -- Nem --> S{"A host és az anonim beállított nyelve egyezik?"}
  S -- Igen --> L{"Az üzenet nyelve mégis eltér az olvasóétól?"}
  L -- Nem --> O["Eredeti szöveg, nincs fordítás"]
  L -- Igen --> K["Kézi 'Lefordítás' gomb"]
  S -- Nem --> D{"Az üzenet nyelve eltér az olvasóétól?"}
  G -- Igen --> D
  D -- Nem --> O
  D -- Igen --> A["Automatikus fordítás + 'Eredeti' kapcsoló"]
```

- Az üzenet nyelvét **a küldő telefonja** ismeri fel, és elmenti (`detected_language`). Így a fogadónak nem kell újra felismernie.
- Fordítási modellt csak a ténylegesen szükséges nyelvpárokhoz töltünk le (nyelvenként kb. 30 MB), Wi-Fi-n.
- **Hívásban:** azonos nyelvnél a beszédfelismerés el sem indul. Akadálymentességi okból kézi „Felirat” kapcsoló van, fordítás nélkül.
- Ha valaki nyelvet vált a Beállításokban, a szabály azonnal újraszámol.

---

## 10. Hang- és videóhívás

```mermaid
sequenceDiagram
  autonumber
  actor A as Anonim
  participant DB as Supabase (RPC + RLS)
  participant N as Edge notify
  actor H as Host
  participant T as Edge livekit-token
  participant LK as LiveKit
  A->>DB: request_call (híváskérés)
  DB-->>N: DB webhook
  N-->>H: Push: hívást kértek
  H->>DB: start_call (hang vagy videó)
  DB-->>N: DB webhook (ringing)
  N-->>A: Push: a host hív
  A->>DB: accept_call
  H->>T: token kérés
  A->>T: token kérés
  T->>DB: jogosultság ellenőrzése
  T-->>H: rövid életű token
  T-->>A: rövid életű token
  H->>LK: csatlakozás a szobához
  A->>LK: csatlakozás a szobához
  Note over A,H: Eltérő nyelvnél élő felirat az adatcsatornán
  H->>DB: end_call (ended + időtartam)
```

- **Csengetés:** 45 másodperc. Ha senki nem veszi fel, `missed` lesz, rendszerüzenet jelenik meg, és az anonim visszahívást kérhet.
- **Lezárt telefonon** a hívást csak push értesítés jelzi. Rendszerszintű csörgés (CallKit) az első verzióban nincs, lásd [Később](#15-később).
- **Élő felirat** (csak eltérő nyelvnél):
  1. A beszélő telefonja leírja a beszédet.
  2. A szöveg a LiveKit adatcsatornán átmegy a másik félhez.
  3. A hallgató telefonja lefordítja, és feliratként mutatja. Opcionálisan fel is olvassa.
- A hívások időtartamából a dashboard számolja az **ingyenes keret fogyását**.

---

## 11. Admin dashboard

A dashboard az appon belül, a rejtett staff területen van (`src/app/staff/admin/`). Csak az admin nyithatja meg, és csak 2FA után. A szekciókat a feature-ök **adják** (Registry minta): mindegyik egy `DashboardSection` leírás, a lista a `src/app/staff/admin/index.tsx`-ben áll össze, így a dashboard képernyője új szekciónál nem változik.

A `staff/admin` mappának saját navigációja van (`_layout.tsx`), amit az `AppNavigator` **egyetlen** védelemmel zár le. Egy új szekció útvonala így magától védett. A valódi védelem a szerveren van: minden admin-adatot csak admin kaphat meg, 2FA-val.

| Szekció                | Tartalom                                                                                                                                                                                                                                                                                     | Feladat                   |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| Áttekintés             | Aktív hostok, anonim felhasználók, napi üzenetek, csoportok, hívásperc, nyitott jelentések. **Csak összesített számok, üzenettartalmat soha nem mutat**                                                                                                                                      | 9 (bővül: 11, 16, 27, 29) |
| Hostok                 | Hostlista (e-mail, aktív-e, 2FA beállítva-e, utolsó belépés), új host (név, e-mail, az app által generált kezdő jelszó; `admin-create-host` Edge Function), letiltás és újraaktiválás, 2FA visszaállítása (mindkettő kijelentkeztet). Később: elérhetőség, a host jelszavának visszaállítása | 9b, 26                    |
| Alkalmazás-beállítások | Karbantartási mód (9). A többi beállítást a saját feladata veszi fel: médiakorlátok (13), meghívókód lejárata és limitje (16), max. üzenetmegőrzés (24), ÁSZF/adatvédelem linkek és közlemény-sáv (29)                                                                                       | 9, 13, 16, 24, 29         |
| Foglalt nevek          | A foglalt felhasználónevek listája: hozzáadás, törlés                                                                                                                                                                                                                                        | 16                        |
| Napló                  | Ki, mit, mikor módosított (régi → új érték), lapozva, a legújabb elöl                                                                                                                                                                                                                        | 9                         |
| Adomány                | Mód (link / IBAN / kikapcsolva), validáció, előnézet                                                                                                                                                                                                                                         | 25                        |
| Hívások                | Be/ki, videó engedélyezése, max. hívásidő, híváskérési várakozási idő, **havi keret fogyása (80%-nál figyelmeztetés)**                                                                                                                                                                       | 27                        |
| Moderáció              | Jelentések, anonim felhasználó letiltása, blokkolások, krízis-elérhetőségek (nyelvenként)                                                                                                                                                                                                    | 29                        |

---

## 12. Ütemterv

A feladatok **egymásra épülnek**, ezért sorrendben haladj. Minden feladat egy git ág (branch). A 9. feladat két részből áll (9 és 9b), mert egyben túl nagy lenne.

| #   | Git ág                            | Tartalom                                                                                                                                                                                                                 |
| --- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | `chore/project-setup`             | Expo SDK 58 projekt, TypeScript strict, ESLint/Prettier, env validáció, Jest, Husky + commitlint, git, opcionális CI                                                                                                     |
| 2   | `feature/design-system`           | Design tokenek, világos/sötét/rendszer téma, akcentus színek, alap UI komponensek, animációk                                                                                                                             |
| 3   | `feature/i18n`                    | Többnyelvű felület (hu/en/de)                                                                                                                                                                                            |
| 4   | `feature/settings-shell`          | Beállítások képernyő: téma, szín, nyelv, Névjegy; mentés                                                                                                                                                                 |
| 5   | `feature/supabase-setup`          | Supabase projekt (EU), CLI, helyi fejlesztői környezet, kliens, típusgenerálás                                                                                                                                           |
| 6   | `feature/database-schema`         | Biztonsági alap: profilok, szerepkörök, egyetlen admin, foglalt nevek, app_settings, audit_log, pgTAP tesztek (CI)                                                                                                       |
| 7   | `feature/auth-anonymous`          | Anonim belépés, onboarding (álnév 🎲 vagy saját név), névváltoztatás, TanStack Query, szolgáltatások (DI)                                                                                                                |
| 8   | `feature/auth-staff`              | Rejtett belépés, e-mail + jelszó, kötelező TOTP 2FA (minden staff), szerepkör szerinti navigáció, kijelentkezés (gyorsítótár törlése), a nyilvános regisztráció tiltása (Auth hook)                                      |
| 9   | `feature/admin-dashboard`         | Dashboard váz + szekciók (Registry), Áttekintés, Alkalmazás-beállítások (karbantartási mód + „Karbantartás” képernyő), Napló (admin-függvények, `private.require_admin()`)                                               |
| 9b  | `feature/admin-hosts`             | Dashboard „Hostok”: lista (e-mail, 2FA állapota), új host (az első Edge Function, Deno), letiltás és újraaktiválás, 2FA visszaállítása (mindkettő kijelentkeztet), a letiltott host nem léphet be                        |
| 10  | `feature/host-directory`          | Hostlista (az anonim kezdőképernyője), hostprofil bemutatkozással, beszélgetés indítása (+ `conversations`, `conversation_members`, `start_direct_conversation`, `update_bio`; csak a tagok látják, a munkatárs 2FA-val) |
| 11  | `feature/chat-core`               | Beszélgetéslista (anonim és host), chat képernyő (a 10. feladat helyőrzője helyén), szöveg + emoji, valós idejű frissítés, lapozás, olvasottság (+ `messages` tábla, az Áttekintésben a napi üzenetek)                   |
| 12  | `feature/chat-presence-reactions` | Gépelésjelző, online állapot, emoji reakciók                                                                                                                                                                             |
| 13  | `feature/chat-media`              | Kép és videó küldése, tömörítés, nézegető (+ `chat-media` Storage szabályok, hosszabb időkorlát a feltöltéshez)                                                                                                          |
| 14  | `feature/offline-queue`           | Offline üzenetsor automatikus újraküldéssel                                                                                                                                                                              |
| 15  | `feature/quick-replies`           | Gyors válasz sablonok hostoknak                                                                                                                                                                                          |
| 16  | `feature/groups`                  | Csoportok, meghívó + kód, csatlakozás, csoportos chat (+ a nevek szerveroldali szigorítása: csak latin betű, NFC; a foglalt nevek kezelése a dashboardon)                                                                |
| 17  | `chore/dev-build`                 | Saját fejlesztői build (EAS): az ML Kithez, a pushhoz és a hívásokhoz kell                                                                                                                                               |
| 18  | `chore/e2e-maestro`               | Végponttól végpontig tartó (E2E) tesztek Maestróval                                                                                                                                                                      |
| 19  | `feature/push-notifications`      | Push értesítések, deep link, értesítési beállítások                                                                                                                                                                      |
| 20  | `feature/translation`             | Fordítás (TranslationPolicy, ML Kit, cache, modellkezelés)                                                                                                                                                               |
| 21  | `spike/call-translation`          | **Próba (PoC):** hívás + beszédfelismerés egyszerre. Döntési dokumentum (ADR)                                                                                                                                            |
| 22  | `feature/app-lock`                | Biometrikus/PIN app-zár                                                                                                                                                                                                  |
| 23  | `feature/anon-recovery`           | Helyreállító kód eszközváltáshoz                                                                                                                                                                                         |
| 24  | `feature/message-retention`       | Eltűnő üzenetek, automatikus törlés (+ az elhagyott, név nélküli anonim fiókok törlése)                                                                                                                                  |
| 25  | `feature/donations`               | Adományozás + dashboard „Adomány” szekció                                                                                                                                                                                |
| 26  | `feature/host-availability`       | Hostok heti beosztása, szabadság, „nem elérhető” üzenet (kiégés ellen) + az admin új jelszót adhat egy hostnak (elfelejtett jelszó)                                                                                      |
| 27  | `feature/calls-livekit`           | 1:1 hang- és videóhívás + dashboard „Hívások” szekció                                                                                                                                                                    |
| 28  | `feature/call-live-translation`   | Élő, lefordított felirat hívás közben                                                                                                                                                                                    |
| 29  | `feature/safety-moderation`       | Blokkolás, jelentés, krízis-elérhetőségek, ÁSZF, korhatár, CAPTCHA az anonim belépéshez + dashboard „Moderáció”                                                                                                          |
| 30  | `feature/web-admin`               | Az admin dashboard webes változata                                                                                                                                                                                       |
| 31  | `chore/release`                   | Ikonok, splash, áruházi kiadás, hibafigyelés (Sentry)                                                                                                                                                                    |

---

## 13. Git munkafolyamat

**GitHub Flow** szerint dolgozunk, ez a legegyszerűbb bevált módszer:

1. A `main` ág **mindig működő** állapotban van.
2. Minden feladathoz új ág a `main`-ből: `git switch -c feature/xyz`.
3. Kis, logikus lépésenként commitolsz.
4. Ha kész és minden ellenőrzés zöld: összefésülöd a `main`-be (merge vagy pull request), majd törlöd az ágat.

**Ágnevek:**

| Előtag     | Mire?                             |
| ---------- | --------------------------------- |
| `feature/` | Új funkció                        |
| `fix/`     | Hibajavítás                       |
| `chore/`   | Karbantartás, eszközök, beállítás |
| `spike/`   | Időkeretes kísérlet, próba        |

**Commit üzenetek: Conventional Commits.** Formátum: `típus: rövid leírás`. A típus angol, a leírás lehet magyar, kisbetűvel kezdve.

```text
feat: hostlista képernyő
fix: üres üzenet ne legyen küldhető
chore: eslint és prettier beállítása
docs: architektúra dokumentáció frissítése
test: TranslationPolicy unit tesztek
refactor: üzenetküldés kiszervezése use case-be
```

A formátumot egy git hook (commitlint) automatikusan ellenőrzi. Hibás üzenetnél a commit nem jön létre.

---

## 14. Kockázatok

| Kockázat                                                                                                                                                                              | Kezelés                                                                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Élő hívásfordítás:** a hívás és a beszédfelismerés egyszerre használja a mikrofont (iOS/Android ütközés lehetséges). Csak eltérő nyelvű hívásoknál érint                            | A 21. feladat (spike) előre kipróbálja. Tartalék lehetőségek: Whisper; felirat csak a működő platformon; lefordított szöveges chatpanel hívás közben                                                                     |
| **LiveKit ingyenes keret** (kb. 40 óra 1:1 videó havonta; a pontos számot a 27. feladatban ellenőrizzük)                                                                              | Keretfigyelés a dashboardon, max. hívásidő. Ha kinőjük: fizetős csomag vagy saját EU-s LiveKit szerver (csak konfigurációs váltás)                                                                                       |
| **GDPR:** a lelki tartalom egészségügyi adatnak minősülhet. A hívások médiaforgalma a LiveKit infrastruktúráján megy át                                                               | EU régió, adattakarékosság, megőrzési idő, törlési jog, adatfeldolgozói szerződés, adatvédelmi tájékoztató, E2EE                                                                                                         |
| **Lezárt telefonon nincs csörgés**                                                                                                                                                    | Push értesítés, „nem fogadott hívás” rendszerüzenet, visszahívás kérése                                                                                                                                                  |
| **Adó:** a központi számlára érkező adomány adóköteles lehet                                                                                                                          | Indulás előtt könyvelő, vagy egyesület/alapítvány számlája                                                                                                                                                               |
| **Szakmai keretezés:** az app nem terápia                                                                                                                                             | Jól látható nyilatkozat és krízisvonal: 116-123 (lelki elsősegély), 112                                                                                                                                                  |
| **Apple App Review**                                                                                                                                                                  | 2.3.1: a rejtett belépést és egy demó fiókot meg kell adni a review megjegyzésekben. 3.1.1: az adomány IAP-ot kívánhat (ezért cserélhető Strategy). 1.2: kötelező a jelentés és a blokkolás                              |
| **Supabase ingyenes csomag:** 1 hét inaktivitás után szünetel; legfeljebb 2 aktív projekt; 500 MB adatbázis, 1 GB tárhely, 50 MB fájlkorlát                                           | Éles induláskor Pro csomag (25 USD/hó)                                                                                                                                                                                   |
| **Windows:** nincs iOS szimulátor                                                                                                                                                     | Android emulátor + telefon; iOS-t EAS felhőbuildből (Apple Developer fiók: 99 USD/év)                                                                                                                                    |
| **Docker Desktop memóriaigénye:** a helyi Supabase több GB memóriát használ, az Android emulátorral együtt 16 GB-on szűkös                                                            | A naplógyűjtő (analytics) ki van kapcsolva. Amikor nem fejlesztesz: `npm run supabase:stop`. Telefonon tesztelve nem kell emulátor                                                                                       |
| **Helyi Supabase a hálózaton:** a gépen futó fejlesztői Supabase alapjelszavakkal fut, és a Wi-Fi hálózatról is elérhető                                                              | Csak otthoni (megbízható) hálózaton fusson; nyilvános Wi-Fin `npm run supabase:stop`. Valódi adat soha nem kerül bele                                                                                                    |
| **Trigger az `auth.users` táblán:** ha hibára fut, senki nem tud belépni                                                                                                              | Szándékosan egyszerű trigger, pgTAP teszt, és a 7. feladatban élő anonim belépéssel is kipróbáltuk                                                                                                                       |
| **Anonim fiókok tömeges létrehozása** (botok): az adatbázis megtelhet                                                                                                                 | Fiók csak az onboarding végén jön létre; IP-címenkénti korlát (30/óra); 24. feladat: az elhagyott fiókok törlése; 29. feladat: CAPTCHA                                                                                   |
| **Mobilhálózat (CGNAT):** sok felhasználó osztozik egy IP-címen, ezért az IP-korlát valódi felhasználókat is megfoghat                                                                | Az app érthető üzenetet ad („Túl sok próbálkozás”). A CAPTCHA bevezetésekor (29. feladat) a korlát emelhető                                                                                                              |
| **Hasonló kinézetű nevek** (pl. cirill „А” a latin „A” helyett): valaki hivatalosnak tűnő nevet választhat („Аura”). Az adatbázis ma még elfogadja                                    | Az app csak latin betűs nevet enged. A szerveroldali szigorítás a 16. feladatban, mielőtt az anonim felhasználók egymás nevét is látnák (csoportok)                                                                      |
| **Az anonim fiók elvesztése:** nincs jelszava, ezért ha az app tévesen új fiókot nyitna, minden beszélgetése elveszne                                                                 | Új fiók csak kijelentkezett állapotban; hálózati hibánál hibaképernyő és újrapróbálás (unit teszttel ellenőrizve); 23. feladat: helyreállító kód                                                                         |
| **Elakadó hálózati kérés:** ha a szerver nem válaszol, csak hallgat (pl. tűzfal), a React Native `fetch` percekig várhat, és az app „lefagyottnak” tűnik                              | Minden Supabase-kérésnek 10 mp időkorlátja van (`fetchWithTimeout`). A nagy fájlok feltöltése (13. feladat) külön, hosszabb korlátot kap                                                                                 |
| **Elfelejtett jogosultság** egy új táblán vagy függvényen (adatszivárgás)                                                                                                             | Alapból zárt jogok, ellenőrzőlista (`supabase/README.md`), és a `00_security_baseline` teszt minden Pull Requestnél lefut a CI-ban                                                                                       |
| **Staff belépés olyan telefonon, ahol anonim fiók van**                                                                                                                               | A staff belépés átveszi a helyét, az anonim fiók elvész (az app előtte figyelmeztet). Kijelentkezéskor a gyorsítótár törlődik, és új anonim fiók nyitható. 23. feladat: helyreállító kód                                 |
| **Kiszivárgott staff jelszó**                                                                                                                                                         | Kötelező 2FA minden munkatársnak; a szerver az admin- és host-műveleteknél `aal2`-t kér; a jelszó legalább 12 karakter                                                                                                   |
| **Elveszett hitelesítő app:** a munkatárs nem tud belépni                                                                                                                             | Hostnál az admin a dashboardon visszaállítja a 2FA-t (**Hostok** → **2FA visszaállítása**). Az adminnál a faktor SQL-lel törölhető (`supabase/README.md`). Tipp: a titkos kulcsot egy jelszókezelőbe is el lehet menteni |
| **Regisztrációs Auth hook hibája:** ha hibára fut, senki nem tud anonim fiókot nyitni                                                                                                 | Szándékosan egyszerű függvény, pgTAP teszt (`04_signup_hook`), és a 8. feladatban élő próbával is ellenőriztük                                                                                                           |
| **Admin-függvény ellenőrzés nélkül:** egy új dashboard-függvény bárkinek kiadhatná az adatokat                                                                                        | Minden admin-függvény a `private.require_admin()`-nal kezdődik, és a hívó jogaival fut (az RLS is véd). pgTAP teszt: 2FA nélkül, hostként és anonimként is `forbidden`                                                   |
| **A karbantartási mód bekapcsolva marad** (pl. az admin elfelejti), és az anonim felhasználók nem érik el az appot                                                                    | A munkatársak karbantartás alatt is belépnek, így az admin bármikor kikapcsolhatja. SQL-ből is megy (`supabase/README.md`). Minden váltás a naplóban                                                                     |
| **Az `auth` séma közvetlen módosítása:** a hostok kezelése SQL-lel törli a munkameneteket és a 2FA-faktorokat a Supabase belső sémájában, amit egy Supabase-frissítés megváltoztathat | Csak sorokat törlünk, a szerkezethez nem nyúlunk. Két kis függvény, pgTAP tesztek a CI-ban, így egy változást a teszt jelez. Ha a Supabase API-ja egyszer felhasználónként is tud kijelentkeztetni, átállunk rá          |
| **Kiszivárgott kezdő jelszó:** az első belépő állítja be a 2FA-t, így aki a kezdő jelszót megszerzi, a saját hitelesítő appját állíthatja be                                          | Az admin személyesen adja át a jelszót, nem e-mailben. A hostlista mutatja, be van-e már állítva a 2FA: ha a host szerint nem ő tette, letiltás, majd a 2FA visszaállítása                                               |
| **A kijelentkeztetett host belépőjegye** (access token) még legfeljebb egy óráig érvényes                                                                                             | Letiltáskor az RLS (`is_active`) azonnal elzárja az adatokat. Ellopott telefonnál ezért először letiltás, utána a 2FA visszaállítása, és csak az új telefonnal újraaktiválás                                             |
| **A hostlistában a még be nem lépett host:** az anonim felhasználó már írhat neki, de válasz csak az első belépése (és a 2FA beállítása) után jöhet                                   | Új hostot akkor hozz létre, amikor be is lép, vagy addig tiltsd le. A dashboard Hostok listája mutatja, beállította-e már a 2FA-t                                                                                        |
| **Ki kinek írt:** már a beszélgetés léte is érzékeny adat (pl. hogy valaki egy lelki segítőnek írt)                                                                                   | Csak a két résztvevő látja, az admin sem, és a naplóba sem kerül. A Studio (az adatbázis tulajdonosa) mindent lát: valódi adathoz csak az nyúljon, akinek ez a dolga                                                     |

---

## 15. Később

Nem része a jelenlegi ütemtervnek, de az architektúra felkészül rá:

- Rendszerszintű csörgő hívás (CallKit / ConnectionService + VoIP push).
- Saját EU-s LiveKit szerver.
- Csoportos hívás.

---

## Szójegyzék

| Fogalom                       | Jelentés                                                                                                                                                                                                                                     |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AAL (aal1 / aal2)**         | _Authenticator Assurance Level_: a token jelzi, hogyan lépett be a felhasználó. aal1: jelszóval vagy anonim, aal2: jelszó + 2FA kód                                                                                                          |
| **ADR**                       | _Architecture Decision Record_: rövid dokumentum egy fontos döntésről (mit, miért, milyen következménnyel)                                                                                                                                   |
| **Auth hook**                 | Saját függvény, amit a Supabase Auth egy esemény előtt meghív (pl. új fiók létrehozása előtt), és ami a műveletet engedheti vagy elutasíthatja                                                                                               |
| **Beágyazott navigáció**      | Egy útvonal-mappa saját `_layout.tsx`-szel: saját navigációja (Stack) van, és kívülről egyben lehet védeni (nálunk a `staff/admin`)                                                                                                          |
| **CAPTCHA**                   | Ellenőrzés, ami megkülönbözteti az embert a géptől (bottól). A „láthatatlan” változat a felhasználótól semmit nem kér                                                                                                                        |
| **Clean Architecture**        | Rétegekre bontott kód, ahol az üzleti logika független a keretrendszertől                                                                                                                                                                    |
| **Conventional Commits**      | Szabványos commit üzenet formátum (`feat: ...`, `fix: ...`)                                                                                                                                                                                  |
| **DI (Dependency Injection)** | A függőségeket kívülről adjuk át, nem a kód hozza létre őket. Így cserélhetők és tesztelhetők                                                                                                                                                |
| **Dinamikus útvonal**         | Egy útvonal-fájl, ami sok címet szolgál ki: a `src/app/hosts/[id].tsx` a `/hosts/<bármi>` címeket. A szögletes zárójel a fájlnév része                                                                                                       |
| **Deno**                      | JavaScript/TypeScript futtatókörnyezet (mint a Node.js). Az Edge Function-ök ebben futnak; a gépeden a tesztjeiket és az ellenőrzésüket futtatja                                                                                             |
| **Docker**                    | Program, ami más programokat elszigetelt „dobozokban” (konténerekben) futtat. Így a teljes Supabase egy paranccsal elindul a gépeden                                                                                                         |
| **E2EE**                      | Végponttól végpontig titkosítás: csak a két fél tudja visszafejteni                                                                                                                                                                          |
| **Gyorsítótár (cache)**       | A már lekért adat helyi másolata. Ha két képernyő ugyanazt kéri, csak egyszer megy kérés a szerverre                                                                                                                                         |
| **Edge Function**             | Kis szerveroldali függvény a Supabase-ben (Deno/TypeScript)                                                                                                                                                                                  |
| **Expo Router**               | Fájlalapú navigáció: a `src/app/` mappa fájljai lesznek a képernyők                                                                                                                                                                          |
| **Faktor (MFA)**              | A Supabase így hívja a beállított második azonosítót, nálunk a hitelesítő appot. Egy faktor lehet „igazolatlan” (a beállítás félbemaradt) vagy „igazolt”                                                                                     |
| **GRANT**                     | Postgres parancs: egy szerepkörnek jogot ad egy táblához, oszlophoz vagy függvényhez. Az RLS előtti első „kapu”                                                                                                                              |
| **Hidegindítás (cold start)** | Amikor egy Edge Function egy ideje nem futott, az első hívásnál előbb el kell indulnia, ezért lassabb. Helyben a legelső hívás a csomagokat is letölti                                                                                       |
| **Hitelesítő app**            | Telefonos app (pl. Google Authenticator, Microsoft Authenticator), ami egy titkos kulcsból 30 másodpercenként új 6 jegyű kódot számol. Egy `otpauth://` linkkel vagy a kulcs begépelésével lehet hozzáadni egy fiókot                        |
| **Idempotens**                | Ha kétszer hívod, ugyanaz az eredmény. Pl. a beszélgetés indítása: másodszorra a meglévőt adja vissza, nem hoz létre újat                                                                                                                    |
| **JWT / token**               | Aláírt digitális belépőjegy, ami igazolja, ki vagy, és mihez van jogod                                                                                                                                                                       |
| **Karbantartási mód**         | Az admin bekapcsolja, és amíg tart, az anonim felhasználók csak egy „Karbantartás” képernyőt látnak (a munkatársak nem)                                                                                                                      |
| **Kompenzáló lépés**          | Ha egy több lépésből álló művelet közben hiba történik, a már elvégzett lépést visszacsináljuk (pl. az új hostnál a félkész fiókot töröljük)                                                                                                 |
| **Kurzoros lapozás**          | A következő oldalt az előző oldal utolsó elemétől kérjük („az ennél régebbiek jöjjenek”), nem sorszám szerint. Ha közben új elem érkezik, sem csúszik el, és nagy listán is gyors                                                            |
| **Migráció**                  | Verziózott SQL fájl, ami lépésenként építi fel az adatbázist                                                                                                                                                                                 |
| **Munkamenet (session)**      | A bejelentkezés „emléke” a telefonon: egy rövid életű belépőjegy (access token) és egy hosszabb életű megújító jegy (refresh token)                                                                                                          |
| **Mutáció (mutation)**        | TanStack Query fogalom: adatot módosító művelet (pl. névváltoztatás). A lekérdezés (query) olvas, a mutáció ír                                                                                                                               |
| **ML Kit**                    | A Google eszközön futó gépi tanulási könyvtára (fordítás, nyelvfelismerés)                                                                                                                                                                   |
| **Onboarding**                | Az első indítás bevezető lépései (nálunk: üdvözlés és névválasztás)                                                                                                                                                                          |
| **pgTAP**                     | Tesztkeretrendszer Postgreshez. Ezzel ellenőrizzük az RLS szabályokat                                                                                                                                                                        |
| **Policy (RLS szabály)**      | Feltétel egy táblán, ami eldönti, melyik sort láthatja vagy módosíthatja a felhasználó                                                                                                                                                       |
| **Push értesítés**            | A telefonra küldött értesítés, akkor is, ha az app nincs megnyitva                                                                                                                                                                           |
| **Rate limit**                | Korlát arra, hányszor lehet valamit megtenni egy időszakon belül (pl. óránként 30 új fiók egy IP-címről)                                                                                                                                     |
| **Realtime**                  | Valós idejű adatküldés (új üzenet azonnal megjelenik)                                                                                                                                                                                        |
| **RLS**                       | _Row Level Security_: az adatbázis soronként ellenőrzi, ki mit láthat és módosíthat                                                                                                                                                          |
| **RPC**                       | Szerveroldali függvény, amit az app név szerint hív meg                                                                                                                                                                                      |
| **Registry (nyilvántartás)**  | Bővítési minta: az elemek (pl. a dashboard szekciói) maguk írják le magukat, egy lista gyűjti őket, és a megjelenítő kód új elemnél nem változik                                                                                             |
| **SECURITY DEFINER**          | Olyan függvény, ami a létrehozója jogaival fut, nem a hívóéval. Így pl. az RLS-t megkerülve is ellenőrizhet, ezért gondosan kell megírni. Az ellentéte az alapértelmezés (_security invoker_): a hívó jogaival fut, és az RLS rá is érvényes |
| **SFU**                       | Médiaszerver, ami továbbítja a hívás hang- és videófolyamait                                                                                                                                                                                 |
| **Splash (indítóképernyő)**   | Az app ikonja és háttere, amíg az app betölt. Nálunk addig marad, amíg ki nem derül, mit kell mutatni                                                                                                                                        |
| **Spike**                     | Rövid, időkeretes kísérlet egy bizonytalan technikai kérdés eldöntésére                                                                                                                                                                      |
| **STT / TTS**                 | Beszédből szöveg (_speech-to-text_) / szövegből beszéd (_text-to-speech_)                                                                                                                                                                    |
| **TanStack Query**            | Könyvtár a szerverről jövő adatokhoz: lekéri, gyorsítótárazza, frissíti, és jelzi a töltést és a hibát                                                                                                                                       |
| **Trigger**                   | Függvény, amit az adatbázis magától lefuttat egy esemény (pl. új sor, módosítás) után                                                                                                                                                        |
| **TURN**                      | Közvetítő szerver hívásokhoz, ha a két eszköz nem tud közvetlenül kapcsolódni                                                                                                                                                                |
| **WebRTC**                    | Szabványos technológia valós idejű hang- és videókapcsolathoz                                                                                                                                                                                |
| **2FA / TOTP**                | Kétlépcsős azonosítás: a jelszó mellé egy hitelesítő app (pl. Google Authenticator) 6 jegyű kódja is kell                                                                                                                                    |
