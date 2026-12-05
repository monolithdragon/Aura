import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import { secureSessionStorage } from '@/infrastructure/storage/secureSessionStorage';

import { supabaseConfig } from './config';
import type { Database } from './database.types';
import { createFetchWithTimeout } from './fetchWithTimeout';

/**
 * Legfeljebb ennyit (ms) várunk egy kérés válaszára. Utána hálózati hibának számít,
 * és az app hibaüzenetet mutat, ahelyett hogy percekig várna.
 */
const REQUEST_TIMEOUT_MS = 10_000;

/**
 * Az app egyetlen Supabase kliense.
 *
 * A `<Database>` a generált adatbázis-típusokat kapcsolja be: így a TypeScript ismeri a
 * táblákat és oszlopokat (`npm run db:types` frissíti őket).
 *
 * ⚠️ Képernyők és komponensek NE importálják közvetlenül – csak a feature-ök data rétege.
 */
export const supabase = createClient<Database>(supabaseConfig.url, supabaseConfig.publishableKey, {
  global: {
    // Minden kérés (adat, RPC, bejelentkezés) időkorláttal megy (lásd fetchWithTimeout.ts)
    fetch: createFetchWithTimeout(REQUEST_TIMEOUT_MS),
  },
  auth: {
    // A munkamenet titkosítva kerül a telefonra (lásd secureSessionStorage.ts)
    storage: secureSessionStorage,
    // A lejáró belépőjegyet (access token) magától megújítja
    autoRefreshToken: true,
    // Az app újraindítása után is bejelentkezve marad
    persistSession: true,
    // Mobilon nincs böngészősáv, amiből a munkamenetet ki kellene olvasni
    detectSessionInUrl: false,
  },
});

/**
 * A belépőjegy automatikus megújítása csak akkor fut, amikor az app előtérben van.
 * Háttérben fölösleges, és a telefon úgyis felfüggeszti az időzítőket.
 */
AppState.addEventListener('change', (state) => {
  if (state === 'active') {
    supabase.auth.startAutoRefresh();
  } else {
    supabase.auth.stopAutoRefresh();
  }
});
