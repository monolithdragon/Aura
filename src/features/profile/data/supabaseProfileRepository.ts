import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/infrastructure/supabase/database.types';
import { fromPostgrestError } from '@/infrastructure/supabase/errors';

import { DisplayNameError, type DisplayNameProblem } from '../domain/displayName';
import type { ProfileRepository } from '../domain/Profile';

/** A szerver hibaüzenetei (az `update_display_name` függvényből) → a mi problémakódjaink. */
const SERVER_PROBLEMS: Record<string, DisplayNameProblem> = {
  display_name_invalid: 'invalid',
  display_name_reserved: 'reserved',
  display_name_taken: 'taken',
};

/**
 * A ProfileRepository megvalósítása Supabase-zel. Itt (és csak itt) fordítjuk le az
 * adatbázis oszlopneveit (`display_name`) az app fogalmaira (`displayName`).
 */
export function createSupabaseProfileRepository(
  supabase: SupabaseClient<Database>,
): ProfileRepository {
  return {
    async getProfile(userId) {
      const { data, error, status } = await supabase
        .from('profiles')
        .select('id, role, display_name, is_active, bio')
        .eq('id', userId)
        // 0 sor esetén null-t ad (a `.single()` hibát dobna)
        .maybeSingle();
      if (error) {
        throw fromPostgrestError(error, status);
      }
      return data
        ? {
            id: data.id,
            role: data.role,
            displayName: data.display_name,
            isActive: data.is_active,
            bio: data.bio,
          }
        : null;
    },

    async updateDisplayName(name) {
      const { data, error, status } = await supabase.rpc('update_display_name', {
        new_name: name,
      });
      if (error) {
        const problem = SERVER_PROBLEMS[error.message];
        throw problem ? new DisplayNameError(problem, error) : fromPostgrestError(error, status);
      }
      return data;
    },

    async updateBio(bio) {
      const { data, error, status } = await supabase.rpc('update_bio', { new_bio: bio });
      if (error) {
        throw fromPostgrestError(error, status);
      }
      // A generált típus szerint mindig szöveg, de törléskor null jön
      return data ?? null;
    },
  };
}
