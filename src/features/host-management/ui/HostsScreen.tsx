import { Alert, StyleSheet, View } from 'react-native';

import { errorMessage, formatDateTime, useLanguage, useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Button, Card, LoadState, Screen } from '@/shared/ui';

import { useHosts, useResetHostTwoFactor, useSetHostActive } from '../application/hostQueries';
import type { HostAccount } from '../domain/HostManagement';

export type HostsScreenProps = {
  /** Az „Új host” képernyő megnyitása */
  onAddHost: () => void;
};

/**
 * Az admin dashboard „Hostok” szekciója: a hostok listája, és rajtuk a műveletek (a 2FA
 * visszaállítása, letiltás, újraaktiválás). Új hostot külön képernyőn lehet létrehozni.
 *
 * A veszélyes műveletek (2FA visszaállítása, letiltás) előtt rákérdez. Minden művelet
 * bekerül a naplóba (a szerver teszi).
 */
export function HostsScreen({ onAddHost }: HostsScreenProps) {
  const { t } = useTranslation();
  const hosts = useHosts();
  const setActive = useSetHostActive();
  const resetTwoFactor = useResetHostTwoFactor();

  if (!hosts.data) {
    return (
      <Screen edges={['bottom', 'left', 'right']}>
        <LoadState error={hosts.error} onRetry={hosts.refetch} retrying={hosts.isFetching} />
      </Screen>
    );
  }

  /** Egy új művelet előtt az előző hibaüzenete eltűnik. */
  const start = (action: () => void) => {
    setActive.reset();
    resetTwoFactor.reset();
    action();
  };

  const confirmResetTwoFactor = (host: HostAccount) => {
    const name = host.displayName;
    Alert.alert(
      t('hosts.resetConfirm.title', { name }),
      t('hosts.resetConfirm.message', { name }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('hosts.resetConfirm.confirm'),
          style: 'destructive',
          onPress: () => start(() => resetTwoFactor.mutate(host.id)),
        },
      ],
    );
  };

  const confirmDeactivate = (host: HostAccount) => {
    const name = host.displayName;
    Alert.alert(
      t('hosts.deactivateConfirm.title', { name }),
      t('hosts.deactivateConfirm.message', { name }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('hosts.deactivateConfirm.confirm'),
          style: 'destructive',
          onPress: () => start(() => setActive.mutate({ hostId: host.id, active: false })),
        },
      ],
    );
  };

  // Az újraaktiválás nem veszélyes: nem kérdezünk rá
  const reactivate = (host: HostAccount) =>
    start(() => setActive.mutate({ hostId: host.id, active: true }));

  // Melyik host melyik műveletére várunk (a gombjai addig nem nyomhatók)
  const busyWith = (host: HostAccount): HostCardBusy => {
    if (resetTwoFactor.isPending && resetTwoFactor.variables === host.id) {
      return 'twoFactor';
    }
    if (setActive.isPending && setActive.variables.hostId === host.id) {
      return 'active';
    }
    return null;
  };

  const actionError = setActive.error ?? resetTwoFactor.error;

  return (
    // Fölül nem kell biztonsági sáv: a fejléc (a „vissza” nyíllal) már helyet hagy
    <Screen scroll edges={['bottom', 'left', 'right']}>
      <AppText color="textSecondary">{t('hosts.intro')}</AppText>
      <Button title={t('hosts.add')} onPress={onAddHost} />

      {actionError ? (
        <AppText color="danger" accessibilityRole="alert">
          {errorMessage(t, actionError)}
        </AppText>
      ) : null}

      {hosts.data.length === 0 ? (
        <AppText color="textSecondary" align="center">
          {t('hosts.empty')}
        </AppText>
      ) : null}

      {hosts.data.map((host) => (
        <HostCard
          key={host.id}
          host={host}
          busy={busyWith(host)}
          onResetTwoFactor={() => confirmResetTwoFactor(host)}
          onDeactivate={() => confirmDeactivate(host)}
          onReactivate={() => reactivate(host)}
        />
      ))}
    </Screen>
  );
}

/** Melyik művelet fut éppen a hoston (vagy egyik sem). */
type HostCardBusy = 'twoFactor' | 'active' | null;

type HostCardProps = {
  host: HostAccount;
  busy: HostCardBusy;
  onResetTwoFactor: () => void;
  onDeactivate: () => void;
  onReactivate: () => void;
};

/** Egy host: név, állapot, e-mail-cím, 2FA, utolsó belépés, és a műveletek gombjai. */
function HostCard({ host, busy, onResetTwoFactor, onDeactivate, onReactivate }: HostCardProps) {
  const { t } = useTranslation();
  const language = useLanguage();
  const styles = useThemedStyles(createStyles);

  // A képernyőolvasó a gombbal együtt a host nevét is felolvassa („Letiltás: Napsugár”)
  const label = (action: string) => `${action}: ${host.displayName}`;

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <AppText variant="bodyStrong" style={styles.name}>
          {host.displayName}
        </AppText>
        <AppText variant="label" color={host.isActive ? 'success' : 'danger'}>
          {host.isActive ? t('hosts.active') : t('hosts.inactive')}
        </AppText>
      </View>
      <AppText color="textSecondary" selectable>
        {host.email}
      </AppText>
      <AppText color={host.twoFactorEnabled ? 'text' : 'warning'}>
        {host.twoFactorEnabled ? t('hosts.twoFactorOn') : t('hosts.twoFactorOff')}
      </AppText>
      <AppText variant="caption" color="textSecondary">
        {host.lastSignInAt
          ? t('hosts.lastSignIn', { date: formatDateTime(host.lastSignInAt, language) })
          : t('hosts.neverSignedIn')}
      </AppText>

      <View style={styles.actions}>
        {host.twoFactorEnabled ? (
          <Button
            title={t('hosts.resetTwoFactor')}
            accessibilityLabel={label(t('hosts.resetTwoFactor'))}
            variant="secondary"
            loading={busy === 'twoFactor'}
            disabled={busy !== null}
            onPress={onResetTwoFactor}
          />
        ) : null}
        {host.isActive ? (
          <Button
            title={t('hosts.deactivate')}
            accessibilityLabel={label(t('hosts.deactivate'))}
            variant="danger"
            loading={busy === 'active'}
            disabled={busy !== null}
            onPress={onDeactivate}
          />
        ) : (
          <Button
            title={t('hosts.reactivate')}
            accessibilityLabel={label(t('hosts.reactivate'))}
            variant="secondary"
            loading={busy === 'active'}
            disabled={busy !== null}
            onPress={onReactivate}
          />
        )}
      </View>
    </Card>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    card: {
      gap: theme.spacing.xs,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    name: {
      flex: 1,
    },
    actions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.sm,
    },
  });
