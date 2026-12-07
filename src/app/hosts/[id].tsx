import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { HostProfileScreen } from '@/features/host-directory/ui/HostProfileScreen';

/**
 * Útvonal: aura://hosts/<a host azonosítója>
 * Egy host profilja (csak anonim felhasználónak, lásd AppNavigator).
 */
export default function HostProfileRoute() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <>
      {/* Fejléc a „vissza” nyíllal, cím nélkül: a host neve a képernyőn nagyban látszik */}
      <Stack.Screen options={{ headerShown: true, title: '' }} />
      <HostProfileScreen
        hostId={id}
        // A beszélgetés a profil HELYÉRE kerül: onnan visszalépve a hostlista jön
        onConversationStarted={(conversationId) =>
          router.replace({ pathname: '/chat/[id]', params: { id: conversationId } })
        }
      />
    </>
  );
}
