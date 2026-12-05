import {
  AuthApiError,
  type AuthChangeEvent,
  AuthRetryableFetchError,
  type Session,
  type SupabaseClient,
} from '@supabase/supabase-js';

import type { Database } from '@/infrastructure/supabase/database.types';
import { makeAccessToken } from '@/test-utils/accessToken';

import { createSupabaseAuthService } from './supabaseAuthService';

/** A `getSession()` válaszának alakja. */
type SessionResponse = { data: { session: Session | null }; error: unknown };

/** Az `onAuthStateChange`-nek átadott függvény. */
type AuthListener = (event: AuthChangeEvent, session: Session | null) => void;

/** Egy munkamenet a megadott felhasználóval és belépési erősséggel. */
function sessionOf(userId: string, aal: 'aal1' | 'aal2' = 'aal1'): Session {
  return { user: { id: userId }, access_token: makeAccessToken({ sub: userId, aal }) } as Session;
}

/** Egy „ál” Supabase kliens: a metódusai azt adják, amit a teszt kér. */
function fakeSupabase(getSession: () => Promise<SessionResponse> = async () => noSession) {
  const listeners: AuthListener[] = [];
  const auth = {
    getSession: jest.fn(getSession),
    onAuthStateChange: jest.fn((listener: AuthListener) => {
      listeners.push(listener);
      return { data: { subscription: { unsubscribe: jest.fn() } } };
    }),
    signInWithPassword: jest.fn(),
  };
  const service = createSupabaseAuthService({ auth } as unknown as SupabaseClient<Database>);
  /** A Supabase kliens eseményt küld (pl. belépés után). */
  const emit = (event: AuthChangeEvent, session: Session | null) =>
    listeners.forEach((listener) => listener(event, session));
  return { service, auth, emit };
}

const noSession: SessionResponse = { data: { session: null }, error: null };

describe('supabaseAuthService.restoreSession', () => {
  it('mentett munkamenettel: bejelentkezve, a belépés erősségével', async () => {
    const { service } = fakeSupabase(async () => ({
      data: { session: sessionOf('user-1') },
      error: null,
    }));

    await expect(service.restoreSession()).resolves.toEqual({
      status: 'signedIn',
      userId: 'user-1',
      aal: 'aal1',
    });
  });

  it('2FA-val mentett munkamenet: aal2 (újraindítás után nem kell újra a kód)', async () => {
    const { service } = fakeSupabase(async () => ({
      data: { session: sessionOf('host-1', 'aal2') },
      error: null,
    }));

    await expect(service.restoreSession()).resolves.toEqual({
      status: 'signedIn',
      userId: 'host-1',
      aal: 'aal2',
    });
  });

  it('munkamenet nélkül: kijelentkezve', async () => {
    const { service } = fakeSupabase(async () => noSession);

    await expect(service.restoreSession()).resolves.toEqual({ status: 'signedOut' });
  });

  it('a szerver elutasította a megújítást (pl. törölt fiók): kijelentkezve', async () => {
    const error = new AuthApiError('Invalid Refresh Token', 400, 'refresh_token_not_found');
    const { service } = fakeSupabase(async () => ({ data: { session: null }, error }));

    await expect(service.restoreSession()).resolves.toEqual({ status: 'signedOut' });
  });

  it('hálózati hiba: NEM jelentkeztet ki, hanem „nem elérhető”', async () => {
    const error = new AuthRetryableFetchError('fetch failed', 0);
    const { service } = fakeSupabase(async () => ({ data: { session: null }, error }));

    await expect(service.restoreSession()).resolves.toEqual({ status: 'unreachable' });
  });

  it('ha 5 másodperc alatt nincs válasz: „nem elérhető” (nem vár tovább)', async () => {
    jest.useFakeTimers();
    try {
      // Egy soha véget nem érő betöltés (offline a Supabase ~25 mp-ig próbálkozna)
      const { service } = fakeSupabase(() => new Promise(() => {}));

      const result = service.restoreSession();
      await jest.advanceTimersByTimeAsync(5000);

      await expect(result).resolves.toEqual({ status: 'unreachable' });
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('supabaseAuthService.onUserChange', () => {
  it('belépéskor, 2FA után és kilépéskor szól, a belépés erősségével', () => {
    const { service, emit } = fakeSupabase();
    const listener = jest.fn();
    service.onUserChange(listener);

    emit('SIGNED_IN', sessionOf('host-1'));
    emit('MFA_CHALLENGE_VERIFIED', sessionOf('host-1', 'aal2'));
    emit('SIGNED_OUT', null);

    expect(listener.mock.calls).toEqual([
      [{ id: 'host-1', aal: 'aal1' }],
      [{ id: 'host-1', aal: 'aal2' }],
      [null],
    ]);
  });

  it('a kezdő eseményt (INITIAL_SESSION) kihagyja: azt a restoreSession adja', () => {
    const { service, emit } = fakeSupabase();
    const listener = jest.fn();
    service.onUserChange(listener);

    emit('INITIAL_SESSION', null);

    expect(listener).not.toHaveBeenCalled();
  });
});

describe('supabaseAuthService.signInWithPassword', () => {
  it('sikeres belépéskor a felhasználó azonosítóját adja', async () => {
    const { service, auth } = fakeSupabase();
    auth.signInWithPassword.mockResolvedValue({ data: { user: { id: 'host-1' } }, error: null });

    await expect(service.signInWithPassword('host@aura.test', 'jelszo-12345')).resolves.toBe(
      'host-1',
    );
    expect(auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'host@aura.test',
      password: 'jelszo-12345',
    });
  });

  it('hibás e-mail-cím vagy jelszó: UNAUTHORIZED', async () => {
    const { service, auth } = fakeSupabase();
    auth.signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: new AuthApiError('Invalid login credentials', 400, 'invalid_credentials'),
    });

    await expect(service.signInWithPassword('host@aura.test', 'rossz')).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });
  });
});
