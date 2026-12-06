import type { ReactElement } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';

import type { UserRole } from '@/features/profile/domain/Profile';
import {
  errorMessage,
  formatDateTime,
  type TFunction,
  useLanguage,
  useTranslation,
} from '@/shared/i18n';
import { type Theme, useTheme, useThemedStyles } from '@/shared/theme';
import { AppText, Button, Card, LoadState, Screen } from '@/shared/ui';

import { useAuditLog } from '../application/adminQueries';
import type { AuditEntry } from '../domain/AdminRepository';
import { auditChanges, auditSubject } from '../domain/auditEntry';

/**
 * Az admin dashboard „Napló” szekciója: ki, mit, mikor módosított, a legújabb elöl.
 * Görgetéskor magától tölti a régebbi bejegyzéseket, lehúzásra frissül.
 */
export function AuditLogScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const log = useAuditLog();

  if (!log.data) {
    return (
      <Screen edges={['bottom', 'left', 'right']}>
        <LoadState error={log.error} onRetry={log.refetch} retrying={log.isFetching} />
      </Screen>
    );
  }

  const entries = log.data.pages.flat();

  const loadMore = () => {
    if (log.hasNextPage && !log.isFetchingNextPage && !log.isFetchNextPageError) {
      void log.fetchNextPage();
    }
  };

  // A lista alja: töltésjelző, hiba „Újrapróbálás” gombbal, vagy „Nincs több bejegyzés”
  let footer: ReactElement | undefined;
  if (log.isFetchingNextPage) {
    footer = <ActivityIndicator color={colors.accent} />;
  } else if (log.isFetchNextPageError) {
    footer = (
      <View style={styles.footer}>
        <AppText color="textSecondary" align="center" accessibilityRole="alert">
          {errorMessage(t, log.error)}
        </AppText>
        <Button
          title={t('common.retry')}
          variant="secondary"
          onPress={() => void log.fetchNextPage()}
          style={styles.retry}
        />
      </View>
    );
  } else if (!log.hasNextPage && entries.length > 0) {
    footer = (
      <AppText variant="caption" color="textSecondary" align="center">
        {t('admin.auditLog.end')}
      </AppText>
    );
  }

  return (
    <Screen padded={false} edges={['bottom', 'left', 'right']}>
      <FlatList
        testID="audit-log"
        // A képernyőolvasó listaként jelzi
        accessibilityRole="list"
        style={styles.list}
        contentContainerStyle={styles.content}
        data={entries}
        keyExtractor={(entry) => String(entry.id)}
        renderItem={({ item }) => <AuditEntryCard entry={item} />}
        ItemSeparatorComponent={Separator}
        // Ha a lista vége közel van (fél képernyőnyire), jöhet a következő oldal
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        // Lehúzásra frissül
        refreshing={log.isRefetching}
        onRefresh={() => void log.refetch()}
        ListEmptyComponent={
          <AppText color="textSecondary" align="center">
            {t('admin.auditLog.empty')}
          </AppText>
        }
        ListFooterComponent={footer}
        ListFooterComponentStyle={styles.footerSpace}
      />
    </Screen>
  );
}

/** Egy naplóbejegyzés: mi változott (régi → új), mikor és ki módosította. */
function AuditEntryCard({ entry }: { entry: AuditEntry }) {
  const { t } = useTranslation();
  const language = useLanguage();

  const subject = auditSubject(entry);
  const title = subject ? `${tableLabel(t, entry.table)}: ${subject}` : tableLabel(t, entry.table);
  const action = actionLabel(t, entry);
  const actor =
    entry.actorName ??
    (entry.actorId ? entry.actorId.slice(0, 8) : t('admin.auditLog.unknownActor'));

  return (
    <Card>
      <AppText variant="bodyStrong">{action ? `${title} (${action})` : title}</AppText>
      {auditChanges(entry).map((change) => (
        <AppText key={change.field}>
          {`${fieldLabel(t, change.field)}: ${formatValue(t, change.field, change.from)} → ${formatValue(t, change.field, change.to)}`}
        </AppText>
      ))}
      <AppText variant="caption" color="textSecondary">
        {`${formatDateTime(entry.createdAt, language)} · ${actor}`}
      </AppText>
    </Card>
  );
}

function Separator() {
  const styles = useThemedStyles(createStyles);
  return <View style={styles.separator} />;
}

/** A tábla neve a felület nyelvén. Az ismeretlen (új) tábla a saját nevével jelenik meg. */
function tableLabel(t: TFunction, table: string): string {
  switch (table) {
    case 'profiles':
      return t('admin.auditLog.tables.profiles');
    case 'app_settings':
      return t('admin.auditLog.tables.appSettings');
    case 'mfa_factors':
      return t('admin.auditLog.tables.twoFactor');
    default:
      return table;
  }
}

/**
 * Egy mező (oszlop) neve a felület nyelvén. Ha egy későbbi feladat új, naplózott mezőt hoz,
 * ide is felveheti (különben az oszlop neve látszik, pl. `calls_enabled`).
 */
function fieldLabel(t: TFunction, field: string): string {
  switch (field) {
    case 'role':
      return t('admin.auditLog.fields.role');
    case 'is_active':
      return t('admin.auditLog.fields.isActive');
    case 'display_name':
      return t('admin.auditLog.fields.displayName');
    case 'maintenance_mode':
      return t('admin.auditLog.fields.maintenanceMode');
    case 'two_factor':
      return t('admin.auditLog.fields.twoFactor');
    default:
      return field;
  }
}

/** Új sornál „új”, törlésnél „törölve”; módosításnál nincs külön jelzés. */
function actionLabel(t: TFunction, entry: AuditEntry): string | null {
  switch (entry.action) {
    case 'INSERT':
      return t('admin.auditLog.created');
    case 'DELETE':
      return t('admin.auditLog.deleted');
    default:
      return null;
  }
}

const USER_ROLES: readonly unknown[] = ['anonymous', 'host', 'admin'] satisfies UserRole[];

/** Egy érték olvashatóan: igen/nem, a szerepkör neve, vagy maga az érték. Üres: „–”. */
function formatValue(t: TFunction, field: string, value: unknown): string {
  if (value === undefined || value === null) {
    return '–';
  }
  if (typeof value === 'boolean') {
    return value ? t('common.yes') : t('common.no');
  }
  if (field === 'role' && USER_ROLES.includes(value)) {
    return t(`staff.roles.${value as UserRole}`);
  }
  if (typeof value === 'string' || typeof value === 'number') {
    return String(value);
  }
  return JSON.stringify(value);
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    list: {
      flex: 1,
    },
    content: {
      padding: theme.spacing.lg,
    },
    separator: {
      height: theme.spacing.md,
    },
    footerSpace: {
      marginTop: theme.spacing.lg,
    },
    footer: {
      gap: theme.spacing.sm,
    },
    retry: {
      alignSelf: 'center',
    },
  });
