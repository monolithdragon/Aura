import { router } from 'expo-router';
import { StyleSheet } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Button, Screen } from '@/shared/ui';

/** Ideiglenes kezdőképernyő (a 7. feladatban az onboarding váltja fel). */
export default function HomeScreen() {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);

  return (
    <Screen style={styles.container}>
      <AppText variant="display" color="accent">
        {t('common.appName')}
      </AppText>
      <AppText color="textSecondary">{t('home.tagline')}</AppText>

      {/* Csak fejlesztés közben látszik */}
      {__DEV__ ? (
        <Button
          title={t('home.designSystem')}
          variant="secondary"
          onPress={() => router.push('/design-system')}
          style={styles.devButton}
        />
      ) : null}
    </Screen>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.sm,
    },
    devButton: {
      alignSelf: 'center',
      marginTop: theme.spacing.xl,
    },
  });
