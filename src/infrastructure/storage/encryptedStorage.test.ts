import { createEncryptedStorage, type Cipher, type SecretStore } from './encryptedStorage';
import type { KeyValueStorage } from './keyValueStorage';

const KEY_NAME = 'teszt.kulcs';

/** Memóriában tároló kulcs–érték tár (a valódi az expo-sqlite). */
function createMemoryStorage(): KeyValueStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

/** Memóriában tároló kulcstár (a valódi az expo-secure-store). */
function createMemorySecretStore(): SecretStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    get: async (name) => data.get(name) ?? null,
    set: async (name, value) => {
      data.set(name, value);
    },
  };
}

/**
 * Teszthez készült „titkosítás”: a szöveg elé írja a kulcsot. Nem biztonságos, de
 * pontosan úgy viselkedik, mint a valódi: rossz kulccsal a visszafejtés hibát dob.
 */
function createFakeCipher(): Cipher & { generateKey: jest.Mock } {
  let counter = 0;
  return {
    generateKey: jest.fn(async () => `kulcs-${++counter}`),
    encrypt: async (plaintext, key) => `${key}|${plaintext}`,
    decrypt: async (ciphertext, key) => {
      const prefix = `${key}|`;
      if (!ciphertext.startsWith(prefix)) {
        throw new Error('Hibás kulcs');
      }
      return ciphertext.slice(prefix.length);
    },
  };
}

function setup() {
  const storage = createMemoryStorage();
  const secretStore = createMemorySecretStore();
  const cipher = createFakeCipher();
  const encrypted = createEncryptedStorage({ storage, secretStore, cipher, keyName: KEY_NAME });
  return { storage, secretStore, cipher, encrypted };
}

describe('createEncryptedStorage', () => {
  it('a mentett értéket visszaadja, de a tárba csak titkosítva kerül', async () => {
    const { storage, encrypted } = setup();

    await encrypted.setItem('munkamenet', 'titkos-token');

    expect(await encrypted.getItem('munkamenet')).toBe('titkos-token');
    expect(storage.data.get('munkamenet')).not.toBe('titkos-token');
  });

  it('nem létező kulcsra null-t ad', async () => {
    const { encrypted } = setup();

    expect(await encrypted.getItem('nincs-ilyen')).toBeNull();
  });

  it('a titkosító kulcsot az első mentéskor hozza létre, és a kulcstárba teszi', async () => {
    const { secretStore, cipher, encrypted } = setup();

    await encrypted.setItem('a', '1');
    await encrypted.setItem('b', '2');

    expect(cipher.generateKey).toHaveBeenCalledTimes(1);
    expect(secretStore.data.get(KEY_NAME)).toBe('kulcs-1');
  });

  it('egyszerre érkező mentéseknél is csak EGY kulcs jön létre', async () => {
    const { cipher, encrypted } = setup();

    await Promise.all([encrypted.setItem('a', '1'), encrypted.setItem('b', '2')]);

    expect(cipher.generateKey).toHaveBeenCalledTimes(1);
    expect(await encrypted.getItem('a')).toBe('1');
    expect(await encrypted.getItem('b')).toBe('2');
  });

  it('a már meglévő kulcsot használja (pl. az app újraindítása után)', async () => {
    const { storage, secretStore, cipher, encrypted } = setup();
    await encrypted.setItem('munkamenet', 'token');

    // „Újraindítás”: új tár-példány ugyanazokkal az adatokkal
    const restarted = createEncryptedStorage({ storage, secretStore, cipher, keyName: KEY_NAME });

    expect(await restarted.getItem('munkamenet')).toBe('token');
    expect(cipher.generateKey).toHaveBeenCalledTimes(1);
  });

  it('ha a kulcs elveszett, a visszafejthetetlen adatot törli, és null-t ad', async () => {
    const { storage, secretStore, cipher, encrypted } = setup();
    await encrypted.setItem('munkamenet', 'token');

    // Pl. biztonsági mentésből visszaállított telefon: az adat megvan, a kulcs nincs
    secretStore.data.clear();
    const restored = createEncryptedStorage({ storage, secretStore, cipher, keyName: KEY_NAME });
    // A figyelmeztetést „elnyeljük”, hogy ne szemetelje a teszt kimenetét – de ellenőrizzük
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});

    expect(await restored.getItem('munkamenet')).toBeNull();
    expect(storage.data.has('munkamenet')).toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);

    warn.mockRestore();
  });

  it('ha a kulcstár nem érhető el, hibát jelez, és NEM törli a mentett adatot', async () => {
    const { storage, secretStore, cipher, encrypted } = setup();
    await encrypted.setItem('munkamenet', 'token');

    const brokenStore: SecretStore = {
      get: async () => {
        throw new Error('A kulcstár nem érhető el');
      },
      set: secretStore.set,
    };
    const locked = createEncryptedStorage({
      storage,
      secretStore: brokenStore,
      cipher,
      keyName: KEY_NAME,
    });

    await expect(locked.getItem('munkamenet')).rejects.toThrow('A kulcstár nem érhető el');
    expect(storage.data.has('munkamenet')).toBe(true);
  });

  it('a törlés eltávolítja az értéket', async () => {
    const { encrypted } = setup();
    await encrypted.setItem('munkamenet', 'token');

    await encrypted.removeItem('munkamenet');

    expect(await encrypted.getItem('munkamenet')).toBeNull();
  });
});
