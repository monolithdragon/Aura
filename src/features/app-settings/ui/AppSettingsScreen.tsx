import { Alert } from 'react-native';

import { errorMessage, formatDateTime, useLanguage, useTranslation } from '@/shared/i18n';
import { AppText, Card, LoadState, Screen, SwitchRow } from '@/shared/ui';

import { useAppSettings, useUpdateAppSettings } from '../application/appSettingsQueries';

/**
 * Az admin dashboard „Alkalmazás-beállítások” szekciója. Most még csak a karbantartási mód
 * van itt; a későbbi feladatok ide veszik fel a saját beállításaikat.
 *
 * Minden módosítás azonnal mentődik, és a szerver a naplóba is beírja.
 */
export function AppSettingsScreen() {
  const { t } = useTranslation();
  const language = useLanguage();
  const settings = useAppSettings();
  const update = useUpdateAppSettings();

  if (!settings.data) {
    return (
      <Screen edges={['bottom', 'left', 'right']}>
        <LoadState
          error={settings.error}
          onRetry={settings.refetch}
          retrying={settings.isFetching}
        />
      </Screen>
    );
  }

  // Mentés közben már az új állás látszik; ha a mentés nem sikerül, visszaáll
  const maintenanceMode =
    (update.isPending ? update.variables.maintenanceMode : undefined) ??
    settings.data.maintenanceMode;

  const setMaintenanceMode = (on: boolean) => {
    const save = () => update.mutate({ maintenanceMode: on });
    if (!on) {
      save();
      return;
    }
    // Bekapcsolás előtt rákérdezünk: az anonim felhasználók azonnal kizáródnak
    Alert.alert(
      t('appSettings.maintenance.confirmTitle'),
      t('appSettings.maintenance.confirmMessage'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('appSettings.maintenance.confirm'), style: 'destructive', onPress: save },
      ],
    );
  };

  return (
    // Fölül nem kell biztonsági sáv: a fejléc (a „vissza” nyíllal) már helyet hagy
    <Screen scroll edges={['bottom', 'left', 'right']}>
      <Card>
        <SwitchRow
          label={t('appSettings.maintenance.label')}
          description={t('appSettings.maintenance.description')}
          value={maintenanceMode}
          onValueChange={setMaintenanceMode}
          disabled={update.isPending}
        />
      </Card>

      {update.isError ? (
        <AppText color="danger" accessibilityRole="alert">
          {errorMessage(t, update.error)}
        </AppText>
      ) : null}

      <AppText variant="caption" color="textSecondary">
        {t('appSettings.updatedAt', {
          date: formatDateTime(settings.data.updatedAt, language),
        })}
      </AppText>
    </Screen>
  );
}
