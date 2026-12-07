/** A beszélgetés fajtája: anonim felhasználó és host között, vagy csoport (16. feladat). */
export type ConversationType = 'direct' | 'group';

/** Egy beszélgetés (az üzenetei a 11. feladatban jönnek). */
export type Conversation = {
  id: string;
  type: ConversationType;
  /** A host: a közvetlen beszélgetésben a beszélgetőtárs, a csoportban a létrehozója */
  hostId: string;
  /** Az anonim felhasználó (csak a közvetlen beszélgetésben, a csoportban `null`) */
  anonymousId: string | null;
  /** Mikor jött létre (ISO formátumú időpont) */
  createdAt: string;
};

/**
 * Ki a beszélgetőtárs? A host szemével az anonim felhasználó, mindenki más szemével a host.
 */
export function partnerIdOf(conversation: Conversation, myUserId: string): string | null {
  return conversation.hostId === myUserId ? conversation.anonymousId : conversation.hostId;
}

/**
 * A beszélgetések elérése. A megvalósítás a data rétegben van (supabaseConversationRepository.ts).
 * Hogy ki mit lát és mit indíthat, azt a szerver dönti el.
 */
export interface ConversationRepository {
  /**
   * Beszélgetés indítása egy hosttal. Ha már van közös beszélgetésük, azt adja (nem jön
   * létre új). A beszélgetés azonosítójával tér vissza.
   *
   * Ha a host nem érhető el (pl. közben letiltották): `AppError('NOT_FOUND')`. Csak anonim
   * felhasználó indíthat beszélgetést, másnál: `AppError('FORBIDDEN')`.
   */
  startDirect(hostId: string): Promise<string>;
  /** Egy beszélgetés. `null`, ha nincs ilyen, vagy a bejelentkezett felhasználó nem tagja */
  getConversation(conversationId: string): Promise<Conversation | null>;
}

// A ConversationRepository felvétele az app szolgáltatásai közé (lásd core/di/ServiceProvider.tsx)
declare module '@/core/di/ServiceProvider' {
  interface Services {
    conversations: ConversationRepository;
  }
}
