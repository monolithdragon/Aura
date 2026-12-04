/** A „saját gép” címei. A telefonon ezek a telefont jelentik, nem a számítógépet! */
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost']);

/** IPv4 cím, pl. 192.168.1.23 */
const IPV4_PATTERN = /^\d{1,3}(\.\d{1,3}){3}$/;

/**
 * Fejlesztéshez: a helyi Supabase címét (http://127.0.0.1:54321) a telefon számára is
 * elérhetővé teszi.
 *
 * A gond: a 127.0.0.1 mindig „ez a gép”. A számítógépen ez a számítógép, a telefonon
 * viszont maga a telefon – ott nem fut Supabase. A megoldás: a Metro szerver címét
 * (amit az `npx expo start` ír ki, pl. 192.168.1.23:8081) a telefon már eléri, mert onnan
 * tölti le az appot. A Supabase ugyanazon a gépen fut, csak másik porton (54321).
 *
 * @param url A Supabase címe a .env.local-ból.
 * @param metroHostUri A Metro szerver címe (`Constants.expoConfig.hostUri`), pl. „192.168.1.23:8081”.
 * @returns A telefonról is elérhető cím. A felhős címhez (https://….supabase.co) nem nyúl.
 */
export function resolveDevServerUrl(url: string, metroHostUri: string | undefined): string {
  if (!metroHostUri) {
    return url;
  }

  const { hostname } = new URL(url);
  if (!LOOPBACK_HOSTS.has(hostname)) {
    return url;
  }

  const metroHost = metroHostUri.split(':')[0] ?? '';
  // Csak IP-címre cserélünk. Tunnel módban (npx expo start --tunnel) a Metro címe egy
  // internetes név, azon keresztül a helyi Supabase nem érhető el.
  if (!IPV4_PATTERN.test(metroHost)) {
    return url;
  }

  return url.replace(hostname, metroHost);
}
