import type { SupabaseClient } from '@supabase/supabase-js';

import { AppError } from '@/core/errors/AppError';
import type { Database } from '@/infrastructure/supabase/database.types';
import { fromPostgrestError } from '@/infrastructure/supabase/errors';

import type { ConversationRepository } from '../domain/Conversation';

/** A Postgres hibakódja, ha egy azonosító nem érvényes uuid (pl. `/chat/abc`). */
const INVALID_UUID = '22P02';

/**
 * A ConversationRepository megvalósítása Supabase-zel.
 *
 * - Beszélgetést csak a `start_direct_conversation` függvény (RPC) hoz létre: az app közvetlenül
 *   nem írhat a táblába. A függvény ellenőrzi, ki indíthat és kivel.
 * - Olvasni egyszerű lekérdezéssel lehet: az RLS csak a saját beszélgetéseket adja ki.
 */
export function createSupabaseConversationRepository(
  supabase: SupabaseClient<Database>,
): ConversationRepository {
  return {
    async startDirect(hostId) {
      const { data, error, status } = await supabase.rpc('start_direct_conversation', {
        target_host_id: hostId,
      });
      if (error) {
        // A host nem érhető el (letiltották, vagy nincs ilyen): a felület ezt külön jelzi
        if (error.message === 'host_not_found') {
          throw new AppError('NOT_FOUND', error.message, error);
        }
        throw fromPostgrestError(error, status);
      }
      return data;
    },

    async getConversation(conversationId) {
      const { data, error, status } = await supabase
        .from('conversations')
        .select('id, type, host_id, anonymous_id, created_at')
        .eq('id', conversationId)
        .maybeSingle();
      if (error) {
        // Nem is azonosító (pl. egy elgépelt mélylinkben): nincs ilyen beszélgetés
        if (error.code === INVALID_UUID) {
          return null;
        }
        throw fromPostgrestError(error, status);
      }
      return data
        ? {
            id: data.id,
            type: data.type,
            hostId: data.host_id,
            anonymousId: data.anonymous_id,
            createdAt: data.created_at,
          }
        : null;
    },
  };
}
