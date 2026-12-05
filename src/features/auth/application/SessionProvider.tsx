import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';

import { useServices } from '@/core/di/ServiceProvider';

import type { RestoredSession, SessionState } from '../domain/AuthService';

type SessionContextValue = {
  session: SessionState;
  /** Újra megpróbálja betölteni a mentett munkamenetet (az `unreachable` állapotból). */
  retry: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

/**
 * Az új állapot egy felhasználóváltás után. Ha ugyanaz a felhasználó maradt (pl. csak
 * megújult a belépőjegy), a régi objektumot adja vissza, így semmi nem rajzolódik újra.
 */
function nextSessionState(previous: SessionState, userId: string | null): SessionState {
  if (userId === null) {
    return previous.status === 'signedOut' ? previous : { status: 'signedOut' };
  }
  if (previous.status === 'signedIn' && previous.userId === userId) {
    return previous;
  }
  return { status: 'signedIn', userId };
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
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const { auth } = useServices();
  const [session, setSession] = useState<SessionState>({ status: 'loading' });

  useEffect(() => {
    // Előbb feliratkozunk, hogy a betöltés közbeni változás se vesszen el
    const unsubscribe = auth.onUserChange((userId) => {
      setSession((previous) => nextSessionState(previous, userId));
    });
    // A mentett munkamenet betöltése induláskor
    void auth.restoreSession().then((restored) => setSession(applyRestored(restored)));
    return unsubscribe;
  }, [auth]);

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
