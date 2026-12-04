/**
 * Jest beállítás – minden tesztfájl előtt lefut (package.json → jest.setupFiles).
 */

/**
 * A Jest nem olvassa be a .env.local fájlt (a CI-ban nincs is ilyen), ezért a tesztek
 * környezetét itt adjuk meg. E nélkül az env.ts-t importáló kód hibát dobna.
 * A Supabase értékei csak kitaláltak: a tesztek soha nem hívják a valódi szervert.
 */
process.env.EXPO_PUBLIC_APP_ENV = 'development';
process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:54321';
process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_jest';

/**
 * Az expo-sqlite natív modul: a telefonon SQLite adatbázisba ír, a tesztkörnyezetben
 * viszont nincs telefon, ezért ott hibát dobna. Helyette egy MEMÓRIÁBAN tároló változatot
 * kapnak a tesztek. Ugyanúgy működik, de minden tesztfájl üres tárral indul.
 */
jest.mock('expo-sqlite/kv-store', () => {
  const data = new Map<string, string>();
  const storage = {
    getItemSync: (key: string) => data.get(key) ?? null,
    setItemSync: (key: string, value: string) => {
      data.set(key, value);
    },
    removeItemSync: (key: string) => data.delete(key),
    clearSync: () => {
      data.clear();
      return true;
    },
  };
  return { __esModule: true, default: storage, Storage: storage, AsyncStorage: storage };
});
