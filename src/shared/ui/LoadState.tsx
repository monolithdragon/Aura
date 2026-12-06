import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { errorMessage, useTranslation } from '@/shared/i18n';
import { type Theme, useTheme, useThemedStyles } from '@/shared/theme';

import { AppText } from './AppText';
import { Button } from './Button';

export type LoadStateProps = {
  /** A lekérdezés hibája. Ha nincs, a töltésjelző látszik */
  error?: unknown;
  /** Újrapróbálás (pl. a lekérdezés `refetch`-e) */
  onRetry: () => unknown;
  /** Épp újrapróbál: a gombon töltésjelző pörög */
  retrying?: boolean;
};

/**
 * Amíg egy képernyő adata nincs meg: töltésjelző, vagy hiba esetén érthető üzenet és egy
 * „Újrapróbálás” gomb. Így minden képernyő ugyanúgy jelzi a töltést és a hibát.
 */
export function LoadState({ error, onRetry, retrying = false }: LoadStateProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  if (!error) {
    return (
      <View style={styles.container}>
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppText color="textSecondary" align="center" accessibilityRole="alert">
        {errorMessage(t, error)}
      </AppText>
      <Button
        title={t('common.retry')}
        variant="secondary"
        loading={retrying}
        onPress={() => void onRetry()}
        style={styles.button}
      />
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.md,
      padding: theme.spacing.lg,
    },
    button: {
      alignSelf: 'center',
    },
  });
