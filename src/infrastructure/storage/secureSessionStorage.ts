import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

import { createEncryptedStorage, type Cipher, type SecretStore } from './encryptedStorage';
import { keyValueStorage } from './keyValueStorage';

/** A titkosító kulcs neve a kulcstárban. ⚠️ Ne nevezd át: a régi néven mentett kulcs elveszne. */
const SESSION_KEY_NAME = 'aura.session-key';

/**
 * Adapter az expo-secure-store köré: a titkosító kulcs az iOS Keychainbe, illetve az
 * Android Keystore által védett tárba kerül. Az AFTER_FIRST_UNLOCK miatt a kulcs akkor is
 * olvasható, ha a telefon le van zárva (de a bekapcsolása óta egyszer már feloldották).
 * Így a háttérben futó munkamenet-frissítés sem akad el.
 */
const secureKeyStore: SecretStore = {
  get: (name) => SecureStore.getItemAsync(name),
  set: (name, value) =>
    SecureStore.setItemAsync(name, value, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK }),
};

/**
 * Adapter az expo-crypto köré: AES-256-GCM titkosítás. A GCM azt is észreveszi, ha valaki
 * belepiszkált a titkosított adatba (ilyenkor a visszafejtés hibát dob).
 * A kulcsot hexadecimális szövegként, a titkosított adatot base64 szövegként tároljuk.
 */
const aesGcmCipher: Cipher = {
  generateKey: async () => {
    const key = await AESEncryptionKey.generate();
    return key.encoded('hex');
  },
  encrypt: async (plaintext, keyHex) => {
    const key = await AESEncryptionKey.import(keyHex, 'hex');
    const sealed = await aesEncryptAsync(new TextEncoder().encode(plaintext), key);
    return sealed.combined('base64');
  },
  decrypt: async (ciphertext, keyHex) => {
    const key = await AESEncryptionKey.import(keyHex, 'hex');
    const bytes = await aesDecryptAsync(AESSealedData.fromCombined(ciphertext), key);
    return new TextDecoder().decode(bytes);
  },
};

/**
 * Titkosított tár a bejelentkezési munkamenethez (Supabase). A titkosított adat az
 * expo-sqlite tárba kerül, a kulcs a telefon kulcstárába.
 */
export const secureSessionStorage = createEncryptedStorage({
  storage: keyValueStorage,
  secretStore: secureKeyStore,
  cipher: aesGcmCipher,
  keyName: SESSION_KEY_NAME,
});
