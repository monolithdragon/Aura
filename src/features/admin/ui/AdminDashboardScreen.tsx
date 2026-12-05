import { Pressable, StyleSheet, View } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Card, Screen } from '@/shared/ui';

import type { DashboardSection } from './DashboardSection';

export type AdminDashboardScreenProps = {
  /** A dashboard szekciói, ebben a sorrendben (lásd DashboardSection.ts) */
  sections: readonly DashboardSection[];
  /** Egy szekció megnyitása */
  onOpenSection: (section: DashboardSection) => void;
};

/**
 * Az admin dashboard kezdőképernyője: a szekciók listája. Hogy milyen szekciók vannak, azt
 * nem ez a képernyő tudja, hanem a kapott lista (Registry minta).
 *
 * Csak az admin nyithatja meg, 2FA után (lásd AppNavigator). A valódi védelem a szerveren
 * van: minden admin-adatot csak admin kaphat meg, 2FA-val.
 */
export function AdminDashboardScreen({ sections, onOpenSection }: AdminDashboardScreenProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);

  return (
    // Fölül nem kell biztonsági sáv: a fejléc (a „vissza” nyíllal) már helyet hagy
    <Screen scroll edges={['bottom', 'left', 'right']}>
      <AppText color="textSecondary">{t('admin.dashboard.intro')}</AppText>

      {sections.map((section) => {
        const title = section.title(t);
        const description = section.description(t);
        return (
          <Pressable
            key={section.id}
            accessibilityRole="button"
            accessibilityLabel={title}
            accessibilityHint={description}
            onPress={() => onOpenSection(section)}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <Card style={styles.row}>
              <AppText variant="title">{section.icon}</AppText>
              <View style={styles.texts}>
                <AppText variant="bodyStrong">{title}</AppText>
                <AppText variant="caption" color="textSecondary">
                  {description}
                </AppText>
              </View>
              <AppText variant="heading" color="textMuted">
                ›
              </AppText>
            </Card>
          </Pressable>
        );
      })}
    </Screen>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
    },
    texts: {
      flex: 1,
      gap: theme.spacing.xxs,
    },
    pressed: {
      opacity: 0.6,
    },
  });
