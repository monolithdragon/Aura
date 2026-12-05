import { StyleSheet, View } from 'react-native';

import { DisplayNameForm } from '@/features/profile/ui/DisplayNameForm';
import { useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Button, Screen } from '@/shared/ui';

import { useCompleteOnboarding } from '../application/useCompleteOnboarding';

export type OnboardingScreenProps = {
  /** A Beállítások megnyitása (a nyelv és a téma már a fiók létrehozása előtt állítható) */
  onOpenSettings: () => void;
};

/**
 * Az első képernyő: üdvözlés, és a név kiválasztása (véletlen álnév 🎲 vagy saját név).
 * A „Kezdjük” gomb hozza létre az anonim fiókot, és menti el a nevet.
 */
export function OnboardingScreen({ onOpenSettings }: OnboardingScreenProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const completeOnboarding = useCompleteOnboarding();

  return (
    <Screen scroll>
      <View style={styles.header}>
        <AppText variant="display" color="accent">
          {t('common.appName')}
        </AppText>
        <AppText color="textSecondary">{t('home.tagline')}</AppText>
      </View>

      <AppText>{t('onboarding.intro')}</AppText>

      <DisplayNameForm
        label={t('onboarding.nameLabel')}
        submitLabel={t('onboarding.start')}
        onSubmit={completeOnboarding.mutateAsync}
      />

      <Button
        title={t('settings.title')}
        variant="ghost"
        onPress={onOpenSettings}
        style={styles.settings}
      />
    </Screen>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    header: {
      gap: theme.spacing.xs,
      marginTop: theme.spacing.xl,
    },
    settings: {
      alignSelf: 'center',
    },
  });
