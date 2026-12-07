import { useState } from 'react';

import { errorMessage, useTranslation } from '@/shared/i18n';
import { AppText, Button, Screen, TextField } from '@/shared/ui';

import { useMyProfile, useUpdateBio } from '../application/profileQueries';
import { BIO_MAX_LENGTH, bioLength, normalizeBio } from '../domain/bio';

export type EditBioScreenProps = {
  /** Sikeres mentés után hívódik (az útvonal ilyenkor visszalép) */
  onDone: () => void;
};

/**
 * A munkatárs bemutatkozása (munkatársi kezdőképernyő → Bemutatkozásom). Ezt látják róla az
 * anonim felhasználók a hostlistában.
 */
export function EditBioScreen({ onDone }: EditBioScreenProps) {
  const { data: profile } = useMyProfile();

  if (!profile) {
    // Ide csak bejelentkezett munkatárs juthat (lásd AppNavigator), ez csak a betöltés pillanata
    return null;
  }

  return <BioForm initialBio={profile.bio ?? ''} onDone={onDone} />;
}

type BioFormProps = {
  initialBio: string;
  onDone: () => void;
};

function BioForm({ initialBio, onDone }: BioFormProps) {
  const { t } = useTranslation();
  const [text, setText] = useState(initialBio);
  const updateBio = useUpdateBio();

  const bio = normalizeBio(text);
  const length = bioLength(bio);
  const tooLong = length > BIO_MAX_LENGTH;

  return (
    <Screen scroll edges={['bottom', 'left', 'right']}>
      <AppText color="textSecondary">{t('profile.bio.intro')}</AppText>
      <TextField
        label={t('profile.bio.label')}
        value={text}
        onChangeText={setText}
        placeholder={t('profile.bio.placeholder')}
        multiline
        numberOfLines={5}
        textAlignVertical="top"
        error={tooLong ? t('profile.bio.tooLong', { max: BIO_MAX_LENGTH }) : undefined}
        helperText={t('profile.bio.counter', { length, max: BIO_MAX_LENGTH })}
      />

      {updateBio.error ? (
        <AppText color="danger" accessibilityRole="alert">
          {errorMessage(t, updateBio.error)}
        </AppText>
      ) : null}

      <Button
        title={t('profile.bio.save')}
        size="lg"
        fullWidth
        disabled={tooLong}
        loading={updateBio.isPending}
        onPress={() => updateBio.mutate(bio, { onSuccess: onDone })}
      />
    </Screen>
  );
}
