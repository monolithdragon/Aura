/** Egy host a hostlistában: ennyit látnak róla az anonim felhasználók. */
export type HostProfile = {
  id: string;
  displayName: string;
  /** A rövid bemutatkozása. `null`, ha még nem írt */
  bio: string | null;
};

/**
 * A hostlista: az aktív hostok, akiknek az anonim felhasználók írhatnak. Az admin is
 * benne van (ő is host). A letiltott host nincs benne.
 */
export interface HostDirectory {
  /** Az aktív hostok, név szerint */
  listHosts(): Promise<HostProfile[]>;
  /** Egy aktív host. `null`, ha nincs ilyen (pl. közben letiltották) */
  getHost(hostId: string): Promise<HostProfile | null>;
}

// A HostDirectory felvétele az app szolgáltatásai közé (lásd core/di/ServiceProvider.tsx)
declare module '@/core/di/ServiceProvider' {
  interface Services {
    hostDirectory: HostDirectory;
  }
}
