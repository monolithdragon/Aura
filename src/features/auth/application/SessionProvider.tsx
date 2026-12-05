import { useQueryClient } from '@tanstack/react-query';
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from 'react';

import { useServices } from '@/core/di/ServiceProvider';

import type { RestoredSession, SessionState, SessionUser } from '../domain/AuthService';

type SessionContextValue = {
  session: SessionState;
  /** Újra megpróbálja betölteni a mentett munkamenetet (az `unreachable` állapotból). */
  retry: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

/**
 * Az új állapot egy változás után. Ha ugyanaz a felhasználó maradt, ugyanolyan erős
 * belépéssel (pl. csak megújult a belépőjegy), a régi objektumot adja vissza, így semmi
 * nem rajzolódik újra.
 */
function nextSessionState(previous: SessionState, user: SessionUser | null): SessionState {
  if (user === null) {
    return previous.status === 'signedOut' ? previous : { status: 'signedOut' };
  }
  if (previous.status === 'signedIn' && previous.userId === user.id && previous.aal === user.aal) {
    return previous;
  }
  return { status: 'signedIn', userId: user.id, aal: user.aal };
}

/**
 * A betöltés eredménye, hacsak közben egy esemény (pl. belépés) már végleges állapotot
 * (be- vagy kijelentkezett) nem állított be: az az újabb, azt nem írjuk felül.
 */
function applyRestored(restored: RestoredSession) {
  return (previous: SessionState): SessionState =>
    previous.status === 'signedIn' || previous.status === 'signedOut' ? previous : restored;
}

/**
 * Nyilvántartja, ki van bejelentkezve, és az egész app számára elérhetővé teszi
 * (`useSession()`). Induláskor betölti a mentett munkamenetet.
 *
 * Kijelentkezéskor, vagy ha más lép be (pl. az anonim helyett egy host), törli a
 * gyorsítótárat (TanStack Query): egy megosztott telefonon se maradjon ott az előző
 * felhasználó adata.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const { auth } = useServices();
  const queryClient = useQueryClient();
  const [session, setSession] = useState<SessionState>({ status: 'loading' });
  // Az utoljára bejelentkezett felhasználó azonosítója (a gyorsítótár törléséhez)
  const lastUserId = useRef<string | null>(null);

  useEffect(() => {
    // Előbb feliratkozunk, hogy a betöltés közbeni változás se vesszen el
    const unsubscribe = auth.onUserChange((user) => {
      const userId = user?.id ?? null;
      // Kilépett, vagy más lépett be. Még az új állapot kirajzolása ELŐTT töröljük az előző
      // felhasználó adatait, így egyetlen képernyő sem láthatja őket.
      if (lastUserId.current !== null && lastUserId.current !== userId) {
        queryClient.removeQueries();
      }
      lastUserId.current = userId;
      setSession((previous) => nextSessionState(previous, user));
    });
    // A mentett munkamenet betöltése induláskor
    void auth.restoreSession().then((restored) => setSession(applyRestored(restored)));
    return unsubscribe;
  }, [auth, queryClient]);

  // A visszaállított munkamenet felhasználóját is megjegyezzük (a fenti feliratkozás csak a
  // későbbi változásokról szól)
  useEffect(() => {
    if (session.status === 'signedIn') {
      lastUserId.current = session.userId;
    }
  }, [session]);

  const retry = async () => {
    const restored = await auth.restoreSession();
    setSession(applyRestored(restored));
  };

  return <SessionContext value={{ session, retry }}>{children}</SessionContext>;
}

/** A bejelentkezés állapota és az újrapróbálás. */
export function useSession(): SessionContextValue {
  const value = useContext(SessionContext);
  if (!value) {
    throw new Error('useSession(): hiányzik a SessionProvider (src/app/_layout.tsx).');
  }
  return value;
}
