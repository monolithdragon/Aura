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
egymásra (pl. `onboarding → profile → auth`, visszafelé soha).

| Feature           | Tartalom                                                            | Feladat |
| ----------------- | ------------------------------------------------------------------- | ------- |
| `design-showcase` | Fejlesztői nézet az alap komponensekről                             | 2.      |
| `settings`        | Beállítások képernyő                                                | 4., 7.  |
| `auth`            | Bejelentkezés, munkamenet (`SessionProvider`, `useSession`)         | 7.      |
| `profile`         | Profil, felhasználónév, véletlen álnév, névváltoztatás              | 7.      |
| `onboarding`      | Első indítás: névválasztás, a „kapuőr” (`useAppGate`), hibaképernyő | 7.      |
