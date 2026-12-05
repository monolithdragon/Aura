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
