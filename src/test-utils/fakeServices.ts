import type { Services } from '@/core/di/ServiceProvider';
import { AppError } from '@/core/errors/AppError';
import type { RestoredSession } from '@/features/auth/domain/AuthService';
import { DisplayNameError } from '@/features/profile/domain/displayName';
import type { Profile } from '@/features/profile/domain/Profile';

/** Egy tesztprofil. Alapból egy anonim felhasználó, akinek már van neve. */
export function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return { id: 'user-1', role: 'anonymous', displayName: 'Csendes Bagoly', ...overrides };
}

export type FakeServicesOptions = {
  /** Ki van bejelentkezve induláskor (alapból senki) */
  signedInAs?: Profile;
  /** További felhasználók a „szerveren” (pl. hogy egy név már foglalt legyen) */
  otherProfiles?: Profile[];
};

/** A „szerveren” foglalt nevek (a valódi lista az adatbázisban van). */
const RESERVED_NAMES = ['admin', 'aura'];

/**
 * Az app szolgáltatásai memóriában működő változatban, tesztekhez: egy apró „szerver”,
 * hálózat és Supabase nélkül. Ugyanazokat az interfészeket valósítja meg, mint a valódi.
 *
 * Minden metódus `jest.fn`, így a teszt ellenőrizheti a hívásokat, és egy-egy hívásra
 * felülírhatja a viselkedést, pl.:
 * `services.profiles.updateDisplayName.mockRejectedValueOnce(new AppError('NETWORK', '…'))`.
 */
export function createFakeServices({ signedInAs, otherProfiles = [] }: FakeServicesOptions = {}) {
  const profiles = new Map<string, Profile>();
  for (const profile of [...otherProfiles, ...(signedInAs ? [signedInAs] : [])]) {
    profiles.set(profile.id, profile);
  }
  let currentUserId = signedInAs?.id ?? null;
  let nextUserNumber = 1;
  const listeners = new Set<(userId: string | null) => void>();

  /** Belépés vagy kilépés: szól a feliratkozóknak (mint a Supabase onAuthStateChange). */
  function setCurrentUser(userId: string | null) {
    currentUserId = userId;
    listeners.forEach((listener) => listener(userId));
  }

  const auth = {
    restoreSession: jest.fn(async (): Promise<RestoredSession> =>
      currentUserId ? { status: 'signedIn', userId: currentUserId } : { status: 'signedOut' },
    ),
    onUserChange: jest.fn((listener: (userId: string | null) => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    }),
    signInAnonymously: jest.fn(async () => {
      const id = `anon-${nextUserNumber++}`;
      // A valódi szerveren ezt a trigger csinálja (6. feladat)
      profiles.set(id, { id, role: 'anonymous', displayName: null });
      setCurrentUser(id);
      return id;
    }),
    signOut: jest.fn(async () => {
      setCurrentUser(null);
    }),
  };

  const profileRepository = {
    getProfile: jest.fn(async (userId: string) => profiles.get(userId) ?? null),
    updateDisplayName: jest.fn(async (name: string) => {
      const me = currentUserId ? profiles.get(currentUserId) : undefined;
      if (!me) {
        throw new AppError('UNAUTHORIZED', 'not_authenticated');
      }
      if (RESERVED_NAMES.includes(name.toLowerCase())) {
        throw new DisplayNameError('reserved');
      }
      const taken = [...profiles.values()].some(
        (other) => other.id !== me.id && other.displayName?.toLowerCase() === name.toLowerCase(),
      );
      if (taken) {
        throw new DisplayNameError('taken');
      }
      profiles.set(me.id, { ...me, displayName: name });
      return name;
    }),
  };

  return { auth, profiles: profileRepository } satisfies Services;
}

export type FakeServices = ReturnType<typeof createFakeServices>;
