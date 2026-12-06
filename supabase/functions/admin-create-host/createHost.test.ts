import { assertEquals } from '@std/assert';

import {
  type AccountError,
  type CallerFunction,
  createHost,
  type CreateHostDeps,
  type RpcError,
} from './createHost.ts';

type Call = { step: string; args: unknown };

type FakeOptions = {
  /** Hibával tér vissza ez a szerveroldali függvény */
  rpcErrors?: Partial<Record<CallerFunction, RpcError>>;
  /** Hibával tér vissza a fiók létrehozása */
  createError?: AccountError;
};

/** „Ál” külvilág: minden hívást feljegyez, és a megadott hibákat adja. */
function fakeDeps({ rpcErrors = {}, createError }: FakeOptions = {}) {
  const calls: Call[] = [];
  const deps: CreateHostDeps = {
    callAsCaller(fn, args) {
      calls.push({ step: fn, args });
      return Promise.resolve(rpcErrors[fn] ?? null);
    },
    createAccount(email, password) {
      calls.push({ step: 'createAccount', args: { email, password } });
      return Promise.resolve(createError ? { error: createError } : { id: 'new-host-id' });
    },
    deleteAccount(id) {
      calls.push({ step: 'deleteAccount', args: id });
      return Promise.resolve(null);
    },
  };
  return { deps, calls, steps: () => calls.map((call) => call.step) };
}

function request(body: unknown, method = 'POST'): Request {
  return new Request('http://localhost/admin-create-host', {
    method,
    body: method === 'POST' ? JSON.stringify(body) : undefined,
  });
}

const NEW_HOST = {
  email: 'hajnal@aura.test',
  password: 'kx7q-m3vh-9twp-ra4e',
  displayName: 'Hajnal',
};

Deno.test('az admin létrehozza a hostot: ellenőrzés → fiók → hosttá tétel', async () => {
  const { deps, calls, steps } = fakeDeps();

  const response = await createHost(request(NEW_HOST), deps);

  assertEquals(response.status, 201);
  assertEquals(await response.json(), { id: 'new-host-id' });
  assertEquals(steps(), ['admin_check_new_host', 'createAccount', 'admin_make_host']);
  assertEquals(calls[2]?.args, { host_id: 'new-host-id', new_display_name: 'Hajnal' });
});

Deno.test('ha nem admin hívja, a fiók létre sem jön (403)', async () => {
  const { deps, steps } = fakeDeps({
    rpcErrors: { admin_check_new_host: { message: 'forbidden' } },
  });

  const response = await createHost(request(NEW_HOST), deps);

  assertEquals(response.status, 403);
  assertEquals(await response.json(), { error: 'forbidden' });
  assertEquals(steps(), ['admin_check_new_host']);
});

Deno.test('foglalt e-mail-címnél nem jön létre fiók (409)', async () => {
  const { deps, steps } = fakeDeps({
    rpcErrors: { admin_check_new_host: { message: 'email_taken' } },
  });

  const response = await createHost(request(NEW_HOST), deps);

  assertEquals(response.status, 409);
  assertEquals(await response.json(), { error: 'email_taken' });
  assertEquals(steps(), ['admin_check_new_host']);
});

Deno.test('foglalt névnél nem jön létre fiók (400)', async () => {
  const { deps, steps } = fakeDeps({
    rpcErrors: { admin_check_new_host: { message: 'display_name_reserved' } },
  });

  const response = await createHost(request(NEW_HOST), deps);

  assertEquals(response.status, 400);
  assertEquals(await response.json(), { error: 'display_name_reserved' });
  assertEquals(steps(), ['admin_check_new_host']);
});

Deno.test('a túl gyenge jelszót a fiókkezelés utasítja el (400)', async () => {
  const { deps, steps } = fakeDeps({
    createError: { code: 'weak_password', status: 422, message: 'Password is too weak' },
  });

  const response = await createHost(request(NEW_HOST), deps);

  assertEquals(response.status, 400);
  assertEquals(await response.json(), { error: 'weak_password' });
  assertEquals(steps(), ['admin_check_new_host', 'createAccount']);
});

Deno.test('ha közben más foglalta le az e-mail-címet: email_taken (409)', async () => {
  const { deps } = fakeDeps({
    createError: { code: 'email_exists', status: 422, message: 'already registered' },
  });

  const response = await createHost(request(NEW_HOST), deps);

  assertEquals(response.status, 409);
  assertEquals(await response.json(), { error: 'email_taken' });
});

Deno.test('ha a hosttá tétel nem sikerül, a félkész fiók törlődik', async () => {
  const { deps, calls, steps } = fakeDeps({
    rpcErrors: { admin_make_host: { message: 'display_name_taken' } },
  });

  const response = await createHost(request(NEW_HOST), deps);

  assertEquals(response.status, 409);
  assertEquals(await response.json(), { error: 'display_name_taken' });
  assertEquals(steps(), [
    'admin_check_new_host',
    'createAccount',
    'admin_make_host',
    'deleteAccount',
  ]);
  assertEquals(calls[3]?.args, 'new-host-id');
});

Deno.test('ismeretlen adatbázis-hibánál 500, és a félkész fiók törlődik', async () => {
  const { deps, steps } = fakeDeps({
    rpcErrors: { admin_make_host: { message: 'account_not_found' } },
  });

  const response = await createHost(request(NEW_HOST), deps);

  assertEquals(response.status, 500);
  assertEquals(await response.json(), { error: 'unknown' });
  assertEquals(steps().at(-1), 'deleteAccount');
});

Deno.test('az e-mail-cím kisbetűs lesz, a név egységes', async () => {
  const { deps, calls } = fakeDeps();

  await createHost(
    request({ ...NEW_HOST, email: '  Hajnal@Aura.TEST ', displayName: '  Hajnal   Csillag ' }),
    deps,
  );

  assertEquals(calls[0]?.args, {
    new_email: 'hajnal@aura.test',
    new_display_name: 'Hajnal Csillag',
  });
});

Deno.test('hiányos vagy hibás kérésnél semmit nem hív (400)', async () => {
  const bodies = [
    { ...NEW_HOST, email: '' },
    { ...NEW_HOST, password: 123 },
    { email: NEW_HOST.email, password: NEW_HOST.password },
    'nem objektum',
    null,
  ];
  for (const body of bodies) {
    const { deps, steps } = fakeDeps();
    const response = await createHost(request(body), deps);
    assertEquals(response.status, 400);
    assertEquals(await response.json(), { error: 'invalid_request' });
    assertEquals(steps(), []);
  }

  const { deps, steps } = fakeDeps();
  const response = await createHost(request(undefined, 'GET'), deps);
  assertEquals(response.status, 400);
  assertEquals(steps(), []);
});
