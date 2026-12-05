import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Button, Screen } from '@/shared/ui';

export type StartupErrorScreenProps = {
  /** Újrapróbálás. Amíg fut, a gombon töltésjelző pörög */
  onRetry: () => Promise<unknown>;
};

/**
 * Induláskor látszik, ha van fiók, de nem érjük el a szervert (nincs internet, vagy
 * fejlesztés közben nem fut a helyi Supabase). A fiók megmarad: újrapróbálás után az app
 * ott folytatódik, ahol abbamaradt.
 */
export function StartupErrorScreen({ onRetry }: StartupErrorScreenProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const [retrying, setRetrying] = useState(false);

  const retry = async () => {
    setRetrying(true);
    try {
      await onRetry();
    } finally {
      setRetrying(false);
    }
  };

  return (
    <Screen style={styles.container}>
      <AppText variant="title" align="center">
        {t('startup.title')}
      </AppText>
      <AppText color="textSecondary" align="center">
        {t('startup.message')}
      </AppText>
      <Button
        title={t('startup.retry')}
        loading={retrying}
        onPress={() => void retry()}
        style={styles.button}
      />
    </Screen>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      justifyContent: 'center',
      gap: theme.spacing.md,
    },
    button: {
      alignSelf: 'center',
      marginTop: theme.spacing.md,
    },
  });
