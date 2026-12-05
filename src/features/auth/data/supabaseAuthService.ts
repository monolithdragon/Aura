import {
  isAuthRetryableFetchError,
  type Session,
  type SupabaseClient,
} from '@supabase/supabase-js';

import { AppError } from '@/core/errors/AppError';
import { createLogger } from '@/core/logger/logger';
import type { Database } from '@/infrastructure/supabase/database.types';
import { fromAuthError } from '@/infrastructure/supabase/errors';

import type { AuthService, RestoredSession, SessionUser } from '../domain/AuthService';
import { readAssuranceLevel } from './accessToken';

const logger = createLogger('AuthService');

/**
 * Legfeljebb ennyit várunk a mentett munkamenet visszaállítására. Ha a belépőjegy lejárt, és
 * nincs internet, a Supabase kb. 25 másodpercig próbálkozna, és addig a splash látszana.
 */
const RESTORE_TIMEOUT_MS = 5000;

const UNREACHABLE: RestoredSession = { status: 'unreachable' };

/** A `promise` eredménye, vagy ha `ms` ezredmásodpercen belül nem érkezik meg, a `fallback`. */
function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<T>((resolve) => {
    timer = setTimeout(() => resolve(fallback), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/** A Supabase munkamenetéből a számunkra fontos rész: ki van bent, és milyen erős a belépése. */
function toSessionUser(session: Session): SessionUser {
  return { id: session.user.id, aal: readAssuranceLevel(session.access_token) };
}

/**
 * Az AuthService megvalósítása Supabase Authtal. A munkamenetet a Supabase kliens
 * menti a telefonra (titkosítva, lásd secureSessionStorage.ts) és újítja meg.
 */
export function createSupabaseAuthService(supabase: SupabaseClient<Database>): AuthService {
  async function loadSession(): Promise<RestoredSession> {
    try {
      const { data, error } = await supabase.auth.getSession();
      if (data.session) {
        const user = toSessionUser(data.session);
        return { status: 'signedIn', userId: user.id, aal: user.aal };
      }
      // Van mentett munkamenet, de lejárt, és a megújításhoz nem érjük el a szervert.
      // A Supabase ilyenkor is null-t ad, de a munkamenetet megtartja: NEM jelentkeztetünk ki.
      if (isAuthRetryableFetchError(error)) {
        return UNREACHABLE;
      }
      if (error) {
        // Pl. a szerver már nem ismeri a fiókot: a Supabase törölte a munkamenetet
        logger.warn('A mentett munkamenet nem állítható vissza', { code: error.code });
      }
      return { status: 'signedOut' };
    } catch (error) {
      // Pl. a kulcstár nem érhető el. Biztonságosabb újrapróbálni, mint új fiókot nyitni.
      logger.error('A mentett munkamenet nem tölthető be', { error });
      return UNREACHABLE;
    }
  }

  return {
    restoreSession() {
      // Ha az időkorlát lejár, a Supabase a háttérben tovább próbálkozik. Ha később sikerül,
      // az onUserChange szól, és az app magától továbblép a hibaképernyőről.
      return withTimeout(loadSession(), RESTORE_TIMEOUT_MS, UNREACHABLE);
    },

    onUserChange(listener) {
      const { data } = supabase.auth.onAuthStateChange((event, session) => {
        // A kezdő állapotot a restoreSession() adja, mert csak az jelzi a hálózati hibát
        if (event === 'INITIAL_SESSION') {
          return;
        }
        // Belépés, kilépés, 2FA (MFA_CHALLENGE_VERIFIED) és a belépőjegy megújítása is ide fut
        listener(session ? toSessionUser(session) : null);
      });
      return () => data.subscription.unsubscribe();
    },

    async signInAnonymously() {
      const { data, error } = await supabase.auth.signInAnonymously();
      if (error) {
        throw fromAuthError(error);
      }
      if (!data.user) {
        throw new AppError('UNKNOWN', 'Az anonim belépés nem adott vissza felhasználót.');
      }
      return data.user.id;
    },

    async signInWithPassword(email, password) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        throw fromAuthError(error);
      }
      return data.user.id;
    },

    async signOut() {
      // 'local': csak ezen a telefonon lép ki (a 'global' minden eszközén kiléptetné)
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) {
        // A telefonról ilyenkor is törlődik a munkamenet, csak a szerver nem tudott róla
        logger.warn('A kijelentkezést a szerver nem igazolta vissza', { code: error.code });
      }
    },
  };
}
