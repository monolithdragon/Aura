import Storage from 'expo-sqlite/kv-store';

import { createLogger } from '@/core/logger/logger';

const logger = createLogger('keyValueStorage');

/**
 * Egyszerű kulcs–érték tár: szöveget ment egy kulcs alá a telefonon.
 * A metódusok SZINKRONOK (azonnal visszatérnek), ezért a mentett beállítások már az első
 * képernyő kirajzolása előtt betöltődnek. Így nem villan fel a rossz téma vagy nyelv.
 *
 * A Zustand `persist` is ilyen alakú tárat vár, ezért közvetlenül átadható neki.
 */
export type KeyValueStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
};

/**
 * Adapter az expo-sqlite kulcs–érték tára köré: az expo-sqlite csak ebben a fájlban szerepel.
 *
 * Egy tárolási hiba (pl. betelt a telefon tárhelye) soha nem omlasztja össze az appot:
 * naplózzuk, és az app az alapértékekkel, illetve mentés nélkül megy tovább.
 */
export const keyValueStorage: KeyValueStorage = {
  getItem: (key) => {
    try {
      return Storage.getItemSync(key);
    } catch (error) {
      logger.warn('A mentett érték nem olvasható', { key, error });
      return null;
    }
  },
  setItem: (key, value) => {
    try {
      Storage.setItemSync(key, value);
    } catch (error) {
      logger.warn('Az érték nem menthető', { key, error });
    }
  },
  removeItem: (key) => {
    try {
      Storage.removeItemSync(key);
    } catch (error) {
      logger.warn('A mentett érték nem törölhető', { key, error });
    }
  },
};
