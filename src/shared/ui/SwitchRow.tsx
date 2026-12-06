import { StyleSheet, Switch, View } from 'react-native';

import { type Theme, useTheme, useThemedStyles } from '@/shared/theme';

import { AppText } from './AppText';

export type SwitchRowProps = {
  /** A beállítás neve (a képernyőolvasó is ezt olvassa fel) */
  label: string;
  /** Halványabb magyarázat a név alatt (nem kötelező) */
  description?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  /** Pl. mentés közben: a kapcsoló nem állítható */
  disabled?: boolean;
};

/**
 * Egy be/ki kapcsolható beállítás: balra a neve (és a magyarázata), jobbra a kapcsoló.
 * A kapcsoló színei a témából jönnek, így sötét témában és minden akcentus színnel jól látszik.
 */
export function SwitchRow({ label, description, value, onValueChange, disabled }: SwitchRowProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.row}>
      <View style={styles.texts}>
        <AppText>{label}</AppText>
        {description ? (
          <AppText variant="caption" color="textSecondary">
            {description}
          </AppText>
        ) : null}
      </View>
      <Switch
        accessibilityLabel={label}
        accessibilityHint={description}
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{ false: colors.borderStrong, true: colors.accent }}
        thumbColor={value ? colors.onAccent : colors.surface}
        ios_backgroundColor={colors.borderStrong}
      />
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    row: {
      minHeight: theme.minTouchSize,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
    },
    texts: {
      flex: 1,
      gap: theme.spacing.xxs,
    },
  });
