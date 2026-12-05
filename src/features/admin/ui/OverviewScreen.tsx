import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { formatNumber, useLanguage, useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Card, LoadState, Screen } from '@/shared/ui';

import { useAdminOverview } from '../application/adminQueries';

/**
 * Az admin dashboard „Áttekintés” szekciója: hány host és anonim felhasználó van.
 * Csak összesített számokat mutat: üzenetet és személyes adatot soha.
 */
export function OverviewScreen() {
  const { t } = useTranslation();
  const language = useLanguage();
  const styles = useThemedStyles(createStyles);
  const overview = useAdminOverview();

  if (!overview.data) {
    return (
      <Screen edges={['bottom', 'left', 'right']}>
        <LoadState
          error={overview.error}
          onRetry={overview.refetch}
          retrying={overview.isFetching}
        />
      </Screen>
    );
  }

  const stats = overview.data;
  const number = (value: number) => formatNumber(value, language);

  return (
    <Screen scroll edges={['bottom', 'left', 'right']}>
      <StatGroup title={t('admin.overview.hosts')}>
        <StatTile label={t('admin.overview.active')} value={number(stats.activeHosts)} />
        <StatTile label={t('admin.overview.inactive')} value={number(stats.inactiveHosts)} />
      </StatGroup>

      <StatGroup title={t('admin.overview.anonymous')}>
        <StatTile label={t('admin.overview.total')} value={number(stats.anonymousUsers)} />
        <StatTile label={t('admin.overview.named')} value={number(stats.namedAnonymousUsers)} />
        <StatTile
          label={t('admin.overview.newLast7Days')}
          value={number(stats.newAnonymousUsers7d)}
        />
      </StatGroup>

      <AppText variant="caption" color="textSecondary" align="center" style={styles.privacy}>
        {t('admin.overview.privacy')}
      </AppText>
    </Screen>
  );
}

type StatGroupProps = { title: string; children: ReactNode };

/** Összetartozó számok egy címsor alatt, egymás mellett (ha nem férnek el, új sorban). */
function StatGroup({ title, children }: StatGroupProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.group}>
      <AppText variant="label" color="textSecondary" accessibilityRole="header">
        {title}
      </AppText>
      <View style={styles.tiles}>{children}</View>
    </View>
  );
}

type StatTileProps = { label: string; value: string };

/** Egy szám és a felirata. A képernyőolvasó egyben olvassa fel: „Aktív: 3”. */
function StatTile({ label, value }: StatTileProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <Card style={styles.tile} accessible accessibilityLabel={`${label}: ${value}`}>
      <AppText variant="title">{value}</AppText>
      <AppText variant="caption" color="textSecondary">
        {label}
      </AppText>
    </Card>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    group: {
      gap: theme.spacing.sm,
    },
    tiles: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
    },
    tile: {
      // Egyforma szélesség, de legalább ennyi: nagy betűméretnél a csempék új sorba kerülnek
      flexGrow: 1,
      flexBasis: 96,
      gap: theme.spacing.xxs,
    },
    privacy: {
      marginTop: theme.spacing.sm,
    },
  });
