import { useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Button, Screen } from '@/shared/ui';

/** Ideiglenes kezdőképernyő (a 7. feladatban az onboarding váltja fel). */
export default function HomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const styles = useThemedStyles(createStyles);

  return (
    <Screen style={styles.container}>
      <AppText variant="display" color="accent">
        {t('common.appName')}
      </AppText>
      <AppText color="textSecondary">{t('home.tagline')}</AppText>

      <Button
        title={t('settings.title')}
        variant="secondary"
        onPress={() => router.push('/settings')}
        style={styles.firstButton}
      />

      {/* Csak fejlesztés közben látszik */}
      {__DEV__ ? (
        <Button
          title={t('home.designSystem')}
          variant="ghost"
          onPress={() => router.push('/design-system')}
          style={styles.button}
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
    firstButton: {
      alignSelf: 'center',
      marginTop: theme.spacing.xl,
    },
    button: {
      alignSelf: 'center',
    },
  });
