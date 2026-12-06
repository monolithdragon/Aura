import type { SupabaseClient } from '@supabase/supabase-js';

import { AppError } from '@/core/errors/AppError';
import type { Database } from '@/infrastructure/supabase/database.types';

import { createSupabaseAppSettingsRepository } from './supabaseAppSettingsRepository';

/** A Supabase válaszának alakja: adat VAGY hiba, és az állapotkód. */
type FakeResponse = {
  data: unknown;
  error: { message: string; code: string } | null;
  status: number;
};

/**
 * Egy „ál” Supabase kliens, ami mindig a megadott választ adja, és megjegyzi, mit küldött
 * az app (`update`, `eq`). A valódi szervert nem hívjuk.
 */
function fakeSupabase(response: FakeResponse) {
  const query = {
    select: jest.fn(),
    update: jest.fn(),
    eq: jest.fn(),
    single: async () => response,
    maybeSingle: async () => response,
  };
  // A láncolható metódusok (select, update, eq) magát a lekérdezést adják vissza
  query.select.mockReturnValue(query);
  query.update.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  const client = { from: jest.fn(() => query) };
  return {
    query,
    repository: createSupabaseAppSettingsRepository(client as unknown as SupabaseClient<Database>),
  };
}

const ROW = { maintenance_mode: true, updated_at: '2026-12-05T14:30:00+00:00' };

describe('supabaseAppSettingsRepository', () => {
  it('get: az adatbázis oszlopait az app fogalmaira fordítja', async () => {
    const { repository } = fakeSupabase({ data: ROW, error: null, status: 200 });

    await expect(repository.get()).resolves.toEqual({
      maintenanceMode: true,
      updatedAt: '2026-12-05T14:30:00+00:00',
    });
  });

  it('get: hálózati hibánál NETWORK kódú AppError', async () => {
    const { repository } = fakeSupabase({
      data: null,
      error: { message: 'TypeError: Network request failed', code: '' },
      status: 0,
    });

    const error = await repository.get().catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ code: 'NETWORK' });
  });

  it('update: csak a megadott mezőt küldi el, az egyetlen sorra', async () => {
    const { query, repository } = fakeSupabase({ data: ROW, error: null, status: 200 });

    await expect(repository.update({ maintenanceMode: true })).resolves.toEqual({
      maintenanceMode: true,
      updatedAt: '2026-12-05T14:30:00+00:00',
    });
    expect(query.update).toHaveBeenCalledWith({ maintenance_mode: true });
    expect(query.eq).toHaveBeenCalledWith('id', true);
  });

  it('update: ha egy sor sem változott (nem admin), FORBIDDEN kódú AppError', async () => {
    const { repository } = fakeSupabase({ data: null, error: null, status: 200 });

    const error = await repository
      .update({ maintenanceMode: true })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ code: 'FORBIDDEN' });
  });
});
