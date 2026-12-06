import type { SupabaseClient } from '@supabase/supabase-js';

import { AppError } from '@/core/errors/AppError';
import type { Database } from '@/infrastructure/supabase/database.types';

import { createSupabaseAdminRepository } from './supabaseAdminRepository';

/** A Supabase válaszának alakja: adat VAGY hiba, és az állapotkód. */
type FakeResponse = {
  data: unknown;
  error: { message: string; code: string } | null;
  status: number;
};

/**
 * Egy „ál” Supabase kliens, ami mindig a megadott választ adja. A valódi szervert nem
 * hívjuk: itt csak azt teszteljük, hogyan alakítja át a repository a válaszokat.
 * (Hogy a szerver tényleg csak az adminnak válaszol, azt a pgTAP teszt ellenőrzi.)
 */
function fakeSupabase(response: FakeResponse) {
  // Az `rpc(...)` eredményére a `.single()` is hívható, és meg is „várható” (await)
  const rpcResult = Object.assign(Promise.resolve(response), {
    single: async () => response,
  });
  const client = { rpc: jest.fn(() => rpcResult) };
  return {
    client,
    repository: createSupabaseAdminRepository(client as unknown as SupabaseClient<Database>),
  };
}

describe('supabaseAdminRepository', () => {
  it('getOverview: az adatbázis oszlopait az app fogalmaira fordítja', async () => {
    const { client, repository } = fakeSupabase({
      data: {
        active_hosts: 3,
        inactive_hosts: 1,
        anonymous_users: 120,
        named_anonymous_users: 98,
        new_anonymous_users_7d: 12,
      },
      error: null,
      status: 200,
    });

    await expect(repository.getOverview()).resolves.toEqual({
      activeHosts: 3,
      inactiveHosts: 1,
      anonymousUsers: 120,
      namedAnonymousUsers: 98,
      newAnonymousUsers7d: 12,
    });
    expect(client.rpc).toHaveBeenCalledWith('admin_overview');
  });

  it('getOverview: ha nem admin hívja (403), FORBIDDEN kódú AppError', async () => {
    const { repository } = fakeSupabase({
      data: null,
      error: { message: 'forbidden', code: '42501' },
      status: 403,
    });

    const error = await repository.getOverview().catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ code: 'FORBIDDEN' });
  });

  it('getAuditLog: a sorokat naplóbejegyzésekké alakítja', async () => {
    const { repository } = fakeSupabase({
      data: [
        {
          id: 42,
          created_at: '2026-12-05T14:30:00+00:00',
          actor_id: null,
          actor_name: null,
          table_name: 'app_settings',
          record_id: 'true',
          action: 'UPDATE',
          old_data: { maintenance_mode: false },
          new_data: { maintenance_mode: true },
        },
      ],
      error: null,
      status: 200,
    });

    await expect(repository.getAuditLog()).resolves.toEqual([
      {
        id: 42,
        createdAt: '2026-12-05T14:30:00+00:00',
        actorId: null,
        actorName: null,
        table: 'app_settings',
        recordId: 'true',
        action: 'UPDATE',
        oldData: { maintenance_mode: false },
        newData: { maintenance_mode: true },
      },
    ]);
  });

  it('getAuditLog: a kurzort (before_id) és az oldal méretét is elküldi', async () => {
    const { client, repository } = fakeSupabase({ data: [], error: null, status: 200 });

    await repository.getAuditLog(42);

    expect(client.rpc).toHaveBeenCalledWith('admin_audit_log', { before_id: 42, page_size: 30 });
  });
});
