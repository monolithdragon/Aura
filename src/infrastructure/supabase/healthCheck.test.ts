import type { AsyncKeyValueStorage } from '@/infrastructure/storage/encryptedStorage';

import { checkEncryptedStorage, checkServer } from './healthCheck';

const URL = 'http://127.0.0.1:54321';
const KEY = 'sb_publishable_teszt';

/** Egy „hamis” fetch, ami a megadott állapotkóddal válaszol. */
function respondWith(status: number) {
  return jest.fn(async () => new Response(null, { status })) as unknown as jest.Mock & typeof fetch;
}

describe('checkServer', () => {
  it('az Auth állapotjelzőjét kérdezi, a nyilvános kulccsal', async () => {
    const fetchFn = respondWith(200);

    await checkServer(URL, KEY, fetchFn);

    expect(fetchFn).toHaveBeenCalledWith(
      'http://127.0.0.1:54321/auth/v1/health',
      expect.objectContaining({ headers: { apikey: KEY } }),
    );
  });

  it('200-as válasznál ok', async () => {
    expect(await checkServer(URL, KEY, respondWith(200))).toBe('ok');
  });

  it('401-es válasznál hibás kulcs', async () => {
    expect(await checkServer(URL, KEY, respondWith(401))).toBe('invalid-key');
  });

  it('500-as válasznál hiba', async () => {
    expect(await checkServer(URL, KEY, respondWith(500))).toBe('error');
  });

  it('ha a kérés el sem jut a szerverig, nem érhető el', async () => {
    const fetchFn = jest.fn(async () => {
      throw new TypeError('Network request failed');
    }) as unknown as typeof fetch;

    expect(await checkServer(URL, KEY, fetchFn)).toBe('unreachable');
  });
});

describe('checkEncryptedStorage', () => {
  it('működő tárnál true, és nem hagy maga után adatot', async () => {
    const data = new Map<string, string>();
    const storage: AsyncKeyValueStorage = {
      getItem: async (key) => data.get(key) ?? null,
      setItem: async (key, value) => {
        data.set(key, value);
      },
      removeItem: async (key) => {
        data.delete(key);
      },
    };

    expect(await checkEncryptedStorage(storage)).toBe(true);
    expect(data.size).toBe(0);
  });

  it('hibás tárnál false', async () => {
    const storage: AsyncKeyValueStorage = {
      getItem: async () => null,
      setItem: async () => {
        throw new Error('A kulcstár nem érhető el');
      },
      removeItem: async () => {},
    };

    expect(await checkEncryptedStorage(storage)).toBe(false);
  });
});
