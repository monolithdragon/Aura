import { useEffect } from 'react';

import { useServices } from '@/core/di/ServiceProvider';
import { useSession } from '@/features/auth/application/SessionProvider';
import { useMyProfile } from '@/features/profile/application/profileQueries';
import { isStaffRole } from '@/features/profile/domain/Profile';

/**
 * Mit mutasson az app?
 * - `loading`: még nem tudjuk (induláskor ilyenkor a splash látszik);
 * - `error`: nem érjük el a szervert; a `retry` újrapróbálja;
 * - `onboarding`: nincs fiók, vagy még nincs neve;
 * - `ready`: anonim felhasználó, névvel: jöhet maga az app;
 * - `twoFactor`: munkatárs (host, admin), aki jelszóval belépett, de a 2FA még hiányzik;
 * - `staff`: munkatárs 2FA-val: jöhet a munkatársi felület.
 */
export type AppGate =
  | { status: 'loading' }
  | { status: 'error'; retry: () => Promise<unknown> }
  | { status: 'onboarding' }
  | { status: 'ready' }
  | { status: 'twoFactor' }
  | { status: 'staff' };

/**
 * A „kapuőr”: a munkamenet és a profil alapján eldönti, mit mutasson az app.
 * A navigáció (AppNavigator) ez alapján engedi vagy tiltja az egyes képernyőket.
 */
export function useAppGate(): AppGate {
  const { auth } = useServices();
  const { session, retry } = useSession();
  const profile = useMyProfile();

  // Be vagyunk jelentkezve, de a szerver szerint nincs ilyen profil: a fiókot törölték
  // (fejlesztés közben pl. egy `db reset` után). Kijelentkezünk, és jön az onboarding.
  const accountMissing = session.status === 'signedIn' && profile.data === null;

  useEffect(() => {
    if (accountMissing) {
      void auth.signOut();
    }
  }, [accountMissing, auth]);

  switch (session.status) {
    case 'loading':
      return { status: 'loading' };
    case 'unreachable':
      return { status: 'error', retry };
    case 'signedOut':
      return { status: 'onboarding' };
    case 'signedIn':
      if (profile.data) {
        // Munkatárs: csak 2FA-val (aal2) léphet tovább. Nevet az admin ad neki, nem az onboarding.
        if (isStaffRole(profile.data.role)) {
          return session.aal === 'aal2' ? { status: 'staff' } : { status: 'twoFactor' };
        }
        return profile.data.displayName ? { status: 'ready' } : { status: 'onboarding' };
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
