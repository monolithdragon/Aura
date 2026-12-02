# core

Az egész alkalmazásban használt, **feature-független** alapok:

- `config/` – környezeti beállítások betöltése és ellenőrzése
- `errors/` – egységes hibatípus (`AppError`)
- `logger/` – naplózás

**Szabály:** a `core` nem importálhat semmit a `features/` mappából.
