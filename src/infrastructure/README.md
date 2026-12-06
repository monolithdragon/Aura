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
