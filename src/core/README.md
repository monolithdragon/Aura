# core

Az egész alkalmazásban használt, **feature-független** alapok:

- `config/` – környezeti beállítások betöltése és ellenőrzése
- `errors/` – egységes hibatípus (`AppError`)
- `logger/` – naplózás
- `di/` – az app szolgáltatásai egy helyen (`ServiceProvider`, `useServices`) – 7. feladat
- `query/` – a szerveradatok gyorsítótára (TanStack Query: `QueryProvider`) – 7. feladat

**Szabály:** a `core` nem importálhat semmit a `features/` mappából. A feature-ök a saját
szolgáltatásukat maguk veszik fel a `Services` típusba (`declare module '@/core/di/ServiceProvider'`,
lásd pl. `features/auth/domain/AuthService.ts`).
