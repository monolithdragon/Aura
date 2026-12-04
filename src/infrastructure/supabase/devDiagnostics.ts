import { createLogger } from '@/core/logger/logger';
import { secureSessionStorage } from '@/infrastructure/storage/secureSessionStorage';

import { supabase } from './client';
import { supabaseConfig } from './config';
import { checkEncryptedStorage, checkServer, type ServerStatus } from './healthCheck';

const logger = createLogger('Supabase');

/** Mit írjunk ki az egyes szerver-állapotoknál? */
const SERVER_MESSAGES: Record<ServerStatus, string> = {
  ok: 'A szerver elérhető',
  'invalid-key':
    'A szerver elérhető, de nem fogadja el a kulcsot. Ellenőrizd az EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY értékét',
  unreachable:
    'A szerver nem érhető el. Fut a Docker Desktop és a helyi Supabase (npm run supabase:start)?',
  error: 'A szerver hibát jelzett. Nézd meg a Docker Desktopban a Supabase konténereket',
};

/**
 * Fejlesztői ellenőrzés induláskor: elérhető-e a Supabase, működik-e a titkosított
 * munkamenet-tár, és van-e mentett munkamenet. Az eredmény a terminálban látszik.
 * Csak fejlesztés közben fut (a hívása `if (__DEV__)` mögött van). Soha nem dob hibát.
 */
export async function logSupabaseDiagnostics(): Promise<void> {
  const { url, publishableKey } = supabaseConfig;

  const server = await checkServer(url, publishableKey);
  const log = server === 'ok' ? logger.info : logger.warn;
  log(`${SERVER_MESSAGES[server]}: ${url}`);

  const storageWorks = await checkEncryptedStorage(secureSessionStorage);
  if (storageWorks) {
    logger.info('A titkosított munkamenet-tár működik');
  } else {
    logger.error('A titkosított munkamenet-tár NEM működik');
  }

  const { data, error } = await supabase.auth.getSession();
  if (error) {
    logger.warn('A mentett munkamenet nem olvasható', { code: error.code });
  } else {
    logger.info(`Mentett munkamenet: ${data.session ? 'van' : 'nincs'}`);
  }
}
