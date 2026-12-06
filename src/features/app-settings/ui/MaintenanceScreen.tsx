import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Button, Screen } from '@/shared/ui';

import { useAppSettings } from '../application/appSettingsQueries';

export type MaintenanceScreenProps = {
  /** A Beállítások megnyitása (a nyelv és a téma karbantartás alatt is állítható) */
  onOpenSettings: () => void;
};

/**
 * Karbantartás alatt az anonim felhasználók ezt látják (a munkatársak nem). Ha az admin
 * kikapcsolja a karbantartási módot, az app magától visszaáll: félpercenként megnézi
 * (lásd useAppSettings), és az „Újrapróbálás” gombbal azonnal is meg lehet nézni.
 */
export function MaintenanceScreen({ onOpenSettings }: MaintenanceScreenProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const settings = useAppSettings();
  const [checking, setChecking] = useState(false);

  const checkAgain = async () => {
    setChecking(true);
    try {
      await settings.refetch();
    } finally {
      setChecking(false);
    }
  };

  return (
    <Screen style={styles.container}>
      <AppText variant="title" align="center">
        {t('maintenance.title')}
      </AppText>
      <AppText color="textSecondary" align="center">
        {t('maintenance.message')}
      </AppText>
      <Button
        title={t('common.retry')}
        loading={checking}
        onPress={() => void checkAgain()}
        style={styles.button}
      />
      <AppText variant="caption" color="textSecondary" align="center">
        {t('maintenance.autoCheck')}
      </AppText>
      <Button
        title={t('settings.title')}
        variant="ghost"
        onPress={onOpenSettings}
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
      marginTop: theme.spacing.sm,
    },
  });
