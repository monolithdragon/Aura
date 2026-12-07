import { StyleSheet, View } from 'react-native';

import { AppError } from '@/core/errors/AppError';
import { useStartConversation } from '@/features/chat/application/conversationQueries';
import { errorMessage, type TFunction, useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Avatar, Button, LoadState, Screen } from '@/shared/ui';

import { useHostProfile } from '../application/hostDirectoryQueries';

export type HostProfileScreenProps = {
  hostId: string;
  /** A beszélgetés létrejött (vagy már megvolt): meg kell nyitni */
  onConversationStarted: (conversationId: string) => void;
};

/**
 * Egy host profilja: neve, bemutatkozása, és az „Üzenet küldése” gomb. A gomb beszélgetést
 * indít vele, vagy ha már van, azt nyitja meg (a szerver nem hoz létre másodikat).
 */
export function HostProfileScreen({ hostId, onConversationStarted }: HostProfileScreenProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const host = useHostProfile(hostId);
  const startConversation = useStartConversation();

  if (host.data === undefined) {
    return (
      <Screen edges={['bottom', 'left', 'right']}>
        <LoadState error={host.error} onRetry={host.refetch} retrying={host.isFetching} />
      </Screen>
    );
  }

  if (host.data === null) {
    return (
      <Screen edges={['bottom', 'left', 'right']} style={styles.centered}>
        <AppText color="textSecondary" align="center">
          {t('hostDirectory.unavailable')}
        </AppText>
      </Screen>
    );
  }

  const { displayName, bio } = host.data;

  return (
    // Fölül nem kell biztonsági sáv: a fejléc (a „vissza” nyíllal) már helyet hagy
    <Screen scroll edges={['bottom', 'left', 'right']}>
      <View style={styles.identity}>
        <Avatar name={displayName} size="lg" />
        <AppText variant="title" align="center">
          {displayName}
        </AppText>
      </View>

      <AppText color={bio ? 'text' : 'textMuted'}>{bio ?? t('hostDirectory.noBio')}</AppText>

      {startConversation.error ? (
        <AppText color="danger" accessibilityRole="alert">
          {startErrorMessage(t, startConversation.error)}
        </AppText>
      ) : null}

      <Button
        title={t('hostDirectory.sendMessage')}
        size="lg"
        fullWidth
        loading={startConversation.isPending}
        onPress={() =>
          startConversation.mutate(hostId, { onSuccess: (id) => onConversationStarted(id) })
        }
      />
      <AppText variant="caption" color="textSecondary" align="center">
        {t('hostDirectory.privacy')}
      </AppText>
    </Screen>
  );
}

/** A beszélgetés indításának hibája: ha a host közben elérhetetlen lett, azt külön megírjuk. */
function startErrorMessage(t: TFunction, error: unknown): string {
  if (error instanceof AppError && error.code === 'NOT_FOUND') {
    return t('hostDirectory.unavailable');
  }
  return errorMessage(t, error);
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    identity: {
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    centered: {
      justifyContent: 'center',
    },
  });
