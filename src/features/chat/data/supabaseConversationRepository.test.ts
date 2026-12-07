import type { SupabaseClient } from '@supabase/supabase-js';

import { AppError } from '@/core/errors/AppError';
import type { Database } from '@/infrastructure/supabase/database.types';

import { createSupabaseConversationRepository } from './supabaseConversationRepository';

/** A Supabase válaszának alakja: adat VAGY hiba, és az állapotkód. */
type FakeResponse = {
  data: unknown;
  error: { message: string; code: string } | null;
  status: number;
};

/**
 * Egy „ál” Supabase kliens, ami mindig a megadott választ adja. Hogy ki indíthat
 * beszélgetést és ki mit lát, azt a pgTAP tesztek ellenőrzik; itt csak az átalakítást.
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
    conversations: createSupabaseConversationRepository(
      client as unknown as SupabaseClient<Database>,
    ),
  };
}

describe('supabaseConversationRepository', () => {
  it('startDirect: a beszélgetés azonosítóját adja vissza', async () => {
    const { client, conversations } = fakeSupabase({ data: 'conv-1', error: null, status: 200 });

    await expect(conversations.startDirect('host-1')).resolves.toBe('conv-1');
    expect(client.rpc).toHaveBeenCalledWith('start_direct_conversation', {
      target_host_id: 'host-1',
    });
  });

  it('startDirect: ha a host nem érhető el, NOT_FOUND kódú AppError', async () => {
    const { conversations } = fakeSupabase({
      data: null,
      error: { message: 'host_not_found', code: 'P0001' },
      status: 400,
    });

    const error = await conversations.startDirect('host-9').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ code: 'NOT_FOUND', message: 'host_not_found' });
  });

  it('startDirect: ha nem anonim felhasználó hívja (403), FORBIDDEN kódú AppError', async () => {
    const { conversations } = fakeSupabase({
      data: null,
      error: { message: 'forbidden', code: '42501' },
      status: 403,
    });

    const error = await conversations.startDirect('host-1').catch((caught: unknown) => caught);

    expect(error).toMatchObject({ code: 'FORBIDDEN' });
  });

  it('getConversation: az adatbázis oszlopait az app fogalmaira fordítja', async () => {
    const { conversations } = fakeSupabase({
      data: {
        id: 'conv-1',
        type: 'direct',
        host_id: 'host-1',
        anonymous_id: 'user-1',
        created_at: '2026-12-06T15:00:00+00:00',
      },
      error: null,
      status: 200,
    });

    await expect(conversations.getConversation('conv-1')).resolves.toEqual({
      id: 'conv-1',
      type: 'direct',
      hostId: 'host-1',
      anonymousId: 'user-1',
      createdAt: '2026-12-06T15:00:00+00:00',
    });
  });

  it('getConversation: ha nincs ilyen (vagy nem tagja), null', async () => {
    const { conversations } = fakeSupabase({ data: null, error: null, status: 200 });

    await expect(conversations.getConversation('conv-9')).resolves.toBeNull();
  });

  it('getConversation: érvénytelen azonosítónál (pl. elgépelt mélylink) null, nem hiba', async () => {
    const { conversations } = fakeSupabase({
      data: null,
      error: { message: 'invalid input syntax for type uuid: "abc"', code: '22P02' },
      status: 400,
    });

    await expect(conversations.getConversation('abc')).resolves.toBeNull();
  });
});
