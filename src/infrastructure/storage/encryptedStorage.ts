import { createLogger } from '@/core/logger/logger';

import type { KeyValueStorage } from './keyValueStorage';

const logger = createLogger('encryptedStorage');

/**
 * Aszinkron kulcs–érték tár: a metódusok Promise-t adnak vissza.
 * A Supabase ilyen alakú tárba menti a bejelentkezési munkamenetet.
 */
export type AsyncKeyValueStorage = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
};

/** A titkosító kulcs biztonságos tárolója (a telefonon: iOS Keychain / Android Keystore). */
export type SecretStore = {
  get: (name: string) => Promise<string | null>;
  set: (name: string, value: string) => Promise<void>;
};

/** Titkosítás és visszafejtés egy kulccsal (a telefonon: AES-256-GCM). */
export type Cipher = {
  generateKey: () => Promise<string>;
  encrypt: (plaintext: string, key: string) => Promise<string>;
  decrypt: (ciphertext: string, key: string) => Promise<string>;
};

export type EncryptedStorageDeps = {
  /** Ide kerül a titkosított szöveg (a telefonon: expo-sqlite). */
  storage: KeyValueStorage;
  /** Ide kerül a titkosító kulcs. */
  secretStore: SecretStore;
  cipher: Cipher;
  /** A titkosító kulcs neve a `secretStore`-ban. */
  keyName: string;
};

/**
 * Titkosított tárat készít: minden értéket titkosítva ment a `storage`-ba, a kulcsot
 * pedig külön, a `secretStore`-ban tartja. A kulcs az első mentéskor jön létre.
 *
 * A függőségeket paraméterként kapja (Dependency Injection), ezért a teszt egyszerű,
 * memóriában működő változatokat adhat át neki – telefon és natív modulok nélkül.
 */
export function createEncryptedStorage({
  storage,
  secretStore,
  cipher,
  keyName,
}: EncryptedStorageDeps): AsyncKeyValueStorage {
  let keyPromise: Promise<string> | null = null;

  /**
   * Betölti a kulcsot, vagy ha még nincs, létrehozza. Az eredményt megjegyzi, így egyszerre
   * érkező hívások sem hozhatnak létre két különböző kulcsot (a második felülírná az elsőt).
   */
  function getOrCreateKey(): Promise<string> {
    keyPromise ??= (async () => {
      const existing = await secretStore.get(keyName);
      if (existing !== null) {
        return existing;
      }
      const created = await cipher.generateKey();
      await secretStore.set(keyName, created);
      return created;
    })().catch((error: unknown) => {
      // Hiba esetén nem jegyezzük meg a sikertelen próbát: a következő hívás újra megpróbálja
      keyPromise = null;
      throw error;
    });
    return keyPromise;
  }

  return {
    async getItem(key) {
      const encrypted = storage.getItem(key);
      if (encrypted === null) {
        return null;
      }

      // Ha a kulcstár nem érhető el, a hiba továbbmegy, és a mentett adat megmarad
      const secret = await getOrCreateKey();
      try {
        return await cipher.decrypt(encrypted, secret);
      } catch (error) {
        // Elveszett a kulcs (pl. biztonsági mentésből visszaállított telefon), vagy sérült az adat:
        // ezt már soha nem lehet visszafejteni, ezért töröljük. Az app úgy megy tovább, mintha
        // nem lett volna mentett munkamenet.
        logger.warn('A mentett adat nem fejthető vissza, ezért töröljük', { key, error });
        storage.removeItem(key);
        return null;
      }
    },

    async setItem(key, value) {
      const secret = await getOrCreateKey();
      storage.setItem(key, await cipher.encrypt(value, secret));
    },

    async removeItem(key) {
      storage.removeItem(key);
    },
  };
}
