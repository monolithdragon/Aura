import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/infrastructure/supabase/database.types';
import { fromAuthError } from '@/infrastructure/supabase/errors';

import type { TwoFactorService } from '../domain/TwoFactorService';

/** Ezen a néven jelenik meg a fiók a hitelesítő appban (pl. „Aura: host@pelda.hu”). */
const TOTP_ISSUER = 'Aura';

/**
 * A TwoFactorService megvalósítása a Supabase MFA (többlépcsős azonosítás) API-jával.
 * A Supabase „faktornak” hívja a beállított hitelesítő appot.
 */
export function createSupabaseTwoFactorService(
  supabase: SupabaseClient<Database>,
): TwoFactorService {
  /** A felhasználó faktorai. A szervertől kéri le, így mindig friss (pl. admin általi törlés után). */
  async function listFactors() {
    const { data, error } = await supabase.auth.mfa.listFactors();
    if (error) {
      throw fromAuthError(error);
    }
    return data;
  }

  return {
    async getVerifiedFactorId() {
      // A `totp` lista csak az igazolt (beállítás után kóddal megerősített) faktorokat tartalmazza
      const { totp } = await listFactors();
      return totp[0]?.id ?? null;
    },

    async startEnrollment() {
      // Egy félbehagyott (igazolatlan) beállítás útban van: amíg létezik, a Supabase nem enged
      // újat (mfa_factor_name_conflict). Ezért előbb töröljük.
      const { all } = await listFactors();
      for (const factor of all) {
        if (factor.status === 'unverified') {
          const { error } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
          if (error) {
            throw fromAuthError(error);
          }
        }
      }

      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        issuer: TOTP_ISSUER,
      });
      if (error) {
        throw fromAuthError(error);
      }
      return { factorId: data.id, secret: data.totp.secret, uri: data.totp.uri };
    },

    async verify(factorId, code) {
      // Kihívás (challenge) és ellenőrzés egy lépésben. Siker után a Supabase kliens új,
      // aal2-es belépőjegyet ment, és MFA_CHALLENGE_VERIFIED eseményt küld.
      const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
      if (error) {
        throw fromAuthError(error);
      }
    },
  };
}
