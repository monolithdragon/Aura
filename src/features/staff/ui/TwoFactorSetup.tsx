import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { AppError } from '@/core/errors/AppError';
import { useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Button, Card } from '@/shared/ui';

import { useStartTotpEnrollment } from '../application/staffAuth';
import { formatSecretKey } from '../domain/twoFactorCode';
import { TwoFactorCodeForm } from './TwoFactorCodeForm';

/**
 * A hitelesítő app beállítása (az első munkatársi belépéskor):
 * 1. a „Beállítás indítása” kér egy új titkos kulcsot a szervertől;
 * 2. az Aura a hitelesítő appba kerül: egy `otpauth://` linkkel, vagy a kulcs begépelésével;
 * 3. az app első 6 jegyű kódja igazolja, hogy minden rendben van.
 *
 * QR-kód szándékosan nincs: telefonon a hitelesítő app általában ugyanazon a telefonon van,
 * a saját képernyőjét pedig nem tudja beolvasni.
 */
export function TwoFactorSetup() {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const enrollment = useStartTotpEnrollment();
  const [openFailed, setOpenFailed] = useState(false);

  if (!enrollment.data) {
    const failed = enrollment.error;
    return (
      <View style={styles.container}>
        <AppText>{t('staff.twoFactor.setupIntro')}</AppText>
        {failed ? (
          <AppText color="danger" accessibilityRole="alert">
            {failed instanceof AppError && failed.code === 'NETWORK'
              ? t('errors.network')
              : t('errors.unknown')}
          </AppText>
        ) : null}
        <Button
          title={t('staff.twoFactor.start')}
          size="lg"
          fullWidth
          loading={enrollment.isPending}
          onPress={() => enrollment.mutate()}
        />
      </View>
    );
  }

  const { factorId, secret, uri } = enrollment.data;

  const openAuthenticator = async () => {
    setOpenFailed(false);
    try {
      // Az otpauth:// linket a telefonra telepített hitelesítő app nyitja meg
      await Linking.openURL(uri);
    } catch {
      setOpenFailed(true);
    }
  };

  return (
    <View style={styles.container}>
      <AppText variant="bodyStrong">{t('staff.twoFactor.addStep')}</AppText>
      <Button
        title={t('staff.twoFactor.openApp')}
        variant="secondary"
        fullWidth
        onPress={() => void openAuthenticator()}
      />
      {openFailed ? (
        <AppText color="danger" accessibilityRole="alert">
          {t('staff.twoFactor.openAppFailed')}
        </AppText>
      ) : null}
      <AppText color="textSecondary">{t('staff.twoFactor.manualKey')}</AppText>
      <Card>
        {/* Kijelölhető: hosszan nyomva másolható */}
        <AppText variant="bodyStrong" selectable style={styles.secret}>
          {formatSecretKey(secret)}
        </AppText>
      </Card>

      <AppText variant="bodyStrong" style={styles.step}>
        {t('staff.twoFactor.codeStep')}
      </AppText>
      <TwoFactorCodeForm factorId={factorId} />
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      gap: theme.spacing.md,
    },
    secret: {
      // Széthúzott betűk: könnyebb kézzel begépelni
      letterSpacing: 1.5,
      textAlign: 'center',
    },
    step: {
      marginTop: theme.spacing.md,
    },
  });
