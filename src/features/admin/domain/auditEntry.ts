import type { AuditEntry } from './AdminRepository';

/** Egy mező változása a naplóban. `undefined`: a mező előtte vagy utána nem létezett. */
export type AuditChange = {
  field: string;
  from: unknown;
  to: unknown;
};

/**
 * Ezek a mezők nem érdekesek a naplóban: az azonosító külön látszik, az időbélyegek pedig
 * minden módosításkor maguktól változnak.
 */
const IGNORED_FIELDS = new Set(['id', 'created_at', 'updated_at']);

/** Az egysoros táblák (pl. az `app_settings`): a sor azonosítója itt semmit nem mond. */
const SINGLE_ROW_TABLES = new Set(['app_settings']);

/**
 * Ezek a bejegyzések egy felhasználóról szólnak: a profil változása, és a 2FA visszaállítása
 * (`mfa_factors`, 9b. feladat). A sor azonosítója itt a felhasználóé.
 */
const USER_TABLES = new Set(['profiles', 'mfa_factors']);

/**
 * Mely mezők változtak, és mire? Módosításnál csak a ténylegesen változott mezők, új sornál
 * (INSERT) minden mező „új”, törlésnél (DELETE) minden mező „régi” érték.
 */
export function auditChanges(entry: Pick<AuditEntry, 'oldData' | 'newData'>): AuditChange[] {
  const before = entry.oldData ?? {};
  const after = entry.newData ?? {};
  const fields = [...new Set([...Object.keys(before), ...Object.keys(after)])];

  return fields
    .filter((field) => !IGNORED_FIELDS.has(field))
    .filter((field) => JSON.stringify(before[field]) !== JSON.stringify(after[field]))
    .map((field) => ({ field, from: before[field], to: after[field] }));
}

/**
 * Kiről vagy miről szól a bejegyzés? Ha egy felhasználóról (pl. profil), a neve (ha nincs
 * neve, az azonosítója eleje), más táblánál a sor azonosítója, az egysoros tábláknál semmi.
 */
export function auditSubject(entry: AuditEntry): string | null {
  if (USER_TABLES.has(entry.table)) {
    const name = entry.newData?.display_name ?? entry.oldData?.display_name;
    if (typeof name === 'string') {
      return name;
    }
    return entry.recordId ? entry.recordId.slice(0, 8) : null;
  }
  if (SINGLE_ROW_TABLES.has(entry.table)) {
    return null;
  }
  return entry.recordId;
}
