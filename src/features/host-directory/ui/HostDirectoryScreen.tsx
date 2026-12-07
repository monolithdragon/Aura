import { Pressable, StyleSheet, View } from 'react-native';

import { useMyProfile } from '@/features/profile/application/profileQueries';
import { useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Avatar, Button, Card, LoadState, Screen } from '@/shared/ui';

import { useHostDirectory } from '../application/hostDirectoryQueries';
import type { HostProfile } from '../domain/HostDirectory';

export type HostDirectoryScreenProps = {
  /** Egy host profiljának megnyitása */
  onOpenHost: (hostId: string) => void;
  /** A Beállítások megnyitása */
  onOpenSettings: () => void;
  /** A design system megnyitása (a gomb csak fejlesztés közben látszik) */
  onOpenDesignSystem: () => void;
};

/**
 * Az anonim felhasználó kezdőképernyője: a hostlista. Innen választ hostot, akinek írna.
 * (A 11. feladatban a saját beszélgetései is ide kerülnek.)
 */
export function HostDirectoryScreen({
  onOpenHost,
  onOpenSettings,
  onOpenDesignSystem,
}: HostDirectoryScreenProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const { data: profile } = useMyProfile();
  const hosts = useHostDirectory();

  return (
    <Screen scroll>
      <View style={styles.header}>
        <AppText variant="display" color="accent" style={styles.appName}>
          {t('common.appName')}
        </AppText>
        <Button title={t('settings.title')} variant="ghost" onPress={onOpenSettings} />
      </View>

      <View style={styles.welcome}>
        {profile?.displayName ? (
          <AppText variant="heading">{t('home.greeting', { name: profile.displayName })}</AppText>
        ) : null}
        <AppText color="textSecondary">{t('home.tagline')}</AppText>
        <AppText color="textSecondary">{t('hostDirectory.intro')}</AppText>
      </View>

      {hosts.data ? (
        <View style={styles.list}>
          {hosts.data.length === 0 ? (
            <AppText color="textSecondary" align="center">
              {t('hostDirectory.empty')}
            </AppText>
          ) : null}
          {hosts.data.map((host) => (
            <HostRow key={host.id} host={host} onPress={() => onOpenHost(host.id)} />
          ))}
        </View>
      ) : (
        <LoadState error={hosts.error} onRetry={hosts.refetch} retrying={hosts.isFetching} />
      )}

      {/* Csak fejlesztés közben látszik */}
      {__DEV__ ? (
        <Button
          title={t('home.designSystem')}
          variant="ghost"
          onPress={onOpenDesignSystem}
          style={styles.centered}
        />
      ) : null}
    </Screen>
  );
}

type HostRowProps = {
  host: HostProfile;
  onPress: () => void;
};

/** Egy host a listában: monogram, név, és a bemutatkozása eleje. */
function HostRow({ host, onPress }: HostRowProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={host.displayName}
      accessibilityHint={t('hostDirectory.openHint')}
      onPress={onPress}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <Card style={styles.row}>
        <Avatar name={host.displayName} />
        <View style={styles.texts}>
          <AppText variant="bodyStrong">{host.displayName}</AppText>
          <AppText
            variant="caption"
            color={host.bio ? 'textSecondary' : 'textMuted'}
            numberOfLines={2}
          >
            {host.bio ?? t('hostDirectory.noBio')}
          </AppText>
        </View>
        <AppText variant="heading" color="textMuted">
          ›
        </AppText>
      </Card>
    </Pressable>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    appName: {
      flex: 1,
    },
    welcome: {
      gap: theme.spacing.xs,
    },
    list: {
      gap: theme.spacing.md,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
    },
    texts: {
      flex: 1,
      gap: theme.spacing.xxs,
    },
    pressed: {
      opacity: 0.6,
    },
    centered: {
      alignSelf: 'center',
    },
  });
