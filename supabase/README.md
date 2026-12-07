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
