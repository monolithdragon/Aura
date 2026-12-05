import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppError } from '@/core/errors/AppError';
import { useTranslation } from '@/shared/i18n';
import { type Theme, useTheme, useThemedStyles } from '@/shared/theme';
import { AppText, Button, Screen } from '@/shared/ui';

import { useSignOut, useVerifiedTotpFactor } from '../application/staffAuth';
import { TwoFactorCodeForm } from './TwoFactorCodeForm';
import { TwoFactorSetup } from './TwoFactorSetup';

/**
 * A munkatárs jelszóval már belépett, de a 2FA még hiányzik (aal1). Ha még nincs hitelesítő
 * appja, a beállítás jön; ha van, a 6 jegyű kódját kérjük. Innen ki is lehet jelentkezni.
 */
export function TwoFactorScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const factor = useVerifiedTotpFactor();
  const signOut = useSignOut();

  let content;
  if (factor.isPending) {
    content = <ActivityIndicator color={theme.colors.accent} style={styles.loading} />;
  } else if (factor.isError) {
    content = (
      <View style={styles.block}>
        <AppText color="danger" accessibilityRole="alert">
          {factor.error instanceof AppError && factor.error.code === 'NETWORK'
            ? t('errors.network')
            : t('errors.unknown')}
        </AppText>
        <Button title={t('startup.retry')} onPress={() => void factor.refetch()} />
      </View>
    );
  } else if (factor.data === null) {
    content = <TwoFactorSetup />;
  } else {
    content = (
      <View style={styles.block}>
        <AppText>{t('staff.twoFactor.verifyIntro')}</AppText>
        <TwoFactorCodeForm factorId={factor.data} />
        <AppText variant="caption" color="textSecondary">
          {t('staff.twoFactor.lostDevice')}
        </AppText>
      </View>
    );
  }

  return (
    <Screen scroll edges={['bottom', 'left', 'right']}>
      {content}
      <Button
        title={t('staff.signOut')}
        variant="ghost"
        loading={signOut.isPending}
        onPress={() => signOut.mutate()}
        style={styles.signOut}
      />
    </Screen>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    block: {
      gap: theme.spacing.md,
    },
    loading: {
      marginVertical: theme.spacing.xl,
    },
    signOut: {
      alignSelf: 'center',
      marginTop: theme.spacing.lg,
    },
  });
