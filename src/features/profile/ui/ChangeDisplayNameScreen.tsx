import { useTranslation } from '@/shared/i18n';
import { AppText, Screen } from '@/shared/ui';

import { useMyProfile, useUpdateDisplayName } from '../application/profileQueries';
import { DisplayNameForm } from './DisplayNameForm';

export type ChangeDisplayNameScreenProps = {
  /** Sikeres mentés után hívódik (az útvonal ilyenkor visszalép) */
  onDone: () => void;
};

/** Névváltoztatás (Beállítások → Profil → Felhasználónév). */
export function ChangeDisplayNameScreen({ onDone }: ChangeDisplayNameScreenProps) {
  const { t } = useTranslation();
  const { data: profile } = useMyProfile();
  const updateDisplayName = useUpdateDisplayName();

  const currentName = profile?.displayName;
  if (!currentName) {
    // Ide csak névvel rendelkező felhasználó juthat (lásd _layout.tsx), ez csak a betöltés pillanata
    return null;
  }

  return (
    <Screen scroll edges={['bottom', 'left', 'right']}>
      <AppText color="textSecondary">{t('profile.displayName.changeIntro')}</AppText>
      <DisplayNameForm
        label={t('profile.displayName.label')}
        initialName={currentName}
        submitLabel={t('profile.displayName.save')}
        onSubmit={async (name) => {
          await updateDisplayName.mutateAsync(name);
          onDone();
        }}
      />
    </Screen>
  );
}
