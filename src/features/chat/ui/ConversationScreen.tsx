import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Avatar, LoadState, Screen } from '@/shared/ui';

import { useConversation } from '../application/conversationQueries';

export type ConversationScreenProps = {
  conversationId: string;
};

/**
 * Egy beszélgetés. Egyelőre csak azt mutatja, kivel beszélgetsz: az üzenetek a 11. feladatban
 * kerülnek ide (chat-core).
 */
export function ConversationScreen({ conversationId }: ConversationScreenProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const { conversation, partner } = useConversation(conversationId);

  if (conversation.data === undefined) {
    return (
      <Screen edges={['bottom', 'left', 'right']}>
        <LoadState
          error={conversation.error}
          onRetry={conversation.refetch}
          retrying={conversation.isFetching}
        />
      </Screen>
    );
  }

  if (conversation.data === null) {
    return (
      <Screen edges={['bottom', 'left', 'right']} style={styles.centered}>
        <AppText color="textSecondary" align="center">
          {t('chat.unavailable')}
        </AppText>
      </Screen>
    );
  }

  // A név addig üres, amíg a beszélgetőtárs profilja meg nem jön
  const partnerName = partner.data?.displayName ?? '';

  return (
    // Fölül nem kell biztonsági sáv: a fejléc (a „vissza” nyíllal) már helyet hagy
    <Screen edges={['bottom', 'left', 'right']} style={styles.centered}>
      <View style={styles.identity}>
        {partnerName ? <Avatar name={partnerName} size="lg" /> : null}
        <AppText variant="title" align="center">
          {partnerName}
        </AppText>
      </View>
      <AppText color="textSecondary" align="center">
        {t('chat.comingSoon')}
      </AppText>
    </Screen>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    centered: {
      justifyContent: 'center',
    },
    identity: {
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
  });
