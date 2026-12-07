import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useServices } from '@/core/di/ServiceProvider';
import { useSession } from '@/features/auth/application/SessionProvider';
import { useProfile } from '@/features/profile/application/profileQueries';

import { partnerIdOf } from '../domain/Conversation';

/** A beszélgetések lekérdezéseinek kulcsai a gyorsítótárban. */
export const conversationKeys = {
  all: ['conversations'] as const,
  detail: (conversationId: string) => ['conversations', 'detail', conversationId] as const,
};

/**
 * Beszélgetés indítása egy hosttal (ha már van, azt adja). A beszélgetés azonosítóját adja.
 * Siker után a beszélgetések elavulnak (a 11. feladat listája is ebből frissül).
 */
export function useStartConversation() {
  const { conversations } = useServices();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (hostId: string) => conversations.startDirect(hostId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: conversationKeys.all }),
  });
}

/**
 * Egy beszélgetés és a beszélgetőtárs profilja.
 *
 * - `conversation`: a beszélgetés lekérdezése (`data`: `undefined` = még nem tudjuk,
 *   `null` = nincs ilyen, vagy nem a miénk);
 * - `partner`: a beszélgetőtárs profilja (amíg a beszélgetés nincs meg, nem kérdez le semmit).
 */
export function useConversation(conversationId: string) {
  const { conversations } = useServices();
  const { session } = useSession();
  const myUserId = session.status === 'signedIn' ? session.userId : null;

  const conversation = useQuery({
    queryKey: conversationKeys.detail(conversationId),
    queryFn: () => conversations.getConversation(conversationId),
  });

  const partnerId = conversation.data && myUserId ? partnerIdOf(conversation.data, myUserId) : null;
  const partner = useProfile(partnerId);

  return { conversation, partner };
}
