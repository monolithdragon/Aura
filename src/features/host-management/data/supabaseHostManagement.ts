import type { SupabaseClient } from '@supabase/supabase-js';

import { DisplayNameError, type DisplayNameProblem } from '@/features/profile/domain/displayName';
import type { Database } from '@/infrastructure/supabase/database.types';
import { fromFunctionsError, fromPostgrestError } from '@/infrastructure/supabase/errors';

import {
  type HostAccount,
  type HostManagement,
  NewHostError,
  type NewHostProblem,
} from '../domain/HostManagement';

/** Az `admin_hosts` függvény egy sora, ahogy a szervertől jön. */
type HostRow = Database['public']['Functions']['admin_hosts']['Returns'][number];

/** Az `admin-create-host` Edge Function hibakódjai → a mi problémakódjaink. */
const NEW_HOST_PROBLEMS: Record<string, NewHostProblem> = {
  email_invalid: 'emailInvalid',
  email_taken: 'emailTaken',
  weak_password: 'weakPassword',
};

const DISPLAY_NAME_PROBLEMS: Record<string, DisplayNameProblem> = {
  display_name_invalid: 'invalid',
  display_name_reserved: 'reserved',
  display_name_taken: 'taken',
};

/**
 * Egy host az app fogalmaira fordítva. A generált típus szerint minden mező kötelező, de a
 * név és az utolsó belépés lehet üres, ezért ott `??` áll.
 */
function toHostAccount(row: HostRow): HostAccount {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name ?? '',
    isActive: row.is_active,
    twoFactorEnabled: row.two_factor_enabled,
    createdAt: row.created_at,
    lastSignInAt: row.last_sign_in_at ?? null,
  };
}

/**
 * A HostManagement megvalósítása Supabase-zel.
 *
 * - A lista, a letiltás és a 2FA visszaállítása szerveroldali függvény (RPC): mindegyik maga
 *   ellenőrzi, hogy admin hívja-e, 2FA-val (ha nem: 403, abból `AppError('FORBIDDEN')`).
 * - Az új host az `admin-create-host` Edge Function: a fiók létrehozásához a Supabase titkos
 *   kulcsa kell, ami nem lehet az appban.
 */
export function createSupabaseHostManagement(supabase: SupabaseClient<Database>): HostManagement {
  return {
    async listHosts() {
      const { data, error, status } = await supabase.rpc('admin_hosts');
      if (error) {
        throw fromPostgrestError(error, status);
      }
      return data.map(toHostAccount);
    },

    async createHost(host) {
      const { data, error } = await supabase.functions.invoke<{ id: string }>('admin-create-host', {
        body: host,
      });
      if (error || !data) {
        const appError = await fromFunctionsError(error);
        const problem = NEW_HOST_PROBLEMS[appError.message];
        if (problem) {
          throw new NewHostError(problem, appError);
        }
        const nameProblem = DISPLAY_NAME_PROBLEMS[appError.message];
        if (nameProblem) {
          throw new DisplayNameError(nameProblem, appError);
        }
        throw appError;
      }
      return data.id;
    },

    async setActive(hostId, active) {
      const { error, status } = await supabase.rpc('admin_set_host_active', {
        host_id: hostId,
        active,
      });
      if (error) {
        throw fromPostgrestError(error, status);
      }
    },

    async resetTwoFactor(hostId) {
      const { error, status } = await supabase.rpc('admin_reset_host_two_factor', {
        host_id: hostId,
      });
      if (error) {
        throw fromPostgrestError(error, status);
      }
    },
  };
}
