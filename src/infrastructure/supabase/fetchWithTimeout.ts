/**
 * Egy `fetch`, ami legfeljebb `timeoutMs` ezredmásodpercig vár a szerver válaszára,
 * utána megszakítja a kérést (ilyenkor hibát dob, mint bármelyik hálózati hibánál).
 *
 * Miért kell? A React Native `fetch`-ének nincs időkorlátja. Ha a szerver nem válaszol
 * (pl. a Windows tűzfal eldobja a kérést, vagy egy nyilvános Wi-Fi bejelentkezésre vár),
 * egy kérés percekig is lóghat. A Supabase ilyenkor 0-s állapotkódot (hálózati hiba) ad,
 * amit az app már kezel.
 *
 * ⚠️ Az időzítő a válasz fejlécéig számol. Nagy fájlok feltöltésénél (13. feladat) ez kevés
 * lehet: azokat majd külön, hosszabb időkorláttal küldjük.
 *
 * @param baseFetch Alapból a rendszer `fetch`-e; a teszt egy „ál” változatot ad át.
 */
export function createFetchWithTimeout(
  timeoutMs: number,
  baseFetch: typeof fetch = fetch,
): typeof fetch {
  return async (input, init) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    // Ha a hívó maga is megszakítaná a kérést (pl. a Supabase), azt is továbbadjuk
    const callerSignal = init?.signal;
    const abortFromCaller = () => controller.abort();
    if (callerSignal?.aborted) {
      controller.abort();
    }
    callerSignal?.addEventListener('abort', abortFromCaller);

    try {
      return await baseFetch(input, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
      callerSignal?.removeEventListener('abort', abortFromCaller);
    }
  };
}
