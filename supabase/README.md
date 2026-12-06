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
