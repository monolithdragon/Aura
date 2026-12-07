import { StyleSheet, View } from 'react-native';

import { useMyProfile } from '@/features/profile/application/profileQueries';
import { isStaffRole } from '@/features/profile/domain/Profile';
import { useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Button, Screen } from '@/shared/ui';

import { useSignOut } from '../application/staffAuth';

export type StaffHomeScreenProps = {
  /** A Beállítások megnyitása */
  onOpenSettings: () => void;
  /** Az admin dashboard megnyitása (a gomb csak az adminnak látszik) */
  onOpenDashboard: () => void;
  /** A bemutatkozás szerkesztése (ezt látják az anonim felhasználók a hostlistában) */
  onEditBio: () => void;
};

/**
 * A munkatársak (host, admin) kezdőképernyője 2FA után. Ideiglenes: a 11. feladatban a
 * beszélgetések listája kerül ide. Innen szerkeszthető a bemutatkozás, az adminnak itt van az
 * admin dashboard gombja is.
 *
 * Innen (és a 2FA képernyőről) lehet kijelentkezni. A Beállításokban szándékosan nincs ilyen
 * gomb: onnan kijelentkezve nem lenne „vissza” a kezdőképernyőre.
 */
export function StaffHomeScreen({
  onOpenSettings,
  onOpenDashboard,
  onEditBio,
}: StaffHomeScreenProps) {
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

      <View style={styles.actions}>
        {profile?.role === 'admin' ? (
          <Button title={t('staff.home.openDashboard')} onPress={onOpenDashboard} />
        ) : null}
        <Button title={t('staff.home.editBio')} variant="secondary" onPress={onEditBio} />
        <Button title={t('settings.title')} variant="secondary" onPress={onOpenSettings} />
        <Button
          title={t('staff.signOut')}
          variant="ghost"
          loading={signOut.isPending}
          onPress={() => signOut.mutate()}
        />
      </View>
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
    actions: {
      alignItems: 'center',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.xl,
    },
  });
