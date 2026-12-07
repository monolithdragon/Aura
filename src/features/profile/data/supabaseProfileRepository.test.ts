import type { SupabaseClient } from '@supabase/supabase-js';

import { AppError } from '@/core/errors/AppError';
import type { Database } from '@/infrastructure/supabase/database.types';

import { DisplayNameError } from '../domain/displayName';
import { createSupabaseProfileRepository } from './supabaseProfileRepository';

/** A Supabase válaszának alakja: adat VAGY hiba, és az állapotkód. */
type FakeResponse = {
  data: unknown;
  error: { message: string; code: string } | null;
  status: number;
};

/**
 * Egy „ál” Supabase kliens, ami mindig a megadott választ adja. A valódi szervert nem
 * hívjuk: itt csak azt teszteljük, hogyan alakítja át a repository a válaszokat.
 */
function fakeSupabase(response: FakeResponse) {
  const query = {
    select: () => query,
    eq: () => query,
    maybeSingle: async () => response,
  };
  const client = {
    from: jest.fn(() => query),
    rpc: jest.fn(async () => response),
  };
  return {
    client,
    repository: createSupabaseProfileRepository(client as unknown as SupabaseClient<Database>),
  };
}

describe('supabaseProfileRepository', () => {
  it('getProfile: az adatbázis oszlopait az app fogalmaira fordítja', async () => {
    const { repository } = fakeSupabase({
      data: {
        id: 'u1',
        role: 'host',
        display_name: 'Napsugár',
        is_active: true,
        bio: 'Szívesen meghallgatlak.',
      },
      error: null,
      status: 200,
    });

    await expect(repository.getProfile('u1')).resolves.toEqual({
      id: 'u1',
      role: 'host',
      displayName: 'Napsugár',
      isActive: true,
      bio: 'Szívesen meghallgatlak.',
    });
  });

  it('getProfile: ha nincs ilyen profil, null', async () => {
    const { repository } = fakeSupabase({ data: null, error: null, status: 200 });

    await expect(repository.getProfile('u1')).resolves.toBeNull();
  });

  it('updateDisplayName: a mentett nevet adja vissza', async () => {
    const { client, repository } = fakeSupabase({
      data: 'Csendes Bagoly',
      error: null,
      status: 200,
    });

    await expect(repository.updateDisplayName('Csendes Bagoly')).resolves.toBe('Csendes Bagoly');
    expect(client.rpc).toHaveBeenCalledWith('update_display_name', { new_name: 'Csendes Bagoly' });
  });

  it.each([
    ['display_name_taken', '23505', 409, 'taken'],
    ['display_name_reserved', '22023', 400, 'reserved'],
    ['display_name_invalid', '22023', 400, 'invalid'],
  ])(
    'updateDisplayName: a szerver %s hibáját DisplayNameError-rá alakítja',
    async (message, code, status, problem) => {
      const { repository } = fakeSupabase({ data: null, error: { message, code }, status });

      const error = await repository.updateDisplayName('Valaki').catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(DisplayNameError);
      expect(error).toMatchObject({ problem });
    },
  );

  it('updateDisplayName: hálózati hibánál NETWORK kódú AppError', async () => {
    const { repository } = fakeSupabase({
      data: null,
      error: { message: 'TypeError: Network request failed', code: '' },
      status: 0,
    });

    const error = await repository.updateDisplayName('Valaki').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ code: 'NETWORK' });
  });

  it('updateBio: a mentett szöveget adja vissza', async () => {
    const { client, repository } = fakeSupabase({
      data: 'Szívesen meghallgatlak.',
      error: null,
      status: 200,
    });

    await expect(repository.updateBio('Szívesen meghallgatlak.')).resolves.toBe(
      'Szívesen meghallgatlak.',
    );
    expect(client.rpc).toHaveBeenCalledWith('update_bio', { new_bio: 'Szívesen meghallgatlak.' });
  });

  it('updateBio: törléskor (üres szöveg) null', async () => {
    const { repository } = fakeSupabase({ data: null, error: null, status: 200 });

    await expect(repository.updateBio('')).resolves.toBeNull();
  });

  it('updateBio: ha nem munkatárs hívja (403), FORBIDDEN kódú AppError', async () => {
    const { repository } = fakeSupabase({
      data: null,
      error: { message: 'forbidden', code: '42501' },
      status: 403,
    });

    const error = await repository.updateBio('Szia!').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ code: 'FORBIDDEN', message: 'forbidden' });
  });
});
