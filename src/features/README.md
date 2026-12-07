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
