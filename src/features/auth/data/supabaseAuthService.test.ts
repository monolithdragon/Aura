import {
  AuthApiError,
  AuthRetryableFetchError,
  type Session,
  type SupabaseClient,
} from '@supabase/supabase-js';

import type { Database } from '@/infrastructure/supabase/database.types';

import { createSupabaseAuthService } from './supabaseAuthService';

/** A `getSession()` válaszának alakja. */
type SessionResponse = { data: { session: Session | null }; error: unknown };

/** Egy „ál” Supabase kliens: a `getSession()` azt adja, amit a teszt kér. */
function serviceWith(getSession: () => Promise<SessionResponse>) {
  const supabase = { auth: { getSession: jest.fn(getSession) } };
  return createSupabaseAuthService(supabase as unknown as SupabaseClient<Database>);
}

const session = { user: { id: 'user-1' } } as Session;

describe('supabaseAuthService.restoreSession', () => {
  it('mentett munkamenettel: bejelentkezve', async () => {
    const auth = serviceWith(async () => ({ data: { session }, error: null }));

    await expect(auth.restoreSession()).resolves.toEqual({ status: 'signedIn', userId: 'user-1' });
  });

  it('munkamenet nélkül: kijelentkezve', async () => {
    const auth = serviceWith(async () => ({ data: { session: null }, error: null }));

    await expect(auth.restoreSession()).resolves.toEqual({ status: 'signedOut' });
  });

  it('a szerver elutasította a megújítást (pl. törölt fiók): kijelentkezve', async () => {
    const error = new AuthApiError('Invalid Refresh Token', 400, 'refresh_token_not_found');
    const auth = serviceWith(async () => ({ data: { session: null }, error }));

    await expect(auth.restoreSession()).resolves.toEqual({ status: 'signedOut' });
  });

  it('hálózati hiba: NEM jelentkeztet ki, hanem „nem elérhető”', async () => {
    const error = new AuthRetryableFetchError('fetch failed', 0);
    const auth = serviceWith(async () => ({ data: { session: null }, error }));

    await expect(auth.restoreSession()).resolves.toEqual({ status: 'unreachable' });
  });

  it('ha 5 másodperc alatt nincs válasz: „nem elérhető” (nem vár tovább)', async () => {
    jest.useFakeTimers();
    try {
      // Egy soha véget nem érő betöltés (offline a Supabase ~25 mp-ig próbálkozna)
      const auth = serviceWith(() => new Promise(() => {}));

      const result = auth.restoreSession();
      await jest.advanceTimersByTimeAsync(5000);

      await expect(result).resolves.toEqual({ status: 'unreachable' });
    } finally {
      jest.useRealTimers();
    }
  });
});
