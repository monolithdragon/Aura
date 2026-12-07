import { Stack, useLocalSearchParams } from 'expo-router';

import { ConversationScreen } from '@/features/chat/ui/ConversationScreen';

/**
 * Útvonal: aura://chat/<a beszélgetés azonosítója>
 * Egy beszélgetés. Hogy ki láthatja, azt a szerver dönti el: csak a tagjai.
 */
export default function ConversationRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: '' }} />
      <ConversationScreen conversationId={id} />
    </>
  );
}
