import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppError } from '@/core/errors/AppError';
import { createLogger } from '@/core/logger/logger';
import { useLanguage, useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { Button, TextField } from '@/shared/ui';

import { generateAlias } from '../domain/alias';
import {
  DISPLAY_NAME_MAX_LENGTH,
  DISPLAY_NAME_MIN_LENGTH,
  DisplayNameError,
  type DisplayNameProblem,
  validateDisplayName,
} from '../domain/displayName';

const logger = createLogger('DisplayNameForm');

/** Ami miatt a mentés nem sikerült: a névvel van baj, vagy egy általános hiba történt. */
type FormProblem = DisplayNameProblem | 'network' | 'rateLimited' | 'unknown';

/** A mentéskor kapott hibából a felhasználónak szóló üzenet „kulcsa”. */
function toFormProblem(error: unknown): FormProblem {
  if (error instanceof DisplayNameError) {
    return error.problem;
  }
  if (error instanceof AppError && error.code === 'NETWORK') {
    return 'network';
  }
  if (error instanceof AppError && error.code === 'RATE_LIMITED') {
    return 'rateLimited';
  }
  logger.error('A név mentése nem sikerült', { error });
  return 'unknown';
}

export type DisplayNameFormProps = {
  /** A mező címkéje (a képernyőolvasó is ezt olvassa fel) */
  label: string;
  /** A mező kezdőértéke. Ha nincs megadva, egy véletlen álnévvel indul */
  initialName?: string;
  /** A mentés gomb felirata */
  submitLabel: string;
  /** Elmenti a nevet. Hibánál dob: a hibaüzenetet a form jeleníti meg */
  onSubmit: (name: string) => Promise<unknown>;
};

/**
 * Névválasztó: szövegmező, 🎲 gomb (új véletlen álnév) és mentés.
 * Az onboarding és a névváltoztatás is ezt használja.
 *
 * A nevet beküldés előtt az app is ellenőrzi (azonnali visszajelzés), de a döntő szó a
 * szerveré: a foglalt vagy tiltott nevet csak ő ismeri.
 */
export function DisplayNameForm({
  label,
  initialName,
  submitLabel,
  onSubmit,
}: DisplayNameFormProps) {
  const { t } = useTranslation();
  const language = useLanguage();
  const styles = useThemedStyles(createStyles);

  const [name, setName] = useState(() => initialName ?? generateAlias(language));
  // Az utoljára felajánlott álnév. Ha a mezőben ez áll, a felhasználó nem a saját nevét írta be.
  const [offeredAlias, setOfferedAlias] = useState(initialName === undefined ? name : null);
  const [problem, setProblem] = useState<FormProblem | null>(null);
  // Igaz, ha a felajánlott álnév foglalt volt, és kicseréltük egy újra
  const [replaced, setReplaced] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  /** Új véletlen álnév a mezőbe. */
  const offerNewAlias = (withNumber = false) => {
    const alias = generateAlias(language, { withNumber });
    setName(alias);
    setOfferedAlias(alias);
    setProblem(null);
    setReplaced(false);
  };

  const submit = async () => {
    const check = validateDisplayName(name);
    if (!check.ok) {
      setProblem(check.problem);
      return;
    }
    setProblem(null);
    setReplaced(false);
    setSubmitting(true);
    try {
      await onSubmit(check.name);
    } catch (error) {
      const next = toFormProblem(error);
      if (next === 'taken' && name === offeredAlias) {
        // A felajánlott álnév már foglalt: adunk egy újat (számmal), és szólunk róla.
        // Magától nem küldjük be: a felhasználó lássa, milyen nevet kap.
        offerNewAlias(true);
        setReplaced(true);
      } else {
        setProblem(next);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const limits = { min: DISPLAY_NAME_MIN_LENGTH, max: DISPLAY_NAME_MAX_LENGTH };
  let errorText: string | undefined;
  if (problem === 'network' || problem === 'rateLimited' || problem === 'unknown') {
    errorText = t(`errors.${problem}`);
  } else if (problem !== null) {
    errorText = t(`profile.displayName.errors.${problem}`, limits);
  }
  const helperText = replaced
    ? t('profile.displayName.rerolled')
    : t('profile.displayName.helper', limits);

  return (
    <View style={styles.container}>
      <TextField
        label={label}
        value={name}
        onChangeText={(text) => {
          setName(text);
          setProblem(null);
          setReplaced(false);
        }}
        error={errorText}
        helperText={helperText}
        maxLength={DISPLAY_NAME_MAX_LENGTH}
        autoCapitalize="words"
        autoCorrect={false}
        // Anonim app: a telefon ne ajánlja fel a valódi nevet
        autoComplete="off"
        importantForAutofill="no"
        returnKeyType="done"
        onSubmitEditing={() => void submit()}
        editable={!submitting}
      />
      <Button
        title={t('profile.displayName.roll')}
        accessibilityLabel={t('profile.displayName.rollLabel')}
        variant="secondary"
        disabled={submitting}
        onPress={() => offerNewAlias()}
      />
      <Button
        title={submitLabel}
        size="lg"
        fullWidth
        loading={submitting}
        onPress={() => void submit()}
        style={styles.submit}
      />
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      gap: theme.spacing.md,
    },
    submit: {
      marginTop: theme.spacing.sm,
    },
  });
