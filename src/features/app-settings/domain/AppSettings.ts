/**
 * Az admin által állítható, az egész appra érvényes beállítások (az adatbázisban: az egysoros
 * `app_settings` tábla). A későbbi feladatok új mezőkkel bővítik (pl. hívások, adomány).
 */
export type AppSettings = {
  /** Karbantartási mód: bekapcsolva az anonim felhasználók a „Karbantartás” képernyőt látják */
  maintenanceMode: boolean;
  /** Mikor módosították utoljára (ISO formátumú időpont) */
  updatedAt: string;
};

/** Egy módosítás: csak a megadott mezők változnak. */
export type AppSettingsChange = Partial<Pick<AppSettings, 'maintenanceMode'>>;

/** Az app beállításainak elérése. A megvalósítás a data rétegben van. */
export interface AppSettingsRepository {
  /** A beállítások. Bármelyik bejelentkezett felhasználó olvashatja */
  get(): Promise<AppSettings>;
  /**
   * Módosítás, a mentett beállításokkal tér vissza. Csak az admin teheti meg, 2FA-val:
   * másnál `AppError('FORBIDDEN')`. Minden módosítás bekerül a naplóba (az adatbázis teszi).
   */
  update(change: AppSettingsChange): Promise<AppSettings>;
}

// Az AppSettingsRepository felvétele az app szolgáltatásai közé (lásd core/di/ServiceProvider.tsx)
declare module '@/core/di/ServiceProvider' {
  interface Services {
    appSettings: AppSettingsRepository;
  }
}
