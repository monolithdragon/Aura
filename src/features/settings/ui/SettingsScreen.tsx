import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { getVersionLabel } from '@/core/config/appInfo';
import { useMyProfile } from '@/features/profile/application/profileQueries';
import { useLanguageStore, useTranslation } from '@/shared/i18n';
import { THEME_MODES, type Theme, useThemedStyles, useThemeStore } from '@/shared/theme';
import { AccentPicker, AppText, Card, LanguagePicker, Screen, SegmentedControl } from '@/shared/ui';

export type SettingsScreenProps = {
  /** A névváltoztatás megnyitása (Profil → Felhasználónév) */
  onEditDisplayName: () => void;
};

/**
 * Beállítások: profil, megjelenés (téma, akcentus szín), nyelv és névjegy.
 * A megjelenés és a nyelv azonnal látszik, és a telefonra mentődik (lásd themeStore, languageStore).
 * A Profil csoport csak akkor látszik, ha már van fiók és név (az onboarding előtt nincs).
 */
export function SettingsScreen({ onEditDisplayName }: SettingsScreenProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const { data: profile } = useMyProfile();
  const mode = useThemeStore((state) => state.mode);
  const setMode = useThemeStore((state) => state.setMode);
  const accent = useThemeStore((state) => state.accent);
  const setAccent = useThemeStore((state) => state.setAccent);
  const languagePreference = useLanguageStore((state) => state.preference);
  const setLanguagePreference = useLanguageStore((state) => state.setPreference);

  // A feliratokat a komponensen belül, t()-vel rakjuk össze, hogy kövessék a nyelvváltást
  const modeOptions = THEME_MODES.map((value) => ({ value, label: t(`theme.mode.${value}`) }));

  return (
    // Fölül nem kell biztonsági sáv: a fejléc (a „vissza” nyíllal) már helyet hagy
    <Screen scroll edges={['bottom', 'left', 'right']}>
      {profile?.displayName ? (
        <SettingsSection title={t('settings.sections.profile')}>
          <Pressable
            accessibilityRole="button"
            accessibilityHint={t('profile.displayName.editHint')}
            onPress={onEditDisplayName}
            style={styles.infoRow}
          >
            <AppText>{t('profile.displayName.label')}</AppText>
            <AppText color="accent">{profile.displayName}</AppText>
          </Pressable>
        </SettingsSection>
      ) : null}

      <SettingsSection title={t('settings.sections.appearance')}>
        <AppText variant="label" color="textSecondary">
          {t('theme.label')}
        </AppText>
        <SegmentedControl
          accessibilityLabel={t('theme.label')}
          options={modeOptions}
          value={mode}
          onChange={setMode}
        />
        <AppText variant="label" color="textSecondary" style={styles.spaced}>
          {t('theme.accentLabel')}
        </AppText>
        <AccentPicker value={accent} onChange={setAccent} />
      </SettingsSection>

      <SettingsSection title={t('language.label')}>
        <LanguagePicker value={languagePreference} onChange={setLanguagePreference} />
      </SettingsSection>

      <SettingsSection title={t('settings.sections.about')}>
        {/* A 8. feladatban erre a sorra épül a rejtett belépés (7 koppintás) */}
        <View accessible style={styles.infoRow}>
          <AppText>{t('settings.version')}</AppText>
          <AppText color="textSecondary">{getVersionLabel()}</AppText>
        </View>
      </SettingsSection>

      <AppText variant="caption" color="textSecondary" align="center">
        {t('settings.storedLocally')}
      </AppText>
    </Screen>
  );
}

type SettingsSectionProps = { title: string; children: ReactNode };

/** Egy beállításcsoport: címsor és alatta egy kártya. */
function SettingsSection({ title, children }: SettingsSectionProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.section}>
      <AppText variant="label" color="textSecondary" accessibilityRole="header">
        {title}
      </AppText>
      <Card>{children}</Card>
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    section: {
      gap: theme.spacing.sm,
    },
    spaced: {
      marginTop: theme.spacing.sm,
    },
    infoRow: {
      minHeight: theme.minTouchSize,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.md,
    },
  });
