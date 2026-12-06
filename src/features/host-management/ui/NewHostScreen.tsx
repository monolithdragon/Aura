import { getRandomBytes } from 'expo-crypto';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  DISPLAY_NAME_MAX_LENGTH,
  DISPLAY_NAME_MIN_LENGTH,
  DisplayNameError,
  type DisplayNameProblem,
  validateDisplayName,
} from '@/features/profile/domain/displayName';
import { errorMessage, useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Button, Card, Screen, TextField } from '@/shared/ui';

import { useCreateHost } from '../application/hostQueries';
import { type NewHost, NewHostError } from '../domain/HostManagement';
import { type EmailProblem, generateHostPassword, validateEmail } from '../domain/newHost';

export type NewHostScreenProps = {
  /** Vissza a hostok listájához (a létrehozás után, a „Kész” gombra) */
  onDone: () => void;
};

/** Az e-mail-cím problémája: az app (üres, hibás) vagy a szerver szerint (foglalt). */
type EmailFieldProblem = EmailProblem | 'taken';

const NAME_LIMITS = { min: DISPLAY_NAME_MIN_LENGTH, max: DISPLAY_NAME_MAX_LENGTH };

/** Új, véletlen kezdő jelszó (kriptográfiailag biztonságos véletlennel). */
function newPassword() {
  return generateHostPassword(getRandomBytes);
}

/**
 * Új host létrehozása: név, e-mail-cím, és egy véletlen kezdő jelszó, amit az app generál.
 * Siker után megmutatja az adatokat, amelyeket az admin átad a hostnak (a jelszót utána már
 * nem látja).
 *
 * Az adatokat beküldés előtt az app is ellenőrzi (azonnali visszajelzés), de a végső szó a
 * szerveré (foglalt e-mail-cím vagy név, a jelszószabály).
 */
export function NewHostScreen({ onDone }: NewHostScreenProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const create = useCreateHost();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState(newPassword);
  const [nameProblem, setNameProblem] = useState<DisplayNameProblem | null>(null);
  const [emailProblem, setEmailProblem] = useState<EmailFieldProblem | null>(null);
  const [created, setCreated] = useState<NewHost | null>(null);

  if (created) {
    return <CreatedHost host={created} onDone={onDone} />;
  }

  const submit = () => {
    const name = validateDisplayName(displayName);
    const mail = validateEmail(email);
    setNameProblem(name.ok ? null : name.problem);
    setEmailProblem(mail.ok ? null : mail.problem);
    if (!name.ok || !mail.ok) {
      return;
    }
    const host: NewHost = { displayName: name.name, email: mail.email, password };
    create.mutate(host, {
      onSuccess: () => setCreated(host),
      onError: (error) => {
        // A szerver elutasította a nevet vagy az e-mail-címet: a mező alatt jelezzük
        if (error instanceof DisplayNameError) {
          setNameProblem(error.problem);
        } else if (error instanceof NewHostError && error.problem === 'emailTaken') {
          setEmailProblem('taken');
        } else if (error instanceof NewHostError && error.problem === 'emailInvalid') {
          setEmailProblem('invalid');
        }
      },
    });
  };

  // A mezőkhöz nem köthető hiba (pl. nincs internet, vagy túl gyenge a jelszó) a gomb fölött
  let generalError: string | null = null;
  if (create.error instanceof NewHostError && create.error.problem === 'weakPassword') {
    generalError = t('hosts.new.errors.weakPassword');
  } else if (
    create.error &&
    !(create.error instanceof DisplayNameError) &&
    !(create.error instanceof NewHostError)
  ) {
    generalError = errorMessage(t, create.error);
  }

  const emailErrors: Record<EmailFieldProblem, string> = {
    required: t('hosts.new.errors.emailRequired'),
    invalid: t('hosts.new.errors.emailInvalid'),
    taken: t('hosts.new.errors.emailTaken'),
  };

  return (
    // Fölül nem kell biztonsági sáv: a fejléc (a „vissza” nyíllal) már helyet hagy
    <Screen scroll edges={['bottom', 'left', 'right']}>
      <AppText color="textSecondary">{t('hosts.new.intro')}</AppText>

      <TextField
        label={t('hosts.new.name')}
        value={displayName}
        onChangeText={(text) => {
          setDisplayName(text);
          setNameProblem(null);
        }}
        error={
          nameProblem ? t(`profile.displayName.errors.${nameProblem}`, NAME_LIMITS) : undefined
        }
        helperText={t('profile.displayName.helper', NAME_LIMITS)}
        maxLength={DISPLAY_NAME_MAX_LENGTH}
        autoCapitalize="words"
        autoCorrect={false}
        autoComplete="off"
        importantForAutofill="no"
        returnKeyType="next"
        editable={!create.isPending}
      />

      <TextField
        label={t('hosts.new.email')}
        value={email}
        onChangeText={(text) => {
          setEmail(text);
          setEmailProblem(null);
        }}
        error={emailProblem ? emailErrors[emailProblem] : undefined}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        // Nem a saját címed: a telefon ne ajánlja fel
        autoComplete="off"
        importantForAutofill="no"
        returnKeyType="done"
        editable={!create.isPending}
      />

      <Card style={styles.password}>
        <AppText variant="label" color="textSecondary">
          {t('hosts.new.password')}
        </AppText>
        <AppText variant="bodyStrong" selectable style={styles.passwordText}>
          {password}
        </AppText>
        <Button
          title={t('hosts.new.rollPassword')}
          accessibilityLabel={t('hosts.new.rollPasswordLabel')}
          variant="ghost"
          disabled={create.isPending}
          onPress={() => {
            setPassword(newPassword());
            create.reset();
          }}
        />
        <AppText variant="caption" color="textSecondary">
          {t('hosts.new.handOver')}
        </AppText>
      </Card>

      {generalError ? (
        <AppText color="danger" accessibilityRole="alert">
          {generalError}
        </AppText>
      ) : null}

      <Button
        title={t('hosts.new.submit')}
        size="lg"
        fullWidth
        loading={create.isPending}
        onPress={submit}
      />
    </Screen>
  );
}

type CreatedHostProps = { host: NewHost; onDone: () => void };

/** A létrehozás után: az adatok, amelyeket az admin átad az új hostnak. */
function CreatedHost({ host, onDone }: CreatedHostProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);

  return (
    <Screen scroll edges={['bottom', 'left', 'right']}>
      <Card style={styles.created}>
        <AppText variant="heading" accessibilityRole="header">
          {t('hosts.new.created', { name: host.displayName })}
        </AppText>
        <AppText color="textSecondary">{t('hosts.new.createdIntro')}</AppText>
        <View style={styles.detail}>
          <AppText variant="label" color="textSecondary">
            {t('hosts.new.email')}
          </AppText>
          <AppText variant="bodyStrong" selectable>
            {host.email}
          </AppText>
        </View>
        <View style={styles.detail}>
          <AppText variant="label" color="textSecondary">
            {t('hosts.new.password')}
          </AppText>
          <AppText variant="bodyStrong" selectable style={styles.passwordText}>
            {host.password}
          </AppText>
        </View>
        <AppText variant="caption" color="textSecondary">
          {t('hosts.new.handOver')}
        </AppText>
      </Card>
      <Button title={t('hosts.new.done')} size="lg" fullWidth onPress={onDone} />
    </Screen>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    password: {
      gap: theme.spacing.xs,
      alignItems: 'flex-start',
    },
    passwordText: {
      // Széthúzott betűk: könnyebb felolvasni és begépelni
      letterSpacing: 1.5,
    },
    created: {
      gap: theme.spacing.md,
    },
    detail: {
      gap: theme.spacing.xxs,
    },
  });
