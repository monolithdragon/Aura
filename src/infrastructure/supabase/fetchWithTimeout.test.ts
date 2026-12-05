import { createFetchWithTimeout } from './fetchWithTimeout';

/** Egy „ál” fetch, ami addig vár, amíg meg nem szakítják (mint egy nem válaszoló szerver). */
function hangingFetch() {
  return jest.fn(
    (_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new Error('Aborted')));
      }),
  );
}

describe('createFetchWithTimeout', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('időben érkező válasznál a választ adja vissza', async () => {
    const response = new Response('ok');
    const fetchWithTimeout = createFetchWithTimeout(
      10_000,
      jest.fn(async () => response),
    );

    await expect(fetchWithTimeout('http://example.test')).resolves.toBe(response);
  });

  it('ha a szerver nem válaszol, az időkorlát után megszakítja a kérést', async () => {
    const fetchWithTimeout = createFetchWithTimeout(10_000, hangingFetch());

    const result = fetchWithTimeout('http://example.test');
    const assertion = expect(result).rejects.toThrow('Aborted');
    await jest.advanceTimersByTimeAsync(10_000);

    await assertion;
  });

  it('a hívó saját megszakítását is továbbadja', async () => {
    const fetchWithTimeout = createFetchWithTimeout(10_000, hangingFetch());
    const caller = new AbortController();

    const result = fetchWithTimeout('http://example.test', { signal: caller.signal });
    caller.abort();

    await expect(result).rejects.toThrow('Aborted');
  });
});
