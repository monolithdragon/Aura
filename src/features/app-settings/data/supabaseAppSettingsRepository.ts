import type { SupabaseClient } from '@supabase/supabase-js';

import { AppError } from '@/core/errors/AppError';
import type { Database } from '@/infrastructure/supabase/database.types';
import { fromPostgrestError } from '@/infrastructure/supabase/errors';

import type { AppSettings, AppSettingsRepository } from '../domain/AppSettings';

/** Az `app_settings` tábla oszlopai, amelyekre az appnak szüksége van. */
const COLUMNS = 'maintenance_mode, updated_at';

type AppSettingsRow = { maintenance_mode: boolean; updated_at: string };
type AppSettingsUpdate = Database['public']['Tables']['app_settings']['Update'];

function toAppSettings(row: AppSettingsRow): AppSettings {
  return { maintenanceMode: row.maintenance_mode, updatedAt: row.updated_at };
}

/**
 * Az AppSettingsRepository megvalósítása Supabase-zel. Az `app_settings` táblában egyetlen
 * sor van (az azonosítója `true`).
 */
export function createSupabaseAppSettingsRepository(
  supabase: SupabaseClient<Database>,
): AppSettingsRepository {
  return {
    async get() {
      const { data, error, status } = await supabase.from('app_settings').select(COLUMNS).single();
      if (error) {
        throw fromPostgrestError(error, status);
      }
      return toAppSettings(data);
    },

    async update(change) {
      // Csak a megadott mezőket küldjük el (a többit nem írjuk felül)
      const patch: AppSettingsUpdate = {};
      if (change.maintenanceMode !== undefined) {
        patch.maintenance_mode = change.maintenanceMode;
      }

      const { data, error, status } = await supabase
        .from('app_settings')
        .update(patch)
        .eq('id', true)
        .select(COLUMNS)
        .maybeSingle();
      if (error) {
        throw fromPostgrestError(error, status);
      }
      // Ha nem admin (vagy nincs 2FA), az RLS miatt egy sor sem változik: hibát nem kapunk,
      // csak üres választ. Ezt itt fordítjuk „nincs jogosultság” hibára.
      if (!data) {
        throw new AppError('FORBIDDEN', 'not_admin');
      }
      return toAppSettings(data);
    },
  };
}
