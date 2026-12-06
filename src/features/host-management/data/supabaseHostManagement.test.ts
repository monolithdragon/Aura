import {
  FunctionsFetchError,
  FunctionsHttpError,
  type SupabaseClient,
} from '@supabase/supabase-js';

import { AppError } from '@/core/errors/AppError';
import { DisplayNameError } from '@/features/profile/domain/displayName';
import type { Database } from '@/infrastructure/supabase/database.types';

import { NewHostError } from '../domain/HostManagement';
import { createSupabaseHostManagement } from './supabaseHostManagement';

/** A Supabase válaszának alakja: adat VAGY hiba, és az állapotkód. */
type FakeResponse = {
  data: unknown;
  error: unknown;
  status?: number;
};

/**
 * Egy „ál” Supabase kliens, ami mindig a megadott választ adja (az `rpc` és a
 * `functions.invoke` is). Hogy a szerver tényleg csak az adminnak válaszol, azt a pgTAP és a
 * Deno tesztek ellenőrzik; itt csak az átalakítást.
 */
function fakeSupabase(response: FakeResponse) {
  const client = {
    rpc: jest.fn(async () => response),
    functions: { invoke: jest.fn(async () => response) },
  };
  return {
    client,
    hosts: createSupabaseHostManagement(client as unknown as SupabaseClient<Database>),
  };
}

/** Az Edge Function hibaválasza: állapotkód és `{ error: '<kód>' }`. */
function functionError(status: number, code: string) {
  return new FunctionsHttpError({ status, json: async () => ({ error: code }) });
}

const NEW_HOST = {
  displayName: 'Hajnal',
  email: 'hajnal@aura.test',
  password: 'kx7q-m3vh-9twp-ra4e',
};

describe('supabaseHostManagement', () => {
  it('listHosts: az adatbázis oszlopait az app fogalmaira fordítja', async () => {
    const { client, hosts } = fakeSupabase({
      data: [
        {
          id: 'host-1',
          email: 'host@aura.test',
          display_name: 'Napsugár',
          is_active: true,
          two_factor_enabled: false,
          created_at: '2026-12-01T10:00:00+00:00',
          last_sign_in_at: null,
        },
      ],
      error: null,
      status: 200,
    });

    await expect(hosts.listHosts()).resolves.toEqual([
      {
        id: 'host-1',
        email: 'host@aura.test',
        displayName: 'Napsugár',
        isActive: true,
        twoFactorEnabled: false,
        createdAt: '2026-12-01T10:00:00+00:00',
        lastSignInAt: null,
      },
    ]);
    expect(client.rpc).toHaveBeenCalledWith('admin_hosts');
  });

  it('listHosts: ha nem admin hívja (403), FORBIDDEN kódú AppError', async () => {
    const { hosts } = fakeSupabase({
      data: null,
      error: { message: 'forbidden', code: '42501' },
      status: 403,
    });

    await expect(hosts.listHosts()).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('createHost: az Edge Functiont hívja, és az új host azonosítóját adja', async () => {
    const { client, hosts } = fakeSupabase({ data: { id: 'new-host' }, error: null });

    await expect(hosts.createHost(NEW_HOST)).resolves.toBe('new-host');
    expect(client.functions.invoke).toHaveBeenCalledWith('admin-create-host', { body: NEW_HOST });
  });

  it.each([
    [409, 'email_taken', 'emailTaken'],
    [400, 'email_invalid', 'emailInvalid'],
    [400, 'weak_password', 'weakPassword'],
  ])('createHost: %i %s → NewHostError(%s)', async (status, code, problem) => {
    const { hosts } = fakeSupabase({ data: null, error: functionError(status, code) });

    const error = await hosts.createHost(NEW_HOST).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(NewHostError);
    expect(error).toMatchObject({ problem });
  });

  it.each([
    [409, 'display_name_taken', 'taken'],
    [400, 'display_name_reserved', 'reserved'],
    [400, 'display_name_invalid', 'invalid'],
  ])('createHost: %i %s → DisplayNameError(%s)', async (status, code, problem) => {
    const { hosts } = fakeSupabase({ data: null, error: functionError(status, code) });

    const error = await hosts.createHost(NEW_HOST).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(DisplayNameError);
    expect(error).toMatchObject({ problem });
  });

  it('createHost: ha nem admin hívja, FORBIDDEN; hálózati hibánál NETWORK', async () => {
    const forbidden = fakeSupabase({ data: null, error: functionError(403, 'forbidden') });
    await expect(forbidden.hosts.createHost(NEW_HOST)).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });

    const offline = fakeSupabase({
      data: null,
      error: new FunctionsFetchError(new TypeError('Network request failed')),
    });
    const error = await offline.hosts.createHost(NEW_HOST).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ code: 'NETWORK' });
  });

  it('setActive és resetTwoFactor: a megfelelő függvényt hívja a host azonosítójával', async () => {
    const { client, hosts } = fakeSupabase({ data: null, error: null, status: 204 });

    await hosts.setActive('host-1', false);
    await hosts.resetTwoFactor('host-1');

    expect(client.rpc).toHaveBeenNthCalledWith(1, 'admin_set_host_active', {
      host_id: 'host-1',
      active: false,
    });
    expect(client.rpc).toHaveBeenNthCalledWith(2, 'admin_reset_host_two_factor', {
      host_id: 'host-1',
    });
  });

  it('setActive: a szerver hibáját AppError-rá alakítja', async () => {
    const { hosts } = fakeSupabase({
      data: null,
      error: { message: 'forbidden', code: '42501' },
      status: 403,
    });

    await expect(hosts.setActive('host-1', true)).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
});
