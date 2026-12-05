import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database, Json } from '@/infrastructure/supabase/database.types';
import { fromPostgrestError } from '@/infrastructure/supabase/errors';

import {
  AUDIT_LOG_PAGE_SIZE,
  type AdminRepository,
  type AuditAction,
  type AuditEntry,
} from '../domain/AdminRepository';

/** Az `admin_audit_log` függvény egy sora, ahogy a szervertől jön. */
type AuditLogRow = Database['public']['Functions']['admin_audit_log']['Returns'][number];

/** A napló „régi” és „új” értéke JSON. Nekünk csak az objektum (egy tábla sora) kell. */
function toRecord(value: Json): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null;
}

/**
 * Egy naplósor az app fogalmaira fordítva. A generált típus szerint minden mező kötelező,
 * de a módosító (és a neve) lehet üres, ezért ott `?? null` áll.
 */
function toAuditEntry(row: AuditLogRow): AuditEntry {
  return {
    id: row.id,
    createdAt: row.created_at,
    actorId: row.actor_id ?? null,
    actorName: row.actor_name ?? null,
    table: row.table_name,
    recordId: row.record_id ?? null,
    // Az adatbázis szabálya (check) csak ezt a hármat engedi
    action: row.action as AuditAction,
    oldData: toRecord(row.old_data),
    newData: toRecord(row.new_data),
  };
}

/**
 * Az AdminRepository megvalósítása Supabase-zel. Mindkét adatot egy-egy szerveroldali
 * függvény (RPC) adja, és mindkettő maga ellenőrzi, hogy admin hívja-e, 2FA-val.
 * Ha nem, a szerver 403-mal válaszol: ebből `AppError('FORBIDDEN')` lesz.
 */
export function createSupabaseAdminRepository(supabase: SupabaseClient<Database>): AdminRepository {
  return {
    async getOverview() {
      const { data, error, status } = await supabase.rpc('admin_overview').single();
      if (error) {
        throw fromPostgrestError(error, status);
      }
      return {
        activeHosts: data.active_hosts,
        inactiveHosts: data.inactive_hosts,
        anonymousUsers: data.anonymous_users,
        namedAnonymousUsers: data.named_anonymous_users,
        newAnonymousUsers7d: data.new_anonymous_users_7d,
      };
    },

    async getAuditLog(beforeId) {
      const { data, error, status } = await supabase.rpc('admin_audit_log', {
        // Az első oldalnál `undefined`: ilyenkor el sem küldjük
        before_id: beforeId,
        page_size: AUDIT_LOG_PAGE_SIZE,
      });
      if (error) {
        throw fromPostgrestError(error, status);
      }
      return data.map(toAuditEntry);
    },
  };
}
