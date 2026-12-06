import { useEffect } from 'react';

import { useServices } from '@/core/di/ServiceProvider';
import { useAppSettings } from '@/features/app-settings/application/appSettingsQueries';
import { useSession } from '@/features/auth/application/SessionProvider';
import { useMyProfile } from '@/features/profile/application/profileQueries';
import { isStaffRole, type StaffRole } from '@/features/profile/domain/Profile';

/**
 * Mit mutasson az app?
 * - `loading`: még nem tudjuk (induláskor ilyenkor a splash látszik), vagy épp kijelentkezünk;
 * - `error`: nem érjük el a szervert; a `retry` újrapróbálja;
 * - `onboarding`: nincs fiók, vagy még nincs neve;
 * - `ready`: anonim felhasználó, névvel: jöhet maga az app;
 * - `maintenance`: anonim felhasználó, de az admin karbantartási módot kapcsolt be;
 * - `twoFactor`: munkatárs (host, admin), aki jelszóval belépett, de a 2FA még hiányzik;
 * - `staff`: munkatárs 2FA-val: jöhet a munkatársi felület (a `role` szerint az adminé is).
 */
export type AppGate =
  | { status: 'loading' }
  | { status: 'error'; retry: () => Promise<unknown> }
  | { status: 'onboarding' }
  | { status: 'ready' }
  | { status: 'maintenance' }
  | { status: 'twoFactor' }
  | { status: 'staff'; role: StaffRole };

/**
 * A „kapuőr”: a munkamenet, a profil és az app beállításai alapján eldönti, mit mutasson az
 * app. A navigáció (AppNavigator) ez alapján engedi vagy tiltja az egyes képernyőket.
 */
export function useAppGate(): AppGate {
  const { auth } = useServices();
  const { session, retry } = useSession();
  const profile = useMyProfile();
  const settings = useAppSettings();

  // Be vagyunk jelentkezve, de a szerver szerint nincs ilyen profil: a fiókot törölték
  // (fejlesztés közben pl. egy `db reset` után). Kijelentkezünk, és jön az onboarding.
  const accountMissing = session.status === 'signedIn' && profile.data === null;
  // Az admin letiltotta ezt a munkatársat (9b. feladat): őt is kijelentkeztetjük. Ha épp most
  // lépett be, a belépési képernyő meg is írja, miért (useStaffSignIn).
  const accountDisabled =
    session.status === 'signedIn' &&
    profile.data != null &&
    isStaffRole(profile.data.role) &&
    !profile.data.isActive;

  useEffect(() => {
    if (accountMissing || accountDisabled) {
      void auth.signOut();
    }
  }, [accountMissing, accountDisabled, auth]);

  switch (session.status) {
    case 'loading':
      return { status: 'loading' };
    case 'unreachable':
      return { status: 'error', retry };
    case 'signedOut':
      return { status: 'onboarding' };
    case 'signedIn':
      if (profile.data) {
        const { role, displayName, isActive } = profile.data;
        // Munkatárs: csak 2FA-val (aal2) léphet tovább. Nevet az admin ad neki, nem az onboarding.
        // A karbantartás rá nem vonatkozik: így az admin ki is tudja kapcsolni.
        if (isStaffRole(role)) {
          // Letiltva: amíg a kijelentkezés tart, nem lép tovább (a belépési képernyő marad)
          if (!isActive) {
            return { status: 'loading' };
          }
          return session.aal === 'aal2' ? { status: 'staff', role } : { status: 'twoFactor' };
        }
        if (settings.data?.maintenanceMode) {
          return { status: 'maintenance' };
        }
        // A beállítások még töltődnek. (Ha a lekérésük hibára futott, nem várunk rájuk: a
        // karbantartás csak kényelmi funkció, nem védelem, ezért ilyenkor jöhet az app.)
        if (!settings.data && settings.errorUpdatedAt === 0) {
          return { status: 'loading' };
        }
        return displayName ? { status: 'ready' } : { status: 'onboarding' };
      }
      // Még nincs adat, és a lekérdezés már legalább egyszer hibára futott (pl. nincs internet).
      // Az `errorUpdatedAt` újrapróbálás közben is megmarad (az `isError` nem), így addig is a
      // hibaképernyő látszik, és nem villan fel az onboarding egy bejelentkezett felhasználónak.
      if (profile.errorUpdatedAt > 0) {
        return { status: 'error', retry: profile.refetch };
      }
      // Még töltődik, vagy épp kijelentkezünk (accountMissing)
      return { status: 'loading' };
  }
}
