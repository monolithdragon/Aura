import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/infrastructure/supabase/database.types';
import { fromPostgrestError } from '@/infrastructure/supabase/errors';

import type { HostDirectory, HostProfile } from '../domain/HostDirectory';

/** A Postgres hibakódja, ha egy azonosító nem érvényes uuid (pl. `/hosts/abc`). */
const INVALID_UUID = '22P02';

/** A host profiljából ennyit kérünk le (a hostlistának ennyi kell). */
const HOST_COLUMNS = 'id, display_name, bio';

type HostRow = Pick<Database['public']['Tables']['profiles']['Row'], 'id' | 'display_name' | 'bio'>;

function toHostProfile(row: HostRow): HostProfile {
  return {
    id: row.id,
    // A lekérdezés kiszűri a név nélkülieket, a típus ezt nem tudja
    displayName: row.display_name ?? '',
    bio: row.bio,
  };
}

/**
 * A HostDirectory megvalósítása Supabase-zel: egyszerű lekérdezés a `profiles` táblából.
 *
 * Hogy kit láthat a felhasználó, azt az RLS dönti el. A szűrés (aktív host vagy admin, névvel)
 * azért kell itt is, mert a profilok szabálya mást is megenged: a saját profilt, és a
 * beszélgetőtársakét (pl. azóta letiltott hostét).
 */
export function createSupabaseHostDirectory(supabase: SupabaseClient<Database>): HostDirectory {
  /** Az aktív hostok (és az admin), akiknek van nevük: ugyanaz, mint a szerveren. */
  const activeHosts = () =>
    supabase
      .from('profiles')
      .select(HOST_COLUMNS)
      .in('role', ['host', 'admin'])
      .eq('is_active', true)
      .not('display_name', 'is', null);

  return {
    async listHosts() {
      const { data, error, status } = await activeHosts().order('display_name');
      if (error) {
        throw fromPostgrestError(error, status);
      }
      return data.map(toHostProfile);
    },

    async getHost(hostId) {
      const { data, error, status } = await activeHosts().eq('id', hostId).maybeSingle();
      if (error) {
        // Nem is azonosító (pl. egy elgépelt mélylinkben): nincs ilyen host
        if (error.code === INVALID_UUID) {
          return null;
        }
        throw fromPostgrestError(error, status);
      }
      return data ? toHostProfile(data) : null;
    },
  };
}
