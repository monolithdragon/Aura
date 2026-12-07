import type { Services } from '@/core/di/ServiceProvider';
import { AppError } from '@/core/errors/AppError';
import {
  AUDIT_LOG_PAGE_SIZE,
  type AdminOverview,
  type AuditEntry,
} from '@/features/admin/domain/AdminRepository';
import type { AppSettings, AppSettingsChange } from '@/features/app-settings/domain/AppSettings';
import type {
  AssuranceLevel,
  RestoredSession,
  SessionUser,
} from '@/features/auth/domain/AuthService';
import type { Conversation } from '@/features/chat/domain/Conversation';
import type { HostProfile } from '@/features/host-directory/domain/HostDirectory';
import {
  type HostAccount,
  type NewHost,
  NewHostError,
} from '@/features/host-management/domain/HostManagement';
import { DisplayNameError } from '@/features/profile/domain/displayName';
import { isStaffRole, type Profile } from '@/features/profile/domain/Profile';

/** Egy tesztprofil. Alapból egy anonim felhasználó, akinek már van neve. */
export function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: 'user-1',
    role: 'anonymous',
    displayName: 'Csendes Bagoly',
    isActive: true,
    bio: null,
    ...overrides,
  };
}

/** Egy naplóbejegyzés a tesztekhez. Alapból: valaki SQL-ből hosttá tett egy felhasználót. */
export function makeAuditEntry(overrides: Partial<AuditEntry> = {}): AuditEntry {
  return {
    id: 1,
    createdAt: '2026-12-05T14:30:00Z',
    actorId: null,
    actorName: null,
    table: 'profiles',
    recordId: 'host-1',
    action: 'UPDATE',
    oldData: { id: 'host-1', role: 'anonymous', display_name: 'Napsugár' },
    newData: { id: 'host-1', role: 'host', display_name: 'Napsugár' },
    ...overrides,
  };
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

/** Egy host (2FA nélkül), a tesztekben ezzel lehet belépni. Az admin hostlistájában is látszik. */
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
  /**
   * Munkatársi fiókok, amelyekkel e-mail-címmel és jelszóval be lehet lépni. A hostok az admin
   * hostlistájában is megjelennek, és az admin újakat is létrehozhat (9b. feladat).
   */
  staff?: FakeStaffAccount[];
  /** Be van-e kapcsolva a karbantartási mód (alapból nincs) */
  maintenanceMode?: boolean;
  /** A napló bejegyzései induláskor (alapból üres) */
  auditLog?: AuditEntry[];
  /** A beszélgetések induláskor (alapból egy sincs) */
  conversations?: Conversation[];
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
  maintenanceMode = false,
  auditLog = [],
  conversations = [],
}: FakeServicesOptions = {}) {
  const profiles = new Map<string, Profile>();
  for (const profile of [
    ...otherProfiles,
    ...staff.map((account) => account.profile),
    ...(signedInAs ? [signedInAs] : []),
  ]) {
    profiles.set(profile.id, profile);
  }
  // A munkatársi fiókok (az admin újakat is létrehozhat)
  const staffAccounts = [...staff];
  // Ki mikor lépett be utoljára jelszóval
  const lastSignIns = new Map<string, string>();
  // Kinek van már beállított hitelesítő appja
  const verifiedFactors = new Set(
    staff.filter((account) => account.twoFactor).map((account) => account.profile.id),
  );
  let currentUser: SessionUser | null = signedInAs ? { id: signedInAs.id, aal } : null;
  let settings: AppSettings = { maintenanceMode, updatedAt: '2026-12-05T12:00:00Z' };
  // A napló, a legújabb bejegyzés elöl (mint a szerveren)
  const auditEntries = [...auditLog].sort((a, b) => b.id - a.id);
  // A beszélgetések (az anonim felhasználó újakat indíthat)
  const conversationList = [...conversations];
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

  /** Csak az admin, 2FA-val (mint a szerveren a private.require_admin), különben hiba. */
  function requireAdmin(): SessionUser {
    const user = requireUser();
    if (profiles.get(user.id)?.role !== 'admin' || user.aal !== 'aal2') {
      throw new AppError('FORBIDDEN', 'forbidden');
    }
    return user;
  }

  /**
   * Beszélgethet-e (mint a szerveren a private.is_active_user): az anonim felhasználó, ha nincs
   * letiltva, a munkatárs, ha nincs letiltva és 2FA-val lépett be.
   */
  function canChat(user: SessionUser): boolean {
    const me = profiles.get(user.id);
    return Boolean(me?.isActive && (me.role === 'anonymous' || user.aal === 'aal2'));
  }

  /** A hostlista: az aktív hostok (és az admin), akiknek van nevük, név szerint. */
  function activeHosts(): HostProfile[] {
    return [...profiles.values()]
      .filter((profile) => isStaffRole(profile.role) && profile.isActive && profile.displayName)
      .map((profile) => ({
        id: profile.id,
        displayName: profile.displayName ?? '',
        bio: profile.bio,
      }))
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
  }

  /** Egy host profilja, vagy hiba, ha nincs ilyen host (mint a szerveren). */
  function requireHost(hostId: string): Profile {
    const host = profiles.get(hostId);
    if (host?.role !== 'host') {
      throw new AppError('UNKNOWN', 'host_not_found');
    }
    return host;
  }

  /** Egy bejegyzés a napló elejére (a valódi szerveren triggerek és függvények írják). */
  function writeAuditEntry(
    actor: SessionUser,
    entry: Pick<AuditEntry, 'table' | 'recordId' | 'oldData' | 'newData'>,
  ) {
    auditEntries.unshift(
      makeAuditEntry({
        id: (auditEntries[0]?.id ?? 0) + 1,
        createdAt: new Date().toISOString(),
        actorId: actor.id,
        actorName: profiles.get(actor.id)?.displayName ?? null,
        action: 'UPDATE',
        ...entry,
      }),
    );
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
      profiles.set(id, { id, role: 'anonymous', displayName: null, isActive: true, bio: null });
      setCurrentUser({ id, aal: 'aal1' });
      return id;
    }),
    signInWithPassword: jest.fn(async (email: string, password: string) => {
      const account = staffAccounts.find(
        (item) => item.email === email && item.password === password,
      );
      if (!account) {
        throw new AppError('UNAUTHORIZED', 'invalid_credentials');
      }
      lastSignIns.set(account.profile.id, new Date().toISOString());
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
    updateBio: jest.fn(async (bio: string) => {
      const user = requireUser();
      const me = profiles.get(user.id);
      // Csak aktív munkatárs, 2FA-val (mint a szerveren)
      if (!me || !isStaffRole(me.role) || !me.isActive || user.aal !== 'aal2') {
        throw new AppError('FORBIDDEN', 'forbidden');
      }
      const saved = bio.trim() || null;
      profiles.set(me.id, { ...me, bio: saved });
      return saved;
    }),
  };

  const admin = {
    getOverview: jest.fn(async (): Promise<AdminOverview> => {
      requireAdmin();
      const all = [...profiles.values()];
      const anonymous = all.filter((profile) => profile.role === 'anonymous');
      const hosts = all.filter((profile) => profile.role === 'host');
      return {
        activeHosts: hosts.filter((host) => host.isActive).length,
        inactiveHosts: hosts.filter((host) => !host.isActive).length,
        anonymousUsers: anonymous.length,
        namedAnonymousUsers: anonymous.filter((profile) => profile.displayName).length,
        newAnonymousUsers7d: anonymous.length,
      };
    }),
    getAuditLog: jest.fn(async (beforeId?: number) => {
      requireAdmin();
      return auditEntries
        .filter((entry) => beforeId === undefined || entry.id < beforeId)
        .slice(0, AUDIT_LOG_PAGE_SIZE);
    }),
  };

  const appSettings = {
    get: jest.fn(async () => {
      requireUser();
      return settings;
    }),
    update: jest.fn(async (change: AppSettingsChange) => {
      const user = requireAdmin();
      const before = settings;
      settings = { ...settings, ...change, updatedAt: new Date().toISOString() };
      // A valódi szerveren ezt a naplózó trigger csinálja (6. feladat)
      writeAuditEntry(user, {
        table: 'app_settings',
        recordId: 'true',
        oldData: { id: true, maintenance_mode: before.maintenanceMode },
        newData: { id: true, maintenance_mode: settings.maintenanceMode },
      });
      return settings;
    }),
  };

  const hosts = {
    listHosts: jest.fn(async (): Promise<HostAccount[]> => {
      requireAdmin();
      return (
        staffAccounts
          .map((account) => profiles.get(account.profile.id) ?? account.profile)
          .filter((profile) => profile.role === 'host')
          .map((profile) => ({
            id: profile.id,
            email: staffAccounts.find((account) => account.profile.id === profile.id)?.email ?? '',
            displayName: profile.displayName ?? '',
            isActive: profile.isActive,
            twoFactorEnabled: verifiedFactors.has(profile.id),
            createdAt: '2026-12-01T10:00:00Z',
            lastSignInAt: lastSignIns.get(profile.id) ?? null,
          }))
          // Az aktívak elöl, név szerint (mint a szerveren)
          .sort(
            (a, b) =>
              Number(b.isActive) - Number(a.isActive) || a.displayName.localeCompare(b.displayName),
          )
      );
    }),
    createHost: jest.fn(async ({ displayName, email, password }: NewHost) => {
      const admin = requireAdmin();
      if (staffAccounts.some((account) => account.email === email)) {
        throw new NewHostError('emailTaken');
      }
      if (RESERVED_NAMES.includes(displayName.toLowerCase())) {
        throw new DisplayNameError('reserved');
      }
      const nameTaken = [...profiles.values()].some(
        (other) => other.displayName?.toLowerCase() === displayName.toLowerCase(),
      );
      if (nameTaken) {
        throw new DisplayNameError('taken');
      }
      const profile: Profile = {
        id: `host-${nextUserNumber++}`,
        role: 'host',
        displayName,
        isActive: true,
        bio: null,
      };
      profiles.set(profile.id, profile);
      staffAccounts.push({ email, password, profile });
      writeAuditEntry(admin, {
        table: 'profiles',
        recordId: profile.id,
        oldData: { id: profile.id, role: 'anonymous', display_name: null },
        newData: { id: profile.id, role: 'host', display_name: displayName },
      });
      return profile.id;
    }),
    setActive: jest.fn(async (hostId: string, active: boolean) => {
      const admin = requireAdmin();
      const host = requireHost(hostId);
      profiles.set(hostId, { ...host, isActive: active });
      writeAuditEntry(admin, {
        table: 'profiles',
        recordId: hostId,
        oldData: { id: hostId, display_name: host.displayName, is_active: host.isActive },
        newData: { id: hostId, display_name: host.displayName, is_active: active },
      });
    }),
    resetTwoFactor: jest.fn(async (hostId: string) => {
      const admin = requireAdmin();
      const host = requireHost(hostId);
      if (!verifiedFactors.delete(hostId)) {
        throw new AppError('UNKNOWN', 'two_factor_not_enabled');
      }
      writeAuditEntry(admin, {
        table: 'mfa_factors',
        recordId: hostId,
        oldData: { display_name: host.displayName, two_factor: true },
        newData: { display_name: host.displayName, two_factor: false },
      });
    }),
  };

  const hostDirectory = {
    listHosts: jest.fn(async () => {
      requireUser();
      return activeHosts();
    }),
    getHost: jest.fn(async (hostId: string) => {
      requireUser();
      return activeHosts().find((host) => host.id === hostId) ?? null;
    }),
  };

  const conversationRepository = {
    startDirect: jest.fn(async (hostId: string) => {
      const me = profiles.get(requireUser().id);
      // Csak aktív anonim felhasználó, aki már választott nevet (mint a szerveren)
      if (me?.role !== 'anonymous' || !me.isActive || !me.displayName) {
        throw new AppError('FORBIDDEN', 'forbidden');
      }
      if (!activeHosts().some((host) => host.id === hostId)) {
        throw new AppError('NOT_FOUND', 'host_not_found');
      }
      // Hostonként egy beszélgetés: ha már van, azt adja vissza
      const existing = conversationList.find(
        (item) => item.type === 'direct' && item.hostId === hostId && item.anonymousId === me.id,
      );
      if (existing) {
        return existing.id;
      }
      const conversation: Conversation = {
        id: `conversation-${conversationList.length + 1}`,
        type: 'direct',
        hostId,
        anonymousId: me.id,
        createdAt: new Date().toISOString(),
      };
      conversationList.push(conversation);
      return conversation.id;
    }),
    getConversation: jest.fn(async (conversationId: string) => {
      const user = requireUser();
      const conversation = conversationList.find((item) => item.id === conversationId);
      // Csak a tagjai látják, és csak ha beszélgethetnek (mint a szerveren az RLS)
      const isMember = conversation?.hostId === user.id || conversation?.anonymousId === user.id;
      return conversation && isMember && canChat(user) ? conversation : null;
    }),
  };

  return {
    auth,
    twoFactor,
    profiles: profileRepository,
    admin,
    appSettings,
    hosts,
    hostDirectory,
    conversations: conversationRepository,
  } satisfies Services;
}

export type FakeServices = ReturnType<typeof createFakeServices>;
