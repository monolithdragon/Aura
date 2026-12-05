import { useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';

import { useMyProfile } from '@/features/profile/application/profileQueries';
import { useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Button, Screen } from '@/shared/ui';

/** Ideiglenes kezdőképernyő (a 10. feladatban a hostlista váltja fel). */
export default function HomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const styles = useThemedStyles(createStyles);
  const { data: profile } = useMyProfile();

  return (
    <Screen style={styles.container}>
      <AppText variant="display" color="accent">
        {t('common.appName')}
      </AppText>
      {profile?.displayName ? (
        <AppText variant="heading">{t('home.greeting', { name: profile.displayName })}</AppText>
      ) : null}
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
