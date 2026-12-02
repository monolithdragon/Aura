# shared

Több feature által használt, **üzleti logikától mentes** építőelemek:

- `ui/` – általános komponensek (gomb, kártya, avatar …) – 2. feladat
- `theme/` – színek, betűk, térközök, világos/sötét téma – 2. feladat
- `i18n/` – fordítások, nyelvváltás – 3. feladat
- `lib/` – apró segédfüggvények

**Szabály:** a `shared` nem importálhat a `features/` mappából.
