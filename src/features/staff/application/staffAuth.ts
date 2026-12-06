import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useServices } from '@/core/di/ServiceProvider';
import { AppError } from '@/core/errors/AppError';
import { useSession } from '@/features/auth/application/SessionProvider';
import { profileKeys } from '@/features/profile/application/profileQueries';
import { isStaffRole } from '@/features/profile/domain/Profile';

/** A 2FA lekérdezések kulcsai a gyorsítótárban. */
export const twoFactorKeys = {
  verifiedFactor: (userId: string | null) => ['twoFactor', 'verifiedFactor', userId] as const,
};

export type StaffCredentials = { email: string; password: string };

/**
 * Munkatárs belépése e-mail-címmel és jelszóval.
 *
 * Belépés után ellenőrzi, hogy a fiók tényleg munkatársi-e (host vagy admin), és nincs-e
 * letiltva. Ha nem munkatársi (pl. az admin elfelejtette beállítani a szerepkört), vagy az admin
 * letiltotta, kijelentkezik, és `AppError('FORBIDDEN')`-t dob (`not_staff` vagy
 * `account_disabled`): egy ilyen fiók ne kerüljön az anonim felhasználók közé.
 *
 * Siker után nem kell navigálni: a kapuőr (useAppGate) a 2FA képernyőre visz.
 */
export function useStaffSignIn() {
  const { auth, profiles } = useServices();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ email, password }: StaffCredentials) => {
      const userId = await auth.signInWithPassword(email, password);
      // Ugyanazzal a kulccsal kérjük le, mint a useMyProfile: a kapuőr már a kész profilt kapja
      const profile = await queryClient.fetchQuery({
        queryKey: profileKeys.detail(userId),
        queryFn: () => profiles.getProfile(userId),
      });
      if (!profile || !isStaffRole(profile.role)) {
        await auth.signOut();
        throw new AppError('FORBIDDEN', 'not_staff');
      }
      if (!profile.isActive) {
        await auth.signOut();
        throw new AppError('FORBIDDEN', 'account_disabled');
      }
    },
  });
}

/** Kijelentkezés ezen a telefonon. A gyorsítótárat a SessionProvider üríti. */
export function useSignOut() {
  const { auth } = useServices();
  return useMutation({ mutationFn: () => auth.signOut() });
}

/**
 * A bejelentkezett felhasználó már beállított hitelesítő appja: a faktor azonosítója,
 * vagy `null`, ha még nincs (ilyenkor a beállítás jön, különben a kód kérése).
 */
export function useVerifiedTotpFactor() {
  const { twoFactor } = useServices();
  const { session } = useSession();
  const userId = session.status === 'signedIn' ? session.userId : null;

  return useQuery({
    queryKey: twoFactorKeys.verifiedFactor(userId),
    queryFn: userId ? () => twoFactor.getVerifiedFactorId() : skipToken,
  });
}

/** Új hitelesítő app beállításának indítása: titkos kulcs és `otpauth://` link. */
export function useStartTotpEnrollment() {
  const { twoFactor } = useServices();
  return useMutation({ mutationFn: () => twoFactor.startEnrollment() });
}

/**
 * A 6 jegyű kód ellenőrzése. Siker után a belépés aal2 lesz, és a kapuőr továbbvisz
 * (itt sem kell navigálni).
 */
export function useVerifyTotp() {
  const { twoFactor } = useServices();
  return useMutation({
    mutationFn: ({ factorId, code }: { factorId: string; code: string }) =>
      twoFactor.verify(factorId, code),
  });
}
