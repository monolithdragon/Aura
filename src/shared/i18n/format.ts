import type { Language } from './languages';

/**
 * Dátum és idő a felület nyelvén, röviden: „2026. dec. 5. 14:30” (magyar),
 * „Dec 5, 2026, 2:30 PM” (angol), „5. Dez. 2026, 14:30” (német).
 *
 * @param value ISO formátumú időpont, ahogy a szervertől jön (pl. `2026-12-05T14:30:00Z`)
 * @param timeZone időzóna. Alapból a telefoné; a tesztek rögzítik, hogy mindenhol ugyanaz legyen
 */
export function formatDateTime(value: string, language: Language, timeZone?: string): string {
  return new Intl.DateTimeFormat(language, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
  }).format(new Date(value));
}

/** Egész szám a felület nyelvén, ezres tagolással: „12 345” (magyar), „12,345” (angol). */
export function formatNumber(value: number, language: Language): string {
  return new Intl.NumberFormat(language).format(value);
}
