import type { AsyncKeyValueStorage } from '@/infrastructure/storage/encryptedStorage';

/** Ennyi ideig várunk a szerver válaszára. */
const TIMEOUT_MS = 5000;

/**
 * A szerver-ellenőrzés eredménye:
 * - `ok`: elérhető, és elfogadja a kulcsot;
 * - `invalid-key`: elérhető, de a kulcs hibás;
 * - `unreachable`: nem érhető el (nem fut, rossz cím, tűzfal, nincs internet);
 * - `error`: elérhető, de hibát jelzett.
 */
export type ServerStatus = 'ok' | 'invalid-key' | 'unreachable' | 'error';

/**
 * Megnézi, elérhető-e a Supabase, és elfogadja-e a nyilvános kulcsot.
 * Az Auth szolgáltatás állapotjelzőjét kérdezi le, ehhez nem kell adatbázistábla.
 * Soha nem dob hibát: minden eredmény egy `ServerStatus`.
 */
export async function checkServer(
  url: string,
  publishableKey: string,
  fetchFn: typeof fetch = fetch,
): Promise<ServerStatus> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetchFn(`${url}/auth/v1/health`, {
      headers: { apikey: publishableKey },
      signal: controller.signal,
    });
    if (response.ok) {
      return 'ok';
    }
    if (response.status === 401 || response.status === 403) {
      return 'invalid-key';
    }
    return 'error';
  } catch {
    return 'unreachable';
  } finally {
    clearTimeout(timer);
  }
}

/** A próbaérték kulcsa: a valódi munkamenettel nem ütközik. */
const PROBE_KEY = 'aura.diagnostics';
const PROBE_VALUE = 'ok';

/**
 * Kipróbálja a titkosított tárat: elment egy próbaértéket, visszaolvassa, majd törli.
 * Soha nem dob hibát: `true`, ha minden lépés sikerült.
 */
export async function checkEncryptedStorage(storage: AsyncKeyValueStorage): Promise<boolean> {
  try {
    await storage.setItem(PROBE_KEY, PROBE_VALUE);
    const value = await storage.getItem(PROBE_KEY);
    await storage.removeItem(PROBE_KEY);
    return value === PROBE_VALUE;
  } catch {
    return false;
  }
}
