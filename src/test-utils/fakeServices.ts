import type { Services } from '@/core/di/ServiceProvider';
import { AppError } from '@/core/errors/AppError';
import type {
  AssuranceLevel,
  RestoredSession,
  SessionUser,
} from '@/features/auth/domain/AuthService';
import { DisplayNameError } from '@/features/profile/domain/displayName';
import type { Profile } from '@/features/profile/domain/Profile';

/** Egy tesztprofil. Alapból egy anonim felhasználó, akinek már van neve. */
export function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return { id: 'user-1', role: 'anonymous', displayName: 'Csendes Bagoly', ...overrides };
}

/** Az „ál” hitelesítő app titkos kulcsa és az egyetlen kód, amit a „szerver” elfogad. */
export const FAKE_TOTP_SECRET = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
export const FAKE_TOTP_CODE = '123456';

/** Egy munkatársi fiók a „szerveren”: e-mail-cím, jelszó és a profilja. */
export type FakeStaffAccount = {
  email: string;
  password: string;
  profile: Profile;
  /** Be van-e már állítva a hitelesítő app (2FA). Alapból nincs */
  twoFactor?: boolean;
};

/** Egy host (2FA nélkül), a tesztekben ezzel lehet belépni. */
export function makeStaffAccount(overrides: Partial<FakeStaffAccount> = {}): FakeStaffAccount {
  return {
    email: 'host@aura.test',
    password: 'jelszo-12345',
    profile: makeProfile({ id: 'host-1', role: 'host', displayName: 'Napsugár' }),
    ...overrides,
  };
}

export type FakeServicesOptions = {
  /** Ki van bejelentkezve induláskor (alapból senki) */
  signedInAs?: Profile;
  /** A bejelentkezett felhasználó belépésének erőssége (alapból aal1; 2FA után aal2) */
  aal?: AssuranceLevel;
  /** További felhasználók a „szerveren” (pl. hogy egy név már foglalt legyen) */
  otherProfiles?: Profile[];
  /** Munkatársi fiókok, amelyekkel e-mail-címmel és jelszóval be lehet lépni */
  staff?: FakeStaffAccount[];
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
export function createFakeServices({
  signedInAs,
  aal = 'aal1',
  otherProfiles = [],
  staff = [],
}: FakeServicesOptions = {}) {
  const profiles = new Map<string, Profile>();
  for (const profile of [
    ...otherProfiles,
    ...staff.map((account) => account.profile),
    ...(signedInAs ? [signedInAs] : []),
  ]) {
    profiles.set(profile.id, profile);
  }
  // Kinek van már beállított hitelesítő appja
  const verifiedFactors = new Set(
    staff.filter((account) => account.twoFactor).map((account) => account.profile.id),
  );
  let currentUser: SessionUser | null = signedInAs ? { id: signedInAs.id, aal } : null;
  let nextUserNumber = 1;
  const listeners = new Set<(user: SessionUser | null) => void>();

  /** Belépés, kilépés vagy 2FA: szól a feliratkozóknak (mint a Supabase onAuthStateChange). */
  function setCurrentUser(user: SessionUser | null) {
    currentUser = user;
    listeners.forEach((listener) => listener(user));
  }

  /** A bejelentkezett felhasználó, vagy hiba, ha nincs ilyen. */
  function requireUser(): SessionUser {
    if (!currentUser) {
      throw new AppError('UNAUTHORIZED', 'not_authenticated');
    }
    return currentUser;
  }

  const auth = {
    restoreSession: jest.fn(async (): Promise<RestoredSession> =>
      currentUser
        ? { status: 'signedIn', userId: currentUser.id, aal: currentUser.aal }
        : { status: 'signedOut' },
    ),
    onUserChange: jest.fn((listener: (user: SessionUser | null) => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    }),
    signInAnonymously: jest.fn(async () => {
      const id = `anon-${nextUserNumber++}`;
      // A valódi szerveren ezt a trigger csinálja (6. feladat)
      profiles.set(id, { id, role: 'anonymous', displayName: null });
      setCurrentUser({ id, aal: 'aal1' });
      return id;
    }),
    signInWithPassword: jest.fn(async (email: string, password: string) => {
      const account = staff.find((item) => item.email === email && item.password === password);
      if (!account) {
        throw new AppError('UNAUTHORIZED', 'invalid_credentials');
      }
      // Jelszóval a belépés még csak aal1: a 2FA kód emeli aal2-re
      setCurrentUser({ id: account.profile.id, aal: 'aal1' });
      return account.profile.id;
    }),
    signOut: jest.fn(async () => {
      setCurrentUser(null);
    }),
  };

  const twoFactor = {
    getVerifiedFactorId: jest.fn(async () => {
      const user = requireUser();
      return verifiedFactors.has(user.id) ? `factor-${user.id}` : null;
    }),
    startEnrollment: jest.fn(async () => {
      const user = requireUser();
      return {
        factorId: `factor-${user.id}`,
        secret: FAKE_TOTP_SECRET,
        uri: `otpauth://totp/Aura:${user.id}?secret=${FAKE_TOTP_SECRET}&issuer=Aura`,
      };
    }),
    verify: jest.fn(async (_factorId: string, code: string) => {
      const user = requireUser();
      if (code !== FAKE_TOTP_CODE) {
        throw new AppError('VALIDATION', 'mfa_verification_failed');
      }
      verifiedFactors.add(user.id);
      setCurrentUser({ id: user.id, aal: 'aal2' });
    }),
  };

  const profileRepository = {
    getProfile: jest.fn(async (userId: string) => profiles.get(userId) ?? null),
    updateDisplayName: jest.fn(async (name: string) => {
      const me = currentUser ? profiles.get(currentUser.id) : undefined;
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

  return { auth, twoFactor, profiles: profileRepository } satisfies Services;
}

export type FakeServices = ReturnType<typeof createFakeServices>;
