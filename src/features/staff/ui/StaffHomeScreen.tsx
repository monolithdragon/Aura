import { StyleSheet } from 'react-native';

import { useMyProfile } from '@/features/profile/application/profileQueries';
import { isStaffRole } from '@/features/profile/domain/Profile';
import { useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Button, Screen } from '@/shared/ui';

import { useSignOut } from '../application/staffAuth';

export type StaffHomeScreenProps = {
  /** A Beállítások megnyitása */
  onOpenSettings: () => void;
};

/**
 * A munkatársak (host, admin) kezdőképernyője 2FA után. Ideiglenes: a 10–11. feladatban a
 * beszélgetések listája, a 9.-ben az admin dashboard gombja kerül ide.
 *
 * Innen (és a 2FA képernyőről) lehet kijelentkezni. A Beállításokban szándékosan nincs ilyen
 * gomb: onnan kijelentkezve nem lenne „vissza” a kezdőképernyőre.
 */
export function StaffHomeScreen({ onOpenSettings }: StaffHomeScreenProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const { data: profile } = useMyProfile();
  const signOut = useSignOut();

  const name = profile?.displayName;

  return (
    <Screen style={styles.container}>
      <AppText variant="display" color="accent">
        {t('common.appName')}
      </AppText>
      <AppText variant="heading">
        {name ? t('staff.home.greeting', { name }) : t('staff.home.greetingNoName')}
      </AppText>
      {profile && isStaffRole(profile.role) ? (
        <AppText color="textSecondary">
          {t('staff.home.signedInAs', { role: t(`staff.roles.${profile.role}`) })}
        </AppText>
      ) : null}
      <AppText color="textSecondary" align="center">
        {t('staff.home.placeholder')}
      </AppText>

      <Button
        title={t('settings.title')}
        variant="secondary"
        onPress={onOpenSettings}
        style={styles.firstButton}
      />
      <Button
        title={t('staff.signOut')}
        variant="ghost"
        loading={signOut.isPending}
        onPress={() => signOut.mutate()}
        style={styles.button}
      />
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
