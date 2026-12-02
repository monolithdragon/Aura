# infrastructure

Külső rendszerek **technikai** beállítása és illesztése (Adapter minta):
Supabase kliens (5. feladat), tárhely, ML Kit, LiveKit, push értesítések.

**Szabály:** képernyők és komponensek nem importálnak innen közvetlenül –
csak a feature-ök `data/` rétege és a kompozíciós gyökér (DI).
