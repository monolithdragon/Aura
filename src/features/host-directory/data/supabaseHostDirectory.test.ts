import type { SupabaseClient } from '@supabase/supabase-js';

import { AppError } from '@/core/errors/AppError';
import type { Database } from '@/infrastructure/supabase/database.types';

import { createSupabaseHostDirectory } from './supabaseHostDirectory';

/** A Supabase válaszának alakja: adat VAGY hiba, és az állapotkód. */
type FakeResponse = {
  data: unknown;
  error: { message: string; code: string } | null;
  status: number;
};

/**
 * Egy „ál” Supabase kliens, ami mindig a megadott választ adja, és feljegyzi a lekérdezés
 * lépéseit (`calls`), így ellenőrizhető, milyen szűrőkkel kérdeztünk. Hogy a szerver
 * tényleg csak az aktív hostokat adja ki, azt a pgTAP tesztek ellenőrzik.
 */
function fakeSupabase(response: FakeResponse) {
  const calls: unknown[][] = [];
  const query = {
    select: (...args: unknown[]) => record('select', args),
    in: (...args: unknown[]) => record('in', args),
    eq: (...args: unknown[]) => record('eq', args),
    not: (...args: unknown[]) => record('not', args),
    order: async (...args: unknown[]) => {
      calls.push(['order', ...args]);
      return response;
    },
    maybeSingle: async () => response,
  };
  function record(name: string, args: unknown[]) {
    calls.push([name, ...args]);
    return query;
  }
  const client = { from: jest.fn(() => query) };
  return {
    calls,
    directory: createSupabaseHostDirectory(client as unknown as SupabaseClient<Database>),
  };
}

describe('supabaseHostDirectory', () => {
  it('listHosts: csak az aktív, névvel rendelkező hostokat kéri (az admint is), név szerint', async () => {
    const { calls, directory } = fakeSupabase({
      data: [{ id: 'host-1', display_name: 'Napsugár', bio: 'Szívesen meghallgatlak.' }],
      error: null,
      status: 200,
    });

    await expect(directory.listHosts()).resolves.toEqual([
      { id: 'host-1', displayName: 'Napsugár', bio: 'Szívesen meghallgatlak.' },
    ]);
    expect(calls).toEqual([
      ['select', 'id, display_name, bio'],
      ['in', 'role', ['host', 'admin']],
      ['eq', 'is_active', true],
      ['not', 'display_name', 'is', null],
      ['order', 'display_name'],
    ]);
  });

  it('getHost: egy host, vagy null, ha nincs ilyen aktív host', async () => {
    const found = fakeSupabase({
      data: { id: 'host-1', display_name: 'Napsugár', bio: null },
      error: null,
      status: 200,
    });
    const missing = fakeSupabase({ data: null, error: null, status: 200 });

    await expect(found.directory.getHost('host-1')).resolves.toEqual({
      id: 'host-1',
      displayName: 'Napsugár',
      bio: null,
    });
    expect(found.calls).toContainEqual(['eq', 'id', 'host-1']);
    await expect(missing.directory.getHost('host-9')).resolves.toBeNull();
  });

  it('getHost: érvénytelen azonosítónál (pl. elgépelt mélylink) null, nem hiba', async () => {
    const { directory } = fakeSupabase({
      data: null,
      error: { message: 'invalid input syntax for type uuid: "abc"', code: '22P02' },
      status: 400,
    });

    await expect(directory.getHost('abc')).resolves.toBeNull();
  });

  it('hálózati hibánál NETWORK kódú AppError', async () => {
    const { directory } = fakeSupabase({
      data: null,
      error: { message: 'TypeError: Network request failed', code: '' },
      status: 0,
    });

    const error = await directory.listHosts().catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ code: 'NETWORK' });
  });
});
