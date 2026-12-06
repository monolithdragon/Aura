import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { AppError } from '@/core/errors/AppError';
import { createLogger } from '@/core/logger/logger';
import { useMyProfile } from '@/features/profile/application/profileQueries';
import { useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Button, Card, Screen, TextField } from '@/shared/ui';

import { useStaffSignIn } from '../application/staffAuth';

const logger = createLogger('StaffLoginScreen');

/** Ami miatt a belépés nem sikerült. */
type LoginProblem =
  | 'emailRequired'
  | 'passwordRequired'
  | 'invalidCredentials'
  | 'notStaff'
  | 'accountDisabled'
  | 'network'
  | 'rateLimited'
  | 'unknown';

/** A belépéskor kapott hibából a felhasználónak szóló üzenet „kulcsa”. */
function toLoginProblem(error: unknown): LoginProblem {
  if (error instanceof AppError) {
    switch (error.code) {
      case 'UNAUTHORIZED':
        return 'invalidCredentials';
      case 'FORBIDDEN':
        return error.message === 'account_disabled' ? 'accountDisabled' : 'notStaff';
      case 'NETWORK':
        return 'network';
      case 'RATE_LIMITED':
        return 'rateLimited';
    }
  }
  logger.error('A munkatárs belépése nem sikerült', { error });
  return 'unknown';
}

/**
 * Munkatárs (host, admin) belépése e-mail-címmel és jelszóval. A Beállításokból nyílik,
 * a verziószámra koppintva (rejtett belépés).
 *
 * Sikeres belépés után nem kell navigálni: a kapuőr a 2FA képernyőre visz.
 */
export function StaffLoginScreen() {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const { data: profile } = useMyProfile();
  const signIn = useStaffSignIn();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState<LoginProblem | null>(null);

  // Ha a telefonon már van névvel rendelkező anonim fiók, a belépés átveszi a helyét
  const anonymousName = profile?.role === 'anonymous' ? profile.displayName : null;

  const submit = () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setProblem('emailRequired');
      return;
    }
    if (!password) {
      setProblem('passwordRequired');
      return;
    }
    setProblem(null);
    signIn.mutate(
      { email: trimmedEmail, password },
      { onError: (error) => setProblem(toLoginProblem(error)) },
    );
  };

  let errorText: string | undefined;
  if (problem === 'network' || problem === 'rateLimited' || problem === 'unknown') {
    errorText = t(`errors.${problem}`);
  } else if (problem !== null && problem !== 'emailRequired') {
    errorText = t(`staff.login.errors.${problem}`);
  }

  return (
    // Fölül nem kell biztonsági sáv: a fejléc (a „vissza” nyíllal) már helyet hagy
    <Screen scroll edges={['bottom', 'left', 'right']}>
      <AppText color="textSecondary">{t('staff.login.intro')}</AppText>

      {anonymousName ? (
        <Card>
          <AppText color="warning" accessibilityRole="alert">
            {t('staff.login.anonymousWarning', { name: anonymousName })}
          </AppText>
        </Card>
      ) : null}

      <TextField
        label={t('staff.login.email')}
        value={email}
        onChangeText={(text) => {
          setEmail(text);
          setProblem(null);
        }}
        error={problem === 'emailRequired' ? t('staff.login.errors.emailRequired') : undefined}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        // A jelszókezelő (pl. Google, iCloud) felajánlhatja a mentett adatokat
        autoComplete="email"
        textContentType="username"
        returnKeyType="next"
        editable={!signIn.isPending}
      />
      <TextField
        label={t('staff.login.password')}
        value={password}
        onChangeText={(text) => {
          setPassword(text);
          setProblem(null);
        }}
        error={errorText}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="done"
        onSubmitEditing={submit}
        editable={!signIn.isPending}
      />
      <Button
        title={t('staff.login.submit')}
        size="lg"
        fullWidth
        loading={signIn.isPending}
        onPress={submit}
        style={styles.submit}
      />
    </Screen>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    submit: {
      marginTop: theme.spacing.sm,
    },
  });
