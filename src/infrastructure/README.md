# infrastructure

Külső rendszerek **technikai** beállítása és illesztése (Adapter minta):

- `storage/` – kulcs–érték tár a telefonon (expo-sqlite), a beállítások mentéséhez – 4. feladat
- Supabase kliens (5. feladat), ML Kit, LiveKit, push értesítések – később

**Szabály:** képernyők és komponensek nem importálnak innen közvetlenül –
csak a feature-ök `data/` rétege, a store-ok mentése (Zustand `persist`) és a
kompozíciós gyökér (DI).
