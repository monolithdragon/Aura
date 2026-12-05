import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppError } from '@/core/errors/AppError';
import { createLogger } from '@/core/logger/logger';
import { useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { Button, TextField } from '@/shared/ui';

import { useVerifyTotp } from '../application/staffAuth';
import { normalizeTotpCode, TOTP_CODE_LENGTH } from '../domain/twoFactorCode';

const logger = createLogger('TwoFactorCodeForm');

/** Ami miatt az ellenőrzés nem sikerült. */
type CodeProblem = 'invalidFormat' | 'wrongCode' | 'network' | 'rateLimited' | 'unknown';

function toCodeProblem(error: unknown): CodeProblem {
  if (error instanceof AppError) {
    switch (error.code) {
      case 'VALIDATION':
        return 'wrongCode';
      case 'NETWORK':
        return 'network';
      case 'RATE_LIMITED':
        return 'rateLimited';
    }
  }
  logger.error('A 2FA kód ellenőrzése nem sikerült', { error });
  return 'unknown';
}

export type TwoFactorCodeFormProps = {
  /** A hitelesítő app (faktor) azonosítója, amelyiknek a kódját ellenőrizzük */
  factorId: string;
};

/**
 * A 6 jegyű kód beírása és ellenőrzése. A beállításkor és a belépéskor is ez látszik.
 * Siker után nem kell semmit tenni: a belépés aal2 lesz, és a kapuőr továbbvisz.
 */
export function TwoFactorCodeForm({ factorId }: TwoFactorCodeFormProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const verify = useVerifyTotp();
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState<CodeProblem | null>(null);

  const submit = () => {
    const normalized = normalizeTotpCode(code);
    if (!normalized) {
      setProblem('invalidFormat');
      return;
    }
    setProblem(null);
    verify.mutate(
      { factorId, code: normalized },
      {
        onError: (error) => {
          setProblem(toCodeProblem(error));
          // Hibás kódnál üres mezővel jöhet a következő próbálkozás
          setCode('');
        },
      },
    );
  };

  let errorText: string | undefined;
  if (problem === 'network' || problem === 'rateLimited' || problem === 'unknown') {
    errorText = t(`errors.${problem}`);
  } else if (problem !== null) {
    errorText = t(`staff.twoFactor.errors.${problem}`);
  }

  return (
    <View style={styles.container}>
      <TextField
        label={t('staff.twoFactor.codeLabel')}
        value={code}
        onChangeText={(text) => {
          setCode(text);
          setProblem(null);
        }}
        error={errorText}
        keyboardType="number-pad"
        // A „123 456” alakot is elfogadjuk (6 számjegy + 1 szóköz)
        maxLength={TOTP_CODE_LENGTH + 1}
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        returnKeyType="done"
        onSubmitEditing={submit}
        editable={!verify.isPending}
      />
      <Button
        title={t('staff.twoFactor.verify')}
        size="lg"
        fullWidth
        loading={verify.isPending}
        onPress={submit}
      />
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      gap: theme.spacing.md,
    },
  });
